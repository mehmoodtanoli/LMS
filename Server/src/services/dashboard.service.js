import prisma from "../config/prisma.js";
import { Prisma } from "@prisma/client";
import ApiError from "../utils/ApiError.js";

function getScope(user) {
  if (user.role === "SUPERADMIN") return null;
  if (user.role === "LAB_ADMIN") {
    if (!user.laboratoryId) {
      throw new ApiError(403, "User must be assigned to a laboratory.");
    }
    return user.laboratoryId;
  }
  throw new ApiError(
    403,
    "You are not authorized to access dashboard statistics.",
  );
}

const ACTIVE_WORK_LIMIT = 6;
const ACTIVE_WORK_FETCH = 50;

function roundMoney(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}

function getDayRange(now) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

async function getDashboardStatistics({ user, now = new Date() }) {
  const laboratoryId = getScope(user);
  const { start, end } = getDayRange(now);
  const patientWhere = {
    isDeleted: false,
    ...(laboratoryId ? { laboratoryId } : {}),
  };
  const orderWhere = laboratoryId ? { laboratoryId } : {};
  // Tests still waiting for a final result: no result yet, or not finalized,
  // on orders that are still open.
  const pendingItemWhere = {
    order: {
      status: { in: ["PENDING", "IN_PROGRESS"] },
      ...(laboratoryId ? { laboratoryId } : {}),
    },
    OR: [
      { result: { is: null } },
      { result: { status: { not: "FINALIZED" } } },
    ],
  };
  const reportWhere = {
    status: "FINAL",
    createdAt: { gte: start, lt: end },
    ...(laboratoryId ? { laboratoryId } : {}),
  };
  const paymentWhere = {
    status: "PAID",
    ...(laboratoryId ? { laboratoryId } : {}),
  };
  const testWhere = laboratoryId
    ? { OR: [{ laboratoryId }, { laboratoryId: null }] }
    : {};
  const orderSelect = {
    id: true,
    orderNumber: true,
    status: true,
    createdAt: true,
    patient: { select: { name: true, fullName: true } },
    orderedTestItems: {
      select: { id: true, testDefinition: { select: { code: true } } },
      take: 8,
    },
  };
  const activeWorkSelect = {
    id: true,
    orderNumber: true,
    status: true,
    createdAt: true,
    patient: { select: { name: true, fullName: true } },
    orderedTestItems: {
      select: {
        id: true,
        testDefinition: { select: { code: true } },
        result: { select: { status: true } },
      },
    },
  };
  const orderScope = {
    ...orderWhere,
    status: { not: "CANCELLED" },
  };
  const unpaidScope = laboratoryId
    ? Prisma.sql`AND o."laboratoryId" = ${laboratoryId}::uuid`
    : Prisma.empty;

  const [
    pendingResults,
    unpaidOrdersAmount,
    patientsToday,
    ordersToday,
    reportsFinalizedToday,
    testsInCatalog,
    revenue,
    recentOrders,
    openOrders,
  ] = await Promise.all([
    prisma.orderedTestItem.count({ where: pendingItemWhere }),
    prisma.$queryRaw`
      SELECT COALESCE(SUM(order_totals.total_amount - order_payments.paid_amount), 0) AS amount
      FROM (
        SELECT o."id",
          o."totalAmount" AS total_amount
        FROM "test_orders" o
        WHERE o."status" <> 'CANCELLED'
          AND o."totalAmount" IS NOT NULL
          ${unpaidScope}
        GROUP BY o."id"
      ) order_totals
      JOIN (
        SELECT o."id",
          COALESCE(SUM(CASE WHEN p."status" = 'PAID' THEN p."amount" ELSE 0 END), 0) AS paid_amount
        FROM "test_orders" o
        LEFT JOIN "payments" p ON p."orderId" = o."id"
        WHERE o."status" <> 'CANCELLED'
          ${unpaidScope}
        GROUP BY o."id"
      ) order_payments ON order_payments.id = order_totals.id
      WHERE order_totals.total_amount > order_payments.paid_amount
    `,
    prisma.patient.count({
      where: { ...patientWhere, createdAt: { gte: start, lt: end } },
    }),
    prisma.testOrder.count({
      where: { ...orderWhere, createdAt: { gte: start, lt: end } },
    }),
    prisma.report.count({ where: reportWhere }),
    prisma.testDefinition.count({ where: testWhere }),
    prisma.payment.aggregate({ where: paymentWhere, _sum: { amount: true } }),
    prisma.testOrder.findMany({
      where: orderScope,
      select: orderSelect,
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.testOrder.findMany({
      where: { ...orderScope, status: { in: ["PENDING", "IN_PROGRESS"] } },
      select: activeWorkSelect,
      orderBy: { createdAt: "asc" },
      take: ACTIVE_WORK_FETCH,
    }),
  ]);

  // Oldest open order first. Orders with nothing left to enter are not "work".
  const activeWorkOrders = openOrders
    .map((order) => {
      const orderedTestItems = order.orderedTestItems.map((item) => ({
        id: item.id,
        testDefinition: item.testDefinition,
        pending: !item.result || item.result.status !== "FINALIZED",
      }));
      return {
        ...order,
        orderedTestItems,
        testCount: orderedTestItems.length,
        pendingCount: orderedTestItems.filter((item) => item.pending).length,
      };
    })
    .filter((order) => order.pendingCount > 0)
    .slice(0, ACTIVE_WORK_LIMIT);

  return {
    pendingResults,
    unpaidOrdersAmount: Number(unpaidOrdersAmount[0]?.amount || 0),
    patientsToday,
    ordersToday,
    reportsFinalizedToday,
    testsInCatalog,
    totalRevenueCollected: Number(revenue._sum.amount || 0),
    recentOrders,
    activeWorkOrders,
  };
}

// Patients who still owe money. Uses the same rule as the dashboard card:
// finalized bills (totalAmount set) on non-cancelled orders, minus PAID payments.
async function getDuesList({ user }) {
  const laboratoryId = getScope(user);

  const [orders, unbilledOrders] = await Promise.all([
    prisma.testOrder.findMany({
      where: {
        ...(laboratoryId ? { laboratoryId } : {}),
        status: { not: "CANCELLED" },
        totalAmount: { not: null },
      },
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        totalAmount: true,
        patient: {
          select: {
            id: true,
            name: true,
            fullName: true,
            phone: true,
            cnic: true,
          },
        },
        payments: {
          where: { status: "PAID" },
          select: { amount: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.testOrder.findMany({
      where: {
        ...(laboratoryId ? { laboratoryId } : {}),
        status: { not: "CANCELLED" },
        totalAmount: null,
        payments: { none: { status: "PAID" } },
      },
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        patient: {
          select: {
            id: true,
            name: true,
            fullName: true,
            phone: true,
            cnic: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const byPatient = new Map();

  const getPatientEntry = (patient, createdAt) => {
    if (!byPatient.has(patient.id)) {
      byPatient.set(patient.id, {
        patientId: patient.id,
        name: patient.name,
        fullName: patient.fullName,
        phone: patient.phone,
        cnic: patient.cnic,
        orderCount: 0,
        billed: 0,
        paid: 0,
        balance: 0,
        oldestOrderAt: createdAt,
        orders: [],
        unbilledOrders: [],
        unbilledCount: 0,
      });
    }

    const entry = byPatient.get(patient.id);
    if (new Date(createdAt) < new Date(entry.oldestOrderAt)) {
      entry.oldestOrderAt = createdAt;
    }
    return entry;
  };

  for (const order of orders) {
    const billed = roundMoney(order.totalAmount);
    const paid = roundMoney(
      order.payments.reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0,
      ),
    );
    const balance = roundMoney(billed - paid);

    if (balance <= 0) continue;

    const entry = getPatientEntry(order.patient, order.createdAt);
    entry.orderCount += 1;
    entry.billed = roundMoney(entry.billed + billed);
    entry.paid = roundMoney(entry.paid + paid);
    entry.balance = roundMoney(entry.balance + balance);
    if (new Date(order.createdAt) < new Date(entry.oldestOrderAt)) {
      entry.oldestOrderAt = order.createdAt;
    }
    entry.orders.push({
      id: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      billed,
      paid,
      balance,
    });
  }

  for (const order of unbilledOrders) {
    const entry = getPatientEntry(order.patient, order.createdAt);
    entry.unbilledCount += 1;
    entry.unbilledOrders.push({
      id: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
    });
  }

  const patients = [...byPatient.values()]
    .filter((patient) => patient.balance > 0 || patient.unbilledCount > 0)
    .sort((a, b) => {
      const balanceDifference = b.balance - a.balance;
      if (balanceDifference !== 0) return balanceDifference;
      return new Date(a.oldestOrderAt) - new Date(b.oldestOrderAt);
    });
  const patientCount = patients.filter((patient) => patient.balance > 0).length;
  const unbilledPatientCount = patients.filter(
    (patient) => patient.unbilledCount > 0,
  ).length;
  const totalDue = roundMoney(
    patients
      .filter((patient) => patient.balance > 0)
      .reduce((sum, patient) => sum + patient.balance, 0),
  );

  return { totalDue, patientCount, unbilledPatientCount, patients };
}

export { getDashboardStatistics, getDuesList, getScope, getDayRange };
