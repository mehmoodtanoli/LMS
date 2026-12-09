import test from "node:test";
import assert from "node:assert/strict";
import {
  createReport,
  hasCompleteResult,
  buildReportSnapshot,
  buildListWhere,
  resolveReportNumber,
} from "../src/services/report.service.js";
import prisma from "../src/config/prisma.js";

process.env.PUBLIC_APP_URL ||= "http://localhost:5173";

const scalar = (result) => ({
  testDefinition: { parameters: [] },
  result,
});

test("report completeness rejects missing, blank, and non-finalized scalar results", () => {
  assert.equal(hasCompleteResult(scalar(null)), false);
  assert.equal(hasCompleteResult(scalar({ status: "FINALIZED", value: "" })), false);
  assert.equal(hasCompleteResult(scalar({ status: "FINALIZED", value: "   " })), false);
  assert.equal(hasCompleteResult(scalar({ status: "COMPLETED", value: "12" })), false);
});

test("report completeness accepts a non-blank finalized scalar result", () => {
  assert.equal(hasCompleteResult(scalar({ status: "FINALIZED", value: "12" })), true);
});

test("report completeness requires every parameter value", () => {
  const item = {
    testDefinition: {
      parameters: [
        { id: "p1", name: "Hemoglobin" },
        { id: "p2", name: "WBC" },
      ],
    },
    result: { status: "FINALIZED", value: { p1: "12" } },
  };

  assert.equal(hasCompleteResult(item), false);
  assert.equal(
    hasCompleteResult({
      ...item,
      result: { status: "FINALIZED", value: { p1: "12", p2: "   " } },
    }),
    false
  );
  assert.equal(
    hasCompleteResult({
      ...item,
      result: { status: "FINALIZED", value: { p1: "12", p2: "4.5" } },
    }),
    true
  );
});

test("report completeness accepts parameter names as stored value keys", () => {
  assert.equal(
    hasCompleteResult({
      testDefinition: { parameters: [{ id: "p1", name: "Hemoglobin" }] },
      result: { status: "FINALIZED", value: { Hemoglobin: "12" } },
    }),
    true
  );
});

test("report snapshots preserve laboratory profile and separate patient/order identifiers", () => {
  const snapshot = buildReportSnapshot({
    id: "order-a",
    status: "COMPLETED",
    notes: "Dr. Lab A",
    createdAt: "2026-11-09T10:00:00.000Z",
    updatedAt: "2026-11-09T10:00:00.000Z",
    laboratory: {
      id: "lab-a",
      name: "Lab A",
      address: "Lab A address",
      phone: "111",
      email: "a@example.test",
      logoUrl: "https://example.test/a.png",
      tagline: "Lab A diagnostics",
    },
    patient: {
      id: "patient-a",
      name: "Patient A",
      fullName: "Patient A Full",
      cnic: "CNIC-A",
      phone: "222",
      age: 31,
      ageUnit: "YEARS",
      gender: "FEMALE",
      address: "Patient address",
      laboratoryId: "lab-a",
    },
    orderedTestItems: [],
  });

  assert.equal(snapshot.order.id, "order-a");
  assert.equal(snapshot.patient.id, "patient-a");
  assert.equal(snapshot.patient.cnic, "CNIC-A");
  assert.equal(snapshot.laboratory.name, "Lab A");
  assert.equal(snapshot.laboratory.email, "a@example.test");
});

test("laboratory users are scoped to their assigned laboratory", () => {
  assert.deepEqual(
    buildListWhere({ role: "LAB_ADMIN", laboratoryId: "lab-a" }),
    { laboratoryId: "lab-a", order: { laboratoryId: "lab-a" } }
  );
  assert.deepEqual(
    buildListWhere({ role: "LAB_TECH", laboratoryId: "lab-b" }),
    { laboratoryId: "lab-b", order: { laboratoryId: "lab-b" } }
  );
  assert.deepEqual(buildListWhere({ role: "SUPERADMIN" }), {});
});

test("LAB_TECH users cannot finalize or amend reports", async () => {
  await assert.rejects(
    createReport({
      user: {
        id: "00000000-0000-0000-0000-000000000010",
        role: "LAB_TECH",
        laboratoryId: "00000000-0000-0000-0000-000000000001",
      },
      data: {
        orderId: "00000000-0000-0000-0000-000000000020",
        status: "FINAL",
      },
    }),
    /cannot finalize or amend/
  );
});

test("LAB_TECH users can proceed with draft report preparation", async () => {
  const originalFindFirst = prisma.testOrder.findFirst;
  prisma.testOrder.findFirst = async () => ({
    status: "PENDING",
    orderedTestItems: [],
  });

  try {
    await assert.rejects(
      createReport({
        user: {
          id: "00000000-0000-0000-0000-000000000010",
          role: "LAB_TECH",
          laboratoryId: "00000000-0000-0000-0000-000000000001",
        },
        data: {
          orderId: "00000000-0000-0000-0000-000000000020",
        },
      }),
      /does not contain any ordered test items/
    );
  } finally {
    prisma.testOrder.findFirst = originalFindFirst;
  }
});

test("createReport returns existing FINAL report on retry (idempotent)", async () => {
  const orderId = "00000000-0000-0000-0000-000000000020";
  const originalFindFirst = prisma.testOrder.findFirst;
  const originalTransaction = prisma.$transaction;

  prisma.testOrder.findFirst = async () => ({
    id: orderId,
    laboratoryId: "00000000-0000-0000-0000-000000000001",
    status: "COMPLETED",
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    laboratory: { id: "00000000-0000-0000-0000-000000000001", name: "Lab" },
    patient: { id: "p1", name: "A", fullName: "A", cnic: null, phone: null, age: 1, ageUnit: "YEARS", gender: "MALE", address: null, laboratoryId: "00000000-0000-0000-0000-000000000001" },
    orderedTestItems: [
      {
        id: "i1",
        price: 0,
        notes: null,
        testDefinition: { id: "t1", code: "T", name: "Test", price: 0, laboratoryId: null, parameters: [] },
        result: { id: "r1", status: "FINALIZED", value: "ok", unit: null, referenceRange: null, interpretation: null, notes: null, finalizedAt: new Date(), finalizedById: null, createdAt: new Date(), updatedAt: new Date() },
      },
    ],
  });

  const existingFinal = { id: "rep-final", status: "FINAL", version: 1, orderId };
  let created = 0;
  prisma.$transaction = async (callback) =>
    callback({
      report: {
        findFirst: async () => ({ id: "rep-final", version: 1, status: "FINAL" }),
        findUnique: async () => existingFinal,
        update: async () => { throw new Error("should not supersede on idempotent retry"); },
        create: async () => { created += 1; return { id: "new" }; },
      },
      auditLog: { create: async () => ({}) },
    });

  try {
    const report = await createReport({
      user: { id: "u1", role: "LAB_ADMIN", laboratoryId: "00000000-0000-0000-0000-000000000001" },
      data: { orderId, status: "FINAL" },
    });
    assert.equal(report.id, "rep-final");
    assert.equal(created, 0);
  } finally {
    prisma.testOrder.findFirst = originalFindFirst;
    prisma.$transaction = originalTransaction;
  }
});

test("report number: new order takes next lab counter value, amendment keeps its number", async () => {
  const calls = [];
  const tx = {
    laboratory: {
      update: async (args) => {
        calls.push(args);
        return { reportCounter: 42 };
      },
    },
  };

  assert.equal(await resolveReportNumber(tx, "lab-a", null), 42);
  assert.deepEqual(calls[0], {
    where: { id: "lab-a" },
    data: { reportCounter: { increment: 1 } },
    select: { reportCounter: true },
  });

  assert.equal(await resolveReportNumber(tx, "lab-a", { reportNumber: 7, version: 1 }), 7);
  assert.equal(calls.length, 1);
});

test("delete report: only administrators may delete", async () => {
  const { deleteReport } = await import("../src/services/report.service.js");
  await assert.rejects(
    deleteReport({
      user: { id: "u1", role: "LAB_TECH", laboratoryId: "lab-1" },
      reportId: "00000000-0000-4000-8000-000000000000",
    }),
    { statusCode: 403 }
  );
});

test("issuing a FINAL report completes the order", async () => {
  const orderId = "00000000-0000-0000-0000-000000000021";
  const labId = "00000000-0000-0000-0000-000000000001";
  const originalFindFirst = prisma.testOrder.findFirst;
  const originalTransaction = prisma.$transaction;
  prisma.testOrder.findFirst = async () => ({
    id: orderId,
    laboratoryId: labId,
    status: "IN_PROGRESS",
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    laboratory: { id: labId, name: "Lab" },
    patient: { id: "p1", name: "A", fullName: "A", cnic: null, phone: null, age: 1, ageUnit: "YEARS", gender: "MALE", address: null, laboratoryId: labId },
    orderedTestItems: [
      {
        id: "i1",
        price: 0,
        notes: null,
        testDefinition: { id: "t1", code: "T", name: "Test", price: 0, laboratoryId: null, parameters: [] },
        result: { id: "r1", status: "FINALIZED", value: "ok", unit: null, referenceRange: null, interpretation: null, notes: null, finalizedAt: new Date(), finalizedById: null, createdAt: new Date(), updatedAt: new Date() },
      },
    ],
  });
  let orderStatus = null;
  prisma.$transaction = async (callback) =>
    callback({
      laboratory: { update: async () => ({ reportCounter: 1 }) },
      report: {
        findFirst: async () => null,
        create: async ({ data }) => ({ id: "rep-1", ...data }),
      },
      testOrder: { update: async ({ data }) => { orderStatus = data.status; } },
      auditLog: { create: async () => ({}) },
    });

  try {
    const report = await createReport({
      user: { id: "u1", role: "LAB_ADMIN", laboratoryId: labId },
      data: { orderId, status: "FINAL" },
    });
    assert.equal(orderStatus, "COMPLETED");
    assert.match(report.verificationUrl, /^http:\/\/localhost:5173\/verify\/[a-f\d]{64}$/);
  } finally {
    prisma.testOrder.findFirst = originalFindFirst;
    prisma.$transaction = originalTransaction;
  }
});

test("manual amendment transfers the verification token in the transaction", async () => {
  const orderId = "00000000-0000-0000-0000-000000000022";
  const labId = "00000000-0000-0000-0000-000000000001";
  const originalFindFirst = prisma.testOrder.findFirst;
  const originalTransaction = prisma.$transaction;
  prisma.testOrder.findFirst = async () => ({
    id: orderId,
    laboratoryId: labId,
    status: "COMPLETED",
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    laboratory: { id: labId, name: "Lab" },
    patient: {
      id: "p1",
      name: "A",
      fullName: "A",
      cnic: null,
      phone: null,
      age: 1,
      ageUnit: "YEARS",
      gender: "MALE",
      address: null,
      laboratoryId: labId,
    },
    orderedTestItems: [
      {
        id: "i1",
        price: 0,
        notes: null,
        testDefinition: {
          id: "t1",
          code: "T",
          name: "Test",
          price: 0,
          laboratoryId: null,
          parameters: [],
        },
        result: {
          id: "r1",
          status: "FINALIZED",
          value: "ok",
          unit: null,
          referenceRange: null,
          interpretation: null,
          notes: null,
          finalizedAt: new Date(),
          finalizedById: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
    ],
  });

  const token = "b".repeat(64);
  const operations = [];
  let newReportData;
  prisma.$transaction = async (callback) =>
    callback({
      report: {
        findFirst: async () => ({
          id: "rep-1",
          version: 1,
          status: "FINAL",
          reportNumber: 8,
          verificationToken: token,
        }),
        update: async ({ data }) => {
          operations.push("supersede");
          assert.equal(data.verificationToken, null);
        },
        create: async ({ data }) => {
          operations.push("create");
          newReportData = data;
          return { id: "rep-2", ...data };
        },
      },
      testOrder: { update: async () => ({}) },
      auditLog: { create: async () => ({}) },
    });

  try {
    const report = await createReport({
      user: { id: "u1", role: "LAB_ADMIN", laboratoryId: labId },
      data: { orderId, status: "AMENDED" },
    });
    assert.deepEqual(operations, ["supersede", "create"]);
    assert.equal(newReportData.verificationToken, token);
    assert.equal(report.status, "AMENDED");
  } finally {
    prisma.testOrder.findFirst = originalFindFirst;
    prisma.$transaction = originalTransaction;
  }
});
