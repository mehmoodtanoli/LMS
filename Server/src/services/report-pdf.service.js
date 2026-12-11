import { createRequire } from "node:module";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { textBidi } from "bidi-shaper/pdfkit";

const require = createRequire(import.meta.url);
const LATIN_FONT = require.resolve(
  "@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff",
);
const ARABIC_FONT = require.resolve(
  "@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff",
);
const FONT_FILES = {
  cyrillic: require.resolve(
    "@fontsource/noto-sans/files/noto-sans-cyrillic-400-normal.woff",
  ),
  cyrillicExt: require.resolve(
    "@fontsource/noto-sans/files/noto-sans-cyrillic-ext-400-normal.woff",
  ),
  devanagari: require.resolve(
    "@fontsource/noto-sans/files/noto-sans-devanagari-400-normal.woff",
  ),
  greek: require.resolve(
    "@fontsource/noto-sans/files/noto-sans-greek-400-normal.woff",
  ),
  greekExt: require.resolve(
    "@fontsource/noto-sans/files/noto-sans-greek-ext-400-normal.woff",
  ),
  latinExt: require.resolve(
    "@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff",
  ),
  vietnamese: require.resolve(
    "@fontsource/noto-sans/files/noto-sans-vietnamese-400-normal.woff",
  ),
};
const ARABIC_SCRIPT = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u;
const CYRILLIC_SCRIPT = /\p{Script=Cyrillic}/u;
const GREEK_SCRIPT = /\p{Script=Greek}/u;
const DEVANAGARI_SCRIPT = /\p{Script=Devanagari}/u;
const LATIN_EXT_SCRIPT = /[\u0100-\u02ff\u1e00-\u1eff]/u;
const VIETNAMESE_SCRIPT = /[\u1ea0-\u1ef9]/u;
const POINTS_PER_MM = 72 / 25.4;
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const LEFT_MARGIN = 42;
const RIGHT_MARGIN = 42;
const BOTTOM_BUFFER = 32;

function fontForText(value) {
  const text = String(value ?? "");
  if (ARABIC_SCRIPT.test(text)) return ARABIC_FONT;
  if (DEVANAGARI_SCRIPT.test(text)) return FONT_FILES.devanagari;
  if (CYRILLIC_SCRIPT.test(text)) {
    return /[\u0500-\u052f]/u.test(text)
      ? FONT_FILES.cyrillicExt
      : FONT_FILES.cyrillic;
  }
  if (GREEK_SCRIPT.test(text)) {
    return /[\u1f00-\u1fff]/u.test(text)
      ? FONT_FILES.greekExt
      : FONT_FILES.greek;
  }
  if (VIETNAMESE_SCRIPT.test(text)) return FONT_FILES.vietnamese;
  if (LATIN_EXT_SCRIPT.test(text)) return FONT_FILES.latinExt;
  return LATIN_FONT;
}

function drawText(doc, value, x, y, options = {}) {
  const text = String(value ?? "");
  doc.font(fontForText(text));
  if (ARABIC_SCRIPT.test(text)) {
    textBidi(doc, text, x, y, {
      ...options,
      bidi: { direction: "auto" },
    });
  } else {
    doc.text(text, x, y, options);
  }
}

function clampMargin(value, fallback, maximum) {
  return Number.isInteger(value) ? Math.min(Math.max(value, 0), maximum) : fallback;
}

function addPage(doc, header) {
  doc.addPage();
  drawPageHeader(doc, header);
}

function drawPageHeader(doc, header) {
  const width = PAGE_WIDTH - LEFT_MARGIN - RIGHT_MARGIN;
  doc.fillColor("#16324f");
  drawText(doc, header.laboratory.name, LEFT_MARGIN, doc.y, {
    width,
    align: "center",
    fontSize: 16,
    lineGap: 2,
  });
  doc.moveDown(0.25);

  if (header.laboratory.tagline) {
    doc.fillColor("#536579");
    drawText(doc, header.laboratory.tagline, LEFT_MARGIN, doc.y, {
      width,
      align: "center",
      fontSize: 9,
    });
    doc.moveDown(0.4);
  }

  doc.strokeColor("#b7c5d3")
    .lineWidth(1)
    .moveTo(LEFT_MARGIN, doc.y + 2)
    .lineTo(PAGE_WIDTH - RIGHT_MARGIN, doc.y + 2)
    .stroke();
  doc.y += 14;
}

function drawTableHeading(doc, y) {
  const left = LEFT_MARGIN;
  const widths = [180, 90, 130, 75];
  const labels = ["Test / Parameter", "Value", "Reference range", "Unit"];
  const height = 25;

  doc.fillColor("#eaf0f6")
    .rect(left, y, PAGE_WIDTH - LEFT_MARGIN - RIGHT_MARGIN, height)
    .fill();
  doc.fillColor("#16324f").fontSize(9);

  let x = left + 6;
  labels.forEach((label, index) => {
    drawText(doc, label, x, y + 7, {
      width: widths[index] - 8,
      fontSize: 9,
    });
    x += widths[index];
  });
  doc.y = y + height;
}

function drawResultRow(doc, row) {
  const left = LEFT_MARGIN;
  const widths = [180, 90, 130, 75];
  const values = [row.name, row.value, row.referenceRange || "—", row.unit || "—"];
  const top = doc.y + 4;
  const height = Math.max(
    ...values.map((value, index) => {
      const text = String(value);
      doc.font(fontForText(text));
      return doc.heightOfString(text, {
        width: widths[index] - 12,
        fontSize: 9,
      });
    }),
    13,
  );

  let x = left + 6;
  values.forEach((value, index) => {
    drawText(doc, value, x, top, {
      width: widths[index] - 12,
      fontSize: 9,
    });
    x += widths[index];
  });

  doc.strokeColor("#d9e1e8")
    .lineWidth(0.5)
    .moveTo(left, top + height + 4)
    .lineTo(PAGE_WIDTH - RIGHT_MARGIN, top + height + 4)
    .stroke();
  doc.y = top + height + 9;
}

async function createReportPdf(report) {
  const topMm = clampMargin(report.laboratory.printMarginTop, 40, 80);
  const bottomMm = clampMargin(report.laboratory.printMarginBottom, 28, 60);
  const topMargin = topMm * POINTS_PER_MM;
  const bottomMargin = bottomMm * POINTS_PER_MM;
  const verificationUrl = report.verificationUrl;

  if (!verificationUrl) {
    throw new Error("Report verification URL is missing.");
  }

  const qrCode = await QRCode.toBuffer(verificationUrl, {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 1,
    width: 180,
  });
  const doc = new PDFDocument({
    size: "A4",
    margins: {
      top: topMargin,
      right: RIGHT_MARGIN,
      bottom: bottomMargin,
      left: LEFT_MARGIN,
    },
    bufferPages: false,
    compress: true,
  });
  const chunks = [];
  const bufferPromise = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.y = topMargin;
  const bodyWidth = PAGE_WIDTH - LEFT_MARGIN - RIGHT_MARGIN;
  const patient = report.patient;
  const statusText =
    report.status === "AMENDED"
      ? `AMENDED · ${new Date(report.amendmentDate).toLocaleDateString("en-GB")}`
      : "FINAL";

  drawPageHeader(doc, report);
  doc.fillColor("#16324f").fontSize(11);
  drawText(doc, `Report ${report.reportNumber}`, LEFT_MARGIN, doc.y, {
    width: bodyWidth - 105,
    fontSize: 11,
  });
  drawText(doc, `Status: ${statusText}`, LEFT_MARGIN, doc.y + 17, {
    width: bodyWidth - 105,
    fontSize: 9,
  });
  drawText(
    doc,
    `Report date: ${new Date(report.reportDate).toLocaleString("en-GB")}`,
    LEFT_MARGIN,
    doc.y + 32,
    { width: bodyWidth - 105, fontSize: 9 },
  );

  const qrSize = 74;
  const qrX = PAGE_WIDTH - RIGHT_MARGIN - qrSize;
  const qrY = doc.y - 2;
  doc.image(qrCode, qrX, qrY, { width: qrSize, height: qrSize });
  doc.y = Math.max(doc.y + 50, qrY + qrSize) + 10;

  doc.fillColor("#263746").fontSize(10);
  drawText(doc, "Patient:", LEFT_MARGIN, doc.y, {
    width: 52,
    fontSize: 10,
  });
  drawText(doc, patient.name || "—", LEFT_MARGIN + 52, doc.y, {
    width: bodyWidth - 52,
    fontSize: 10,
  });
  doc.moveDown(0.25);
  const age =
    patient.age === null || patient.age === undefined
      ? "—"
      : `${patient.age} ${patient.ageUnit === "MONTHS" ? "mo" : patient.ageUnit === "DAYS" ? "d" : "years"}`;
  drawText(doc, `Age: ${age}    Gender: ${patient.gender || "—"}`, LEFT_MARGIN, doc.y, {
    width: bodyWidth,
    fontSize: 9,
  });
  doc.moveDown(1);

  const rows = [];
  for (const test of report.tests) {
    rows.push({ isHeading: true, name: test.name });
    for (const result of test.results) rows.push(result);
  }

  drawTableHeading(doc, doc.y);
  for (const row of rows) {
    const requiredHeight = row.isHeading ? 24 : 38;
    if (doc.y + requiredHeight > PAGE_HEIGHT - bottomMargin - BOTTOM_BUFFER) {
      addPage(doc, report);
      drawTableHeading(doc, doc.y);
    }

    if (row.isHeading) {
      doc.fillColor("#1c4d77").fontSize(10);
      drawText(doc, row.name, LEFT_MARGIN + 4, doc.y + 6, {
        width: bodyWidth - 8,
        fontSize: 10,
      });
      doc.y += 22;
    } else {
      doc.fillColor("#263746");
      drawResultRow(doc, row);
    }
  }

  doc.end();
  return bufferPromise;
}

export { createReportPdf };
