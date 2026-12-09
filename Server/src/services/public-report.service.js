import ApiError from "../utils/ApiError.js";
import prisma from "../config/prisma.js";
import { buildPublicReportLinks } from "./report.service.js";

const NOT_FOUND_MESSAGE = "Report not found.";
const ISSUED_STATUSES = new Set(["FINAL", "AMENDED"]);

function notFound() {
  return new ApiError(404, NOT_FOUND_MESSAGE);
}

function fullPatientName(patient) {
  const firstName = typeof patient?.name === "string" ? patient.name.trim() : "";
  const lastName =
    typeof patient?.fullName === "string" ? patient.fullName.trim() : "";

  if (!firstName) return lastName;
  if (!lastName) return firstName;
  if (
    lastName.toLowerCase() === firstName.toLowerCase() ||
    lastName.toLowerCase().startsWith(`${firstName.toLowerCase()} `)
  ) {
    return lastName;
  }
  return `${firstName} ${lastName}`;
}

function maskPatientName(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const characters = Array.from(word);
      const prefix = characters.slice(0, 3).join("");
      const maskedLength = Math.max(3, characters.length - 3);
      return `${prefix}${"*".repeat(maskedLength)}`;
    })
    .join(" ");
}

function hasValue(value) {
  return (
    value !== null &&
    value !== undefined &&
    (typeof value !== "string" || value.trim().length > 0)
  );
}

function displayValue(value) {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function buildTestResults(item) {
  const result = item?.result;
  const value = result?.value;
  if (!hasValue(value)) return [];

  if (typeof value === "object" && !Array.isArray(value)) {
    const definitions = Array.isArray(item.testDefinition?.parameters)
      ? item.testDefinition.parameters
      : [];
    const keys = Object.keys(value);
    keys.sort((left, right) => {
      const leftDefinition = definitions.find(
        (parameter) => parameter.id === left || parameter.name === left,
      );
      const rightDefinition = definitions.find(
        (parameter) => parameter.id === right || parameter.name === right,
      );
      return (leftDefinition?.order ?? Number.MAX_SAFE_INTEGER) -
        (rightDefinition?.order ?? Number.MAX_SAFE_INTEGER);
    });

    return keys
      .filter((key) => hasValue(value[key]))
      .map((key) => {
        const definition = definitions.find(
          (parameter) => parameter.id === key || parameter.name === key,
        );
        return {
          name: definition?.name || key,
          value: displayValue(value[key]),
          unit: definition?.unit || result.unit || "",
          referenceRange:
            definition?.referenceRange || result.referenceRange || "",
        };
      });
  }

  return [
    {
      name: item.testDefinition?.name || item.testDefinition?.code || "Result",
      value: displayValue(value),
      unit: result.unit || "",
      referenceRange: result.referenceRange || "",
    },
  ];
}

function formatReportNumber(reportNumber) {
  return `RPT-${String(reportNumber).padStart(6, "0")}`;
}

function toIsoString(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function projectReport(report, { maskName }) {
  const snapshot = report.snapshot;
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw notFound();
  }

  const patient = snapshot.patient;
  const laboratory = snapshot.laboratory;
  if (!patient || !laboratory || typeof laboratory.name !== "string") {
    throw notFound();
  }

  const reportDate = toIsoString(report.createdAt);
  if (!reportDate) throw notFound();

  const name = fullPatientName(patient);
  const links = buildPublicReportLinks(report.verificationToken);
  const projected = {
    laboratory: {
      name: laboratory.name,
      tagline: laboratory.tagline || "",
      printMarginTop: Number.isInteger(laboratory.printMarginTop)
        ? laboratory.printMarginTop
        : 40,
      printMarginBottom: Number.isInteger(laboratory.printMarginBottom)
        ? laboratory.printMarginBottom
        : 28,
    },
    reportNumber: formatReportNumber(report.reportNumber),
    reportDate,
    status: report.status,
    amendmentDate: report.status === "AMENDED" ? reportDate : null,
    patient: {
      name: maskName ? maskPatientName(name) : name,
      age: patient.age ?? null,
      ageUnit: patient.ageUnit || "YEARS",
      gender: patient.gender || "",
    },
    tests: (Array.isArray(snapshot.orderedTestItems)
      ? snapshot.orderedTestItems
      : []
    ).map((item) => ({
      name:
        item.testDefinition?.name ||
        item.testDefinition?.code ||
        "Test",
      results: buildTestResults(item),
    })),
    ...links,
  };

  return projected;
}

async function wasIssuedAsFinal(report) {
  if (report.status === "FINAL") return true;

  const history = await prisma.report.findMany({
    where: {
      orderId: report.orderId,
      laboratoryId: report.laboratoryId,
    },
    select: {
      id: true,
      previousReportId: true,
    },
  });
  const historyById = new Map(history.map((item) => [item.id, item]));
  const ancestorIds = [];
  let previousId = report.previousReportId;

  while (previousId && !ancestorIds.includes(previousId)) {
    ancestorIds.push(previousId);
    previousId = historyById.get(previousId)?.previousReportId || null;
  }

  if (ancestorIds.length === 0) return false;

  const finalAudit = await prisma.auditLog.findFirst({
    where: {
      laboratoryId: report.laboratoryId,
      entityType: "Report",
      action: "REPORT_CREATED",
      entityId: { in: ancestorIds },
      details: { path: ["status"], equals: "FINAL" },
    },
    select: { id: true },
  });

  return Boolean(finalAudit);
}

async function findCurrentIssuedReport(token) {
  if (typeof token !== "string" || !/^[a-f\d]{64}$/i.test(token)) {
    throw notFound();
  }

  const tokenReport = await prisma.report.findUnique({
    where: { verificationToken: token },
    select: {
      id: true,
      orderId: true,
      laboratoryId: true,
      status: true,
      snapshot: true,
      version: true,
      reportNumber: true,
      previousReportId: true,
      createdAt: true,
      verificationToken: true,
    },
  });

  if (!tokenReport || !ISSUED_STATUSES.has(tokenReport.status)) {
    throw notFound();
  }

  const currentReport = await prisma.report.findFirst({
    where: {
      orderId: tokenReport.orderId,
      laboratoryId: tokenReport.laboratoryId,
    },
    orderBy: { version: "desc" },
    select: {
      id: true,
      orderId: true,
      laboratoryId: true,
      status: true,
      snapshot: true,
      version: true,
      reportNumber: true,
      previousReportId: true,
      createdAt: true,
      verificationToken: true,
    },
  });

  if (
    !currentReport ||
    currentReport.id !== tokenReport.id ||
    currentReport.verificationToken !== token ||
    !ISSUED_STATUSES.has(currentReport.status)
  ) {
    throw notFound();
  }

  if (
    currentReport.status === "AMENDED" &&
    !(await wasIssuedAsFinal(currentReport))
  ) {
    throw notFound();
  }

  return currentReport;
}

async function getPublicReport(token) {
  const report = await findCurrentIssuedReport(token);
  return projectReport(report, { maskName: true });
}

async function getPublicPdfReport(token) {
  const report = await findCurrentIssuedReport(token);
  return projectReport(report, { maskName: false });
}

export {
  getPublicReport,
  getPublicPdfReport,
  findCurrentIssuedReport,
  projectReport,
  maskPatientName,
};
