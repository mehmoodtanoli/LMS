import test from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import {
  getPublicPdfReport,
  getPublicReport,
  projectReport,
} from "../src/services/public-report.service.js";

process.env.PUBLIC_APP_URL ||= "http://localhost:5173";

const token = "c".repeat(64);

function makeReport(overrides = {}) {
  return {
    id: "report-current",
    orderId: "order-1",
    laboratoryId: "lab-1",
    status: "FINAL",
    snapshot: {
      laboratory: {
        name: "Example Lab",
        tagline: "Accurate diagnostics",
        printMarginTop: 40,
        printMarginBottom: 28,
      },
      patient: {
        name: "Aisha",
        fullName: "Aisha Khan",
        age: 31,
        ageUnit: "YEARS",
        gender: "FEMALE",
        cnic: "12345-1234567-1",
        phone: "03001234567",
        address: "Private address",
      },
      orderedTestItems: [
        {
          testDefinition: {
            name: "Complete Blood Count",
            parameters: [
              {
                id: "hb",
                name: "Hemoglobin",
                unit: "g/dL",
                referenceRange: "12-16",
                order: 1,
              },
            ],
          },
          result: {
            value: { hb: "13.2" },
            unit: null,
            referenceRange: null,
          },
        },
      ],
    },
    version: 1,
    reportNumber: 23,
    previousReportId: null,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    verificationToken: token,
    ...overrides,
  };
}

function setReportMethods(methods) {
  const originals = {
    findUnique: prisma.report.findUnique,
    findFirst: prisma.report.findFirst,
    findMany: prisma.report.findMany,
  };
  prisma.report.findUnique = methods.findUnique || originals.findUnique;
  prisma.report.findFirst = methods.findFirst || originals.findFirst;
  prisma.report.findMany = methods.findMany || originals.findMany;
  return () => {
    prisma.report.findUnique = originals.findUnique;
    prisma.report.findFirst = originals.findFirst;
    prisma.report.findMany = originals.findMany;
  };
}

test("public report projection masks the name and excludes patient identifiers", () => {
  const report = projectReport(makeReport(), { maskName: true });
  const serialized = JSON.stringify(report);

  assert.equal(report.patient.name, "Ais*** Kha***");
  assert.equal(report.tests[0].name, "Complete Blood Count");
  assert.deepEqual(report.tests[0].results[0], {
    name: "Hemoglobin",
    value: "13.2",
    unit: "g/dL",
    referenceRange: "12-16",
  });
  assert.equal("snapshot" in report, false);
  assert.equal("verificationToken" in report, false);
  assert.equal(serialized.includes("12345-1234567-1"), false);
  assert.equal(serialized.includes("03001234567"), false);
  assert.equal(serialized.includes("Private address"), false);
});

test("public PDF projection includes the unmasked name but excludes identifiers", async () => {
  const reportRecord = makeReport();
  const restore = setReportMethods({
    findUnique: async () => reportRecord,
    findFirst: async () => reportRecord,
  });

  try {
    const report = await getPublicPdfReport(token);
    const serialized = JSON.stringify(report);
    assert.equal(report.patient.name, "Aisha Khan");
    assert.equal(serialized.includes("12345-1234567-1"), false);
    assert.equal(serialized.includes("03001234567"), false);
    assert.equal(serialized.includes("Private address"), false);
  } finally {
    restore();
  }
});

test("invalid tokens and draft reports return the same generic 404", async () => {
  const originalFindUnique = prisma.report.findUnique;
  const originalFindFirst = prisma.report.findFirst;
  const draft = makeReport({ status: "DRAFT" });
  const errors = [];

  try {
    prisma.report.findUnique = async ({ where }) =>
      where.verificationToken === token ? draft : null;
    prisma.report.findFirst = async () => draft;

    await assert.rejects(getPublicReport("not-a-token"), (error) => {
      errors.push(error);
      return error.statusCode === 404;
    });
    await assert.rejects(getPublicReport(token), (error) => {
      errors.push(error);
      return error.statusCode === 404;
    });

    assert.equal(errors[0].message, errors[1].message);
    assert.equal(errors[0].message, "Report not found.");
  } finally {
    prisma.report.findUnique = originalFindUnique;
    prisma.report.findFirst = originalFindFirst;
  }
});

test("an AMENDED report is public only when its history contains a FINAL issue", async () => {
  const amended = makeReport({
    id: "report-amended",
    status: "AMENDED",
    version: 2,
    previousReportId: "report-final",
    createdAt: new Date("2026-12-05T10:00:00.000Z"),
  });
  const restore = setReportMethods({
    findUnique: async () => amended,
    findFirst: async () => amended,
    findMany: async () => [
      { id: "report-amended", previousReportId: "report-final" },
      { id: "report-final", previousReportId: null },
    ],
  });
  const originalAuditFindFirst = prisma.auditLog.findFirst;
  let auditQuery;

  try {
    prisma.auditLog.findFirst = async (args) => {
      auditQuery = args;
      return { id: "final-issued-audit" };
    };

    const report = await getPublicReport(token);
    assert.equal(report.status, "AMENDED");
    assert.equal(report.reportDate, "2026-12-05T10:00:00.000Z");
    assert.equal(report.amendmentDate, report.reportDate);
    assert.deepEqual(auditQuery.where.entityId.in, ["report-final"]);
    assert.equal(auditQuery.where.laboratoryId, "lab-1");
  } finally {
    restore();
    prisma.auditLog.findFirst = originalAuditFindFirst;
  }
});

test("an AMENDED report with no FINAL ancestor returns the generic 404", async () => {
  const amended = makeReport({
    id: "report-amended",
    status: "AMENDED",
    version: 2,
    previousReportId: "report-draft",
  });
  const restore = setReportMethods({
    findUnique: async () => amended,
    findFirst: async () => amended,
    findMany: async () => [
      { id: "report-amended", previousReportId: "report-draft" },
      { id: "report-draft", previousReportId: null },
    ],
  });
  const originalAuditFindFirst = prisma.auditLog.findFirst;

  try {
    prisma.auditLog.findFirst = async () => null;
    await assert.rejects(getPublicReport(token), {
      statusCode: 404,
      message: "Report not found.",
    });
  } finally {
    restore();
    prisma.auditLog.findFirst = originalAuditFindFirst;
  }
});
