import ApiError from "../utils/ApiError.js";

export const PLAN_POLICIES = Object.freeze({
  LIMITED: Object.freeze({ maxActiveUsers: 3, maxOrdersPerCalendarMonth: 300 }),
  MAX: Object.freeze({ maxActiveUsers: null, maxOrdersPerCalendarMonth: null }),
});

const karachiDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function localDateParts(date) {
  return Object.fromEntries(
    karachiDateFormatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map(({ type, value }) => [type, Number(value)]),
  );
}

function karachiMidnightToUtc(year, month, day) {
  const targetUtc = Date.UTC(year, month - 1, day);
  let guess = targetUtc;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = localDateParts(new Date(guess));
    const zonedAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    guess = targetUtc - (zonedAsUtc - guess);
  }

  return new Date(guess);
}

export function getKarachiCalendarMonthRange(now = new Date()) {
  const { year, month } = localDateParts(now);
  const nextMonthYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  return {
    start: karachiMidnightToUtc(year, month, 1),
    end: karachiMidnightToUtc(nextMonthYear, nextMonth, 1),
  };
}

async function lockAndGetLaboratory(tx, laboratoryId) {
  await tx.$queryRaw`
    SELECT "id" FROM "laboratories" WHERE "id" = ${laboratoryId}::uuid FOR UPDATE
  `;

  const laboratory = await tx.laboratory.findUnique({
    where: { id: laboratoryId },
    select: { id: true, plan: true },
  });

  if (!laboratory) {
    throw new ApiError(404, "Laboratory not found.");
  }

  return laboratory;
}

export async function assertActiveUserCapacity(
  tx,
  laboratoryId,
  { excludeUserId } = {},
) {
  const laboratory = await lockAndGetLaboratory(tx, laboratoryId);
  const limit = PLAN_POLICIES[laboratory.plan]?.maxActiveUsers;

  if (limit === null) return;

  const where = { laboratoryId, isActive: true };
  if (excludeUserId) where.id = { not: excludeUserId };

  const activeUsers = await tx.user.count({ where });
  if (activeUsers >= limit) {
    throw new ApiError(
      409,
      `${laboratory.plan} plan allows a maximum of ${limit} active users. Upgrade the laboratory plan to add more users.`,
      { code: "PLAN_USER_LIMIT_REACHED", limit },
    );
  }
}

export async function assertMonthlyOrderCapacity(
  tx,
  laboratoryId,
  now = new Date(),
) {
  const laboratory = await lockAndGetLaboratory(tx, laboratoryId);
  const limit = PLAN_POLICIES[laboratory.plan]?.maxOrdersPerCalendarMonth;

  if (limit === null) return;

  const { start, end } = getKarachiCalendarMonthRange(now);
  const orders = await tx.testOrder.count({
    where: {
      laboratoryId,
      createdAt: { gte: start, lt: end },
    },
  });

  if (orders >= limit) {
    throw new ApiError(
      409,
      `${laboratory.plan} plan allows a maximum of ${limit} orders per calendar month (Asia/Karachi). Upgrade the laboratory plan to create more orders.`,
      { code: "PLAN_ORDER_LIMIT_REACHED", limit },
    );
  }
}
