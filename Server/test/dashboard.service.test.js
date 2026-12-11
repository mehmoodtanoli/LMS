import test from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import {
  getDashboardStatistics,
  getDuesList,
} from "../src/services/dashboard.service.js";

const laboratoryId = "00000000-0000-0000-0000-000000000001";

function mockDashboardPrisma({ amount = 0, revenue = 0 } = {}) {
  const originals = {
    itemCount: prisma.orderedTestItem.count,
    patientCount: prisma.patient.count,
    orderCount: prisma.testOrder.count,
    reportCount: prisma.report.count,
    testCount: prisma.testDefinition.count,
    paymentAggregate: prisma.payment.aggregate,
    orderFindMany: prisma.testOrder.findMany,
    queryRaw: prisma.$queryRaw,
  };
  const calls = {};
  prisma.orderedTestItem.count = async (args) => {
    calls.item = args;
    return 0;
  };
  prisma.patient.count = async () => 0;
  prisma.testOrder.count = async () => 0;
  prisma.report.count = async () => 0;
  prisma.testDefinition.count = async () => 48;
  prisma.payment.aggregate = async (args) => {
    calls.payment = args;
    return { _sum: { amount: revenue } };
  };
  prisma.testOrder.findMany = async () => [];
  prisma.$queryRaw = async () => [{ amount }];
  return { calls, restore: () => {
    prisma.orderedTestItem.count = originals.itemCount;
    prisma.patient.count = originals.patientCount;
    prisma.testOrder.count = originals.orderCount;
    prisma.report.count = originals.reportCount;
    prisma.testDefinition.count = originals.testCount;
    prisma.payment.aggregate = originals.paymentAggregate;
    prisma.testOrder.findMany = originals.orderFindMany;
    prisma.$queryRaw = originals.queryRaw;
  } };
}

test("empty production data returns zero transactional metrics and catalog count", async () => {
  const mock = mockDashboardPrisma();
  try {
    const result = await getDashboardStatistics({
      user: { role: "SUPERADMIN" },
      now: new Date("2025-01-15T12:00:00Z"),
    });
    assert.equal(result.pendingResults, 0);
    assert.equal(result.unpaidOrdersAmount, 0);
    assert.equal(result.totalRevenueCollected, 0);
    assert.equal(result.testsInCatalog, 48);
  } finally {
    mock.restore();
  }
});

test("LAB_ADMIN dashboard statistics are scoped to the authenticated laboratory", async () => {
  const mock = mockDashboardPrisma({ amount: 1250, revenue: 8600 });
  try {
    const result = await getDashboardStatistics({
      user: { role: "LAB_ADMIN", laboratoryId },
    });
    assert.equal(result.unpaidOrdersAmount, 1250);
    assert.equal(result.totalRevenueCollected, 8600);
    assert.equal(mock.calls.item.where.order.laboratoryId, laboratoryId);
    assert.deepEqual(mock.calls.payment.where, { status: "PAID", laboratoryId });
  } finally {
    mock.restore();
  }
});

test("LAB_TECH cannot access dashboard statistics", async () => {
  await assert.rejects(
    getDashboardStatistics({ user: { role: "LAB_TECH", laboratoryId } }),
    /not authorized/
  );
});

function mockDuesPrisma({ billed = [], unbilled = [] } = {}) {
  const originalFindMany = prisma.testOrder.findMany;
  const calls = [];
  prisma.testOrder.findMany = async (args) => {
    calls.push(args);
    return args.where.totalAmount === null ? unbilled : billed;
  };
  return {
    calls,
    restore: () => {
      prisma.testOrder.findMany = originalFindMany;
    },
  };
}

function makePatient(id) {
  return {
    id,
    name: `Patient ${id}`,
    fullName: null,
    phone: "03000000000",
    cnic: null,
  };
}

test("unbilled orders are listed without affecting total due", async () => {
  const patientWithBalance = makePatient("patient-1");
  const unbilledPatient = makePatient("patient-2");
  const mock = mockDuesPrisma({
    billed: [
      {
        id: "order-billed",
        orderNumber: 1,
        createdAt: new Date("2025-01-01T00:00:00Z"),
        totalAmount: 100,
        patient: patientWithBalance,
        payments: [{ amount: 20 }],
      },
    ],
    unbilled: [
      {
        id: "order-unbilled",
        orderNumber: 2,
        createdAt: new Date("2025-01-02T00:00:00Z"),
        patient: unbilledPatient,
      },
    ],
  });

  try {
    const result = await getDuesList({ user: { role: "SUPERADMIN" } });
    assert.equal(result.totalDue, 80);
    assert.equal(result.patientCount, 1);
    assert.equal(result.unbilledPatientCount, 1);
    assert.equal(result.patients.length, 2);

    const patient = result.patients.find((entry) => entry.patientId === "patient-2");
    assert.equal(patient.billed, 0);
    assert.equal(patient.paid, 0);
    assert.equal(patient.balance, 0);
    assert.equal(patient.unbilledCount, 1);
    assert.deepEqual(patient.unbilledOrders, [
      {
        id: "order-unbilled",
        orderNumber: 2,
        createdAt: new Date("2025-01-02T00:00:00Z"),
      },
    ]);
  } finally {
    mock.restore();
  }
});

test("cancelled unbilled orders are excluded", async () => {
  const mock = mockDuesPrisma();

  try {
    const result = await getDuesList({ user: { role: "SUPERADMIN" } });
    const unbilledQuery = mock.calls.find((call) => call.where.totalAmount === null);

    assert.deepEqual(unbilledQuery.where.status, { not: "CANCELLED" });
    assert.deepEqual(result.patients, []);
    assert.equal(result.unbilledPatientCount, 0);
  } finally {
    mock.restore();
  }
});

test("unbilled orders with a paid payment are excluded", async () => {
  const mock = mockDuesPrisma();

  try {
    const result = await getDuesList({ user: { role: "SUPERADMIN" } });
    const unbilledQuery = mock.calls.find((call) => call.where.totalAmount === null);

    assert.deepEqual(unbilledQuery.where.payments, { none: { status: "PAID" } });
    assert.deepEqual(result.patients, []);
    assert.equal(result.unbilledPatientCount, 0);
  } finally {
    mock.restore();
  }
});

test("a patient with a balance and an unbilled order appears once with both", async () => {
  const patient = makePatient("patient-1");
  const mock = mockDuesPrisma({
    billed: [
      {
        id: "order-billed",
        orderNumber: 1,
        createdAt: new Date("2025-01-01T00:00:00Z"),
        totalAmount: 120,
        patient,
        payments: [{ amount: 20 }],
      },
    ],
    unbilled: [
      {
        id: "order-unbilled",
        orderNumber: 2,
        createdAt: new Date("2025-01-02T00:00:00Z"),
        patient,
      },
    ],
  });

  try {
    const result = await getDuesList({ user: { role: "SUPERADMIN" } });
    assert.equal(result.totalDue, 100);
    assert.equal(result.patientCount, 1);
    assert.equal(result.unbilledPatientCount, 1);
    assert.equal(result.patients.length, 1);
    assert.equal(result.patients[0].balance, 100);
    assert.equal(result.patients[0].unbilledCount, 1);
    assert.equal(result.patients[0].orders[0].id, "order-billed");
    assert.equal(result.patients[0].unbilledOrders[0].id, "order-unbilled");
  } finally {
    mock.restore();
  }
});
