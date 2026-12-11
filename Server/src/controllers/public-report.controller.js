import ApiResponse from "../utils/ApiResponse.js";
import {
  getPublicPdfReport,
  getPublicReport,
} from "../services/public-report.service.js";
import { createReportPdf } from "../services/report-pdf.service.js";

const verify = async (req, res) => {
  const report = await getPublicReport(req.params.token);
  return res
    .status(200)
    .json(new ApiResponse(200, "Report verified successfully.", { report }));
};

const downloadPdf = async (req, res) => {
  const report = await getPublicPdfReport(req.params.token);
  const pdf = await createReportPdf(report);
  const filename = `${report.reportNumber.toLowerCase()}.pdf`;

  res.set({
    "Cache-Control": "no-store",
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${filename}"`,
    "Content-Length": String(pdf.length),
  });
  return res.status(200).send(pdf);
};

export { verify, downloadPdf };
