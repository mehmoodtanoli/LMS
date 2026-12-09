import test from "node:test";
import assert from "node:assert/strict";
import { createReportPdf } from "../src/services/report-pdf.service.js";

test("PDF renders a report with Arabic text, margins, and verification QR", async () => {
  const report = {
    laboratory: {
      name: "نور لیب",
      tagline: "Clinical laboratory",
      printMarginTop: 40,
      printMarginBottom: 28,
    },
    reportNumber: "RPT-000024",
    reportDate: "2026-12-01T10:00:00.000Z",
    status: "FINAL",
    amendmentDate: null,
    patient: {
      name: "علی احمد",
      age: 31,
      ageUnit: "YEARS",
      gender: "MALE",
    },
    tests: [
      {
        name: "Complete Blood Count",
        results: [
          {
            name: "Hemoglobin",
            value: "13.2",
            unit: "g/dL",
            referenceRange: "12-16",
          },
        ],
      },
    ],
    verificationUrl: `http://localhost:5173/verify/${"d".repeat(64)}`,
  };

  const pdf = await createReportPdf(report);

  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.length > 1000);
});
