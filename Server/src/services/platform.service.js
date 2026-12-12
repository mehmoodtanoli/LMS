import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import { assertUuid, normalizeString } from "../utils/validators.js";
import { recordAuditLog } from "../utils/audit.js";

const DUE_SOON_DAYS = 7;
const SUBSCRIPTION_PAYMENT_METHODS = [
  "BANK_TRANSFER",
  "JAZZCASH",
  "EASYPAISA",
  "CASH",
];

function parseDate(value, field, { nullable = false } = {}) {
  if (value === null || value === "") {
    if (nullable) return null;
    // new Date(null) is 1970-01-01 and would pass the NaN check below.
    throw new ApiError(400, `${field} is required.`, { field });
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${field} must be a valid date.`, { field });
  }
  return date;
}

function addOneCalendarMonth(date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const lastDay = new Date(Date.UTC(year, month + 2, 0)).getUTCDate();
  return new Date(
    Date.UTC(
      year,
      month + 1,
      Math.min(day, lastDay),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

export async function getPlatformDashboard({ now = new Date() } = {}) {
  const inactiveSince = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [totalLabs, laboratories, totalOrders, totalReports, revenue] =
    await Promise.all([
      prisma.laboratory.count(),
      prisma.laboratory.findMany({
        select: { id: true, isActive: true },
      }),
      prisma.testOrder.count(),
      prisma.report.count(),
      prisma.subscriptionPayment.aggregate({ _sum: { amount: true } }),
    ]);

  // Only lab staff count as lab activity; SUPERADMIN recording a payment or
  // posting a notice on a lab must not make an idle lab look active.
  const labIds = laboratories.map((lab) => lab.id);
  const labStaff = labIds.length
    ? await prisma.user.findMany({
        where: { laboratoryId: { in: labIds }, role: { in: ["LAB_ADMIN", "LAB_TECH"] } },
        select: { id: true },
      })
    : [];
  const activity = labStaff.length
    ? await prisma.auditLog.groupBy({
        by: ["laboratoryId"],
        where: {
          laboratoryId: { in: labIds },
          actorUserId: { in: labStaff.map((user) => user.id) },
        },
        _max: { createdAt: true },
      })
    : [];
  const lastActivityByLab = new Map(
    activity.map((entry) => [entry.laboratoryId, entry._max.createdAt]),
  );

  let activeLabsThisWeek = 0;
  let labsInactiveSevenDays = 0;
  for (const laboratory of laboratories) {
    const lastActivity = lastActivityByLab.get(laboratory.id);
    if (laboratory.isActive && lastActivity && lastActivity >= inactiveSince) {
      activeLabsThisWeek += 1;
    }
    if (
      laboratory.isActive &&
      (!lastActivity || lastActivity < inactiveSince)
    ) {
      labsInactiveSevenDays += 1;
    }
  }

  return {
    totalLabs,
    activeLabsThisWeek,
    totalOrders,
    totalReports,
    labsInactiveSevenDays,
    subscriptionRevenue: Number(revenue._sum.amount || 0),
  };
}

export async function getSubscription({ laboratoryId }) {
  assertUuid(laboratoryId, "id");
  const laboratory = await prisma.laboratory.findUnique({
    where: { id: laboratoryId },
    select: {
      id: true,
      name: true,
      isActive: true,
      plan: true,
      subscriptionStartDate: true,
      nextDueDate: true,
    },
  });
  if (!laboratory) throw new ApiError(404, "Laboratory not found.");

  const payments = await prisma.subscriptionPayment.findMany({
    where: { laboratoryId },
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      amount: true,
      method: true,
      note: true,
      paidAt: true,
      createdAt: true,
      actor: { select: { id: true, email: true } },
    },
  });

  return { laboratory, payments };
}

export async function updateSubscription({ actor, laboratoryId, data }) {
  assertUuid(laboratoryId, "id");
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new ApiError(400, "A subscription update object is required.");
  }

  const allowedFields = ["plan", "subscriptionStartDate", "nextDueDate"];
  const unsupportedField = Object.keys(data).find(
    (field) => !allowedFields.includes(field),
  );
  if (unsupportedField) {
    throw new ApiError(400, `Unsupported subscription field: ${unsupportedField}.`, {
      field: unsupportedField,
    });
  }
  if (Object.keys(data).length === 0) {
    throw new ApiError(400, "At least one subscription field must be provided.");
  }

  const updateData = {};
  if (data.plan !== undefined) {
    const plan = normalizeString(data.plan).toUpperCase();
    if (!["LIMITED", "MAX"].includes(plan)) {
      throw new ApiError(400, "plan must be LIMITED or MAX.", {
        field: "plan",
        validValues: ["LIMITED", "MAX"],
      });
    }
    updateData.plan = plan;
  }
  if (data.subscriptionStartDate !== undefined) {
    updateData.subscriptionStartDate = parseDate(
      data.subscriptionStartDate,
      "subscriptionStartDate",
    );
  }
  if (data.nextDueDate !== undefined) {
    updateData.nextDueDate = parseDate(data.nextDueDate, "nextDueDate", {
      nullable: true,
    });
  }

  return prisma.$transaction(async (tx) => {
    const before = await tx.laboratory.findUnique({
      where: { id: laboratoryId },
      select: {
        plan: true,
        subscriptionStartDate: true,
        nextDueDate: true,
      },
    });
    if (!before) throw new ApiError(404, "Laboratory not found.");

    const laboratory = await tx.laboratory.update({
      where: { id: laboratoryId },
      data: updateData,
      select: {
        id: true,
        name: true,
        isActive: true,
        plan: true,
        subscriptionStartDate: true,
        nextDueDate: true,
      },
    });

    const planChanged =
      updateData.plan !== undefined && updateData.plan !== before.plan;
    await recordAuditLog({
      laboratoryId,
      userId: actor.id,
      action: planChanged ? "LAB_PLAN_CHANGED" : "SUBSCRIPTION_UPDATED",
      entity: "Laboratory",
      entityId: laboratoryId,
      details: {
        before: {
          plan: before.plan,
          subscriptionStartDate: before.subscriptionStartDate,
          nextDueDate: before.nextDueDate,
        },
        after: {
          plan: laboratory.plan,
          subscriptionStartDate: laboratory.subscriptionStartDate,
          nextDueDate: laboratory.nextDueDate,
        },
      },
      db: tx,
    });

    return laboratory;
  });
}

export async function recordSubscriptionPayment({
  actor,
  laboratoryId,
  data,
  now = new Date(),
}) {
  assertUuid(laboratoryId, "id");
  const amount = Number(data?.amount);
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8
  ) {
    throw new ApiError(400, "amount must be a positive amount with at most two decimal places.", {
      field: "amount",
    });
  }

  const method =
    typeof data?.method === "string" ? data.method.trim().toUpperCase() : "";
  if (!SUBSCRIPTION_PAYMENT_METHODS.includes(method)) {
    throw new ApiError(
      400,
      "method must be BANK_TRANSFER, JAZZCASH, EASYPAISA, or CASH.",
      { field: "method", validValues: SUBSCRIPTION_PAYMENT_METHODS },
    );
  }

  let note = null;
  if (data.note !== undefined && data.note !== null && data.note !== "") {
    if (typeof data.note !== "string") {
      throw new ApiError(400, "note must be a string.", { field: "note" });
    }
    note = data.note.trim();
    if (note.length > 500) {
      throw new ApiError(400, "note cannot exceed 500 characters.", {
        field: "note",
      });
    }
    note = note || null;
  }

  const paidAt = data.paidAt === undefined ? now : parseDate(data.paidAt, "paidAt");

  return prisma.$transaction(async (tx) => {
    // Lock the lab row so two payments recorded at once each move the due date.
    await tx.$queryRaw`
      SELECT "id" FROM "laboratories" WHERE "id" = ${laboratoryId}::uuid FOR UPDATE
    `;
    const laboratory = await tx.laboratory.findUnique({
      where: { id: laboratoryId },
      select: { id: true, nextDueDate: true },
    });
    if (!laboratory) throw new ApiError(404, "Laboratory not found.");

    const nextDueDate = addOneCalendarMonth(laboratory.nextDueDate || now);
    const payment = await tx.subscriptionPayment.create({
      data: { laboratoryId, actorUserId: actor.id, amount, method, note, paidAt },
      select: {
        id: true,
        amount: true,
        method: true,
        note: true,
        paidAt: true,
        createdAt: true,
      },
    });
    await tx.laboratory.update({
      where: { id: laboratoryId },
      data: { nextDueDate },
    });

    await recordAuditLog({
      laboratoryId,
      userId: actor.id,
      action: "SUBSCRIPTION_PAYMENT_RECORDED",
      entity: "SubscriptionPayment",
      entityId: payment.id,
      details: { amount, method, note, paidAt, nextDueDate },
      db: tx,
    });

    return { payment, nextDueDate };
  });
}

export async function listDueSubscriptions({ status, now = new Date() }) {
  if (!["due-soon", "overdue"].includes(status)) {
    throw new ApiError(400, "status must be due-soon or overdue.", {
      field: "status",
      validValues: ["due-soon", "overdue"],
    });
  }

  const where =
    status === "overdue"
      ? { nextDueDate: { lt: now } }
      : {
          nextDueDate: {
            gte: now,
            lte: new Date(now.getTime() + DUE_SOON_DAYS * 24 * 60 * 60 * 1000),
          },
        };
  return prisma.laboratory.findMany({
    where,
    select: {
      id: true,
      name: true,
      isActive: true,
      plan: true,
      subscriptionStartDate: true,
      nextDueDate: true,
    },
    orderBy: { nextDueDate: "asc" },
  });
}
