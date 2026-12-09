import { useEffect, useState, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ordersApi, reportsApi } from "../api/resources";
import { apiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Loading, ErrorMessage, Empty, patientName } from "../components/Common";
import {
  Printer,
  Search,
  FileText,
  X,
  CheckCircle2,
  Calendar,
  User,
  FlaskConical,
  MapPin,
  Phone,
  Mail,
  Activity,
  Trash2,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  ChevronDecorativeBar,
} from "../components/XpertLogo";
import { orderCode } from "../utils/orderCode";
import { computeFlag } from "../utils/flags";

function getInitials(name) {
  if (!name) return "PT";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}

function formatFinalizedDate(isoString, idx = 0) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  const day = d.getDate().toString().padStart(2, "0");
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"
  ];
  const month = monthNames[d.getMonth()];
  const year = d.getFullYear();
  const hours = d.getHours().toString().padStart(2, "0");
  const mins = d.getMinutes().toString().padStart(2, "0");
  return `${day} ${month} ${year} · ${hours}:${mins}`;
}

function getDoctorName(report) {
  if (report?.notes && report.notes.includes("Dr.")) {
    const match = report.notes.match(/Dr\.\s*[^,\n.]+/i);
    if (match) return match[0];
  }
  return "—";
}

function getSpecimenType(report) {
  // Use the specimen set on each test; fall back to a guess from the test name.
  const configured = [
    ...new Set(
      (report?.testItems || [])
        .map((i) => i.testDefinition?.specimenType)
        .filter(Boolean)
    ),
  ];
  if (configured.length) return configured.join(", ");

  const testsStr = (report?.testItems || [])
    .map((i) => `${i.testDefinition?.code || ""} ${i.testDefinition?.name || ""}`)
    .join(" ")
    .toUpperCase();
  if (testsStr.includes("PT") || testsStr.includes("APTT") || testsStr.includes("COAG"))
    return "Citrated Plasma";
  if (testsStr.includes("CBC") || testsStr.includes("BLOOD") || testsStr.includes("HEMO"))
    return "Whole Blood (EDTA)";
  if (testsStr.includes("URINE"))
    return "Mid-stream Urine";
  if (testsStr.includes("STOOL"))
    return "Stool Specimen";
  return "—";
}

function getReportTestTitle(report) {
  // Every test on the order, in order; a single test keeps its own name.
  const names = (report?.testItems || [])
    .map((i) => i.testDefinition?.name || i.testDefinition?.code)
    .filter(Boolean);
  return names.length ? names.join(" / ").toUpperCase() : "CLINICAL PATHOLOGY REPORT";
}


function isPresentResultValue(value) {
  if (value === null || value === undefined) return false;
  return typeof value === "string" ? value.trim().length > 0 : true;
}

function getReportRows(report) {
  const rows = [];
  const items = report?.testItems || [];

  // Check if any items have recorded results with parameter values
  let hasRecordedValues = false;

  items.forEach((item) => {
    const testCode = (item.testDefinition?.code || "").toUpperCase();
    const testName = (item.testDefinition?.name || testCode).toUpperCase();
    const resVal = item.result?.value;

    if (resVal && typeof resVal === "object" && Object.keys(resVal).length > 0) {
      hasRecordedValues = true;
      const paramDefs = item.testDefinition?.parameters || [];
      rows.push({ isHeader: true, title: testName || testCode });

      // Configured parameter order first, then any extra keys as stored.
      const position = (key) => {
        const i = paramDefs.findIndex((p) => p.id === key || p.name === key);
        const def = paramDefs[i];
        return i === -1 ? Number.MAX_SAFE_INTEGER : def.order ?? i;
      };
      Object.keys(resVal).sort((a, b) => position(a) - position(b)).forEach((key) => {
        const val = resVal[key];
        const def = paramDefs.find((p) => p.id === key || p.name === key) || {};
        rows.push({
          name: key,
          value: val,
          unit: def.unit || "",
          referenceRange: def.referenceRange || "",
          flag: computeFlag(val, def.referenceRange),
          resultStatus: item.result?.status,
        });
      });
    } else if (isPresentResultValue(resVal)) {
      hasRecordedValues = true;
      rows.push({ isHeader: true, title: testName || testCode });
      rows.push({
        name: testName || testCode || "Result",
        value: resVal,
        unit: item.result?.unit || "",
        referenceRange: item.result?.referenceRange || "",
        flag: computeFlag(resVal, item.result?.referenceRange),
        resultStatus: item.result?.status,
      });
    }
  });

  if (hasRecordedValues && rows.length > 0) {
    return rows;
  }

  return [];
}

function normalizePakistaniPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (/^03\d{9}$/.test(digits)) return `92${digits.slice(1)}`;
  if (/^92\d{10}$/.test(digits)) return digits;
  return "";
}

function getWhatsAppUrl(report) {
  const phone = normalizePakistaniPhone(report.patient?.phone);
  if (!phone || !report.pdfUrl) return "";
  const message = `Your ${report.reportNo} laboratory report is ready. Download the PDF: ${report.pdfUrl}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Print Preview Modal State
  const [previewReport, setPreviewReport] = useState(null);
  const { user } = useAuth();
  const canDelete = user?.role === "SUPERADMIN" || user?.role === "LAB_ADMIN";

  const loadData = () => {
    setLoading(true);
    Promise.all([
      reportsApi.listAll(),
      ordersApi.listAll(),
    ])
      .then(([r, o]) => {
        setReports(r.data.reports || []);
        setOrders(o.data.orders || []);
      })
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const removeReport = async (report) => {
    if (
      !window.confirm(
        `Delete report ${report.reportNo}? All versions of this report will be removed. This cannot be undone.`
      )
    )
      return;

    try {
      await reportsApi.remove(report.reportId);
      loadData();
    } catch (e) {
      setError(apiError(e));
    }
  };

  // Reports are sourced from the report records so status and identity remain authoritative.
  const displayReports = useMemo(() => {
    // Older versions replaced by an amendment are history, not separate reports.
    const list = reports.filter((rep) => rep.status !== "SUPERSEDED").map((rep) => {
        const order = rep.order || orders.find((o) => o.id === rep.orderId);
        const pat = rep.snapshot?.patient || order?.patient;
        const testItems = rep.snapshot?.orderedTestItems || order?.orderedTestItems || [];
        const totalAmount =
          rep.snapshot?.order?.totalAmount ??
          rep.order?.totalAmount ??
          order?.totalAmount ??
          null;
        return {
          id: rep.id,
          reportId: rep.id,
          reportNo: rep.reportNumber
            ? `RPT-${String(rep.reportNumber).padStart(6, "0")}`
            : "—",
          orderId: rep.orderId,
          orderCode: orderCode(rep.order || order),
          laboratory: rep.laboratory || order?.laboratory || null,
          patient: pat,
          testItems,
          amount: totalAmount,
          status: rep.status,
          version: rep.version || 1,
          createdAt: rep.createdAt,
          verificationUrl: rep.verificationUrl || "",
          pdfUrl: rep.pdfUrl || "",
          title: rep.title || "Diagnostic Pathology Report",
          results: testItems.map((i) => i.result).filter(Boolean),
          notes: order?.notes || "",
        };
      });

    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter((r) => {
      const code = `${r.reportNo} ${r.orderCode || ""}`.toLowerCase();
      const pName = `${r.patient?.name || ""} ${r.patient?.fullName || ""}`.toLowerCase();
      const cnic = (r.patient?.cnic || "").toLowerCase();
      const tests = r.testItems
        .map((i) => i.testDefinition?.code || "")
        .join(" ")
        .toLowerCase();
      return (
        code.includes(q) ||
        pName.includes(q) ||
        cnic.includes(q) ||
        tests.includes(q)
      );
    });
  }, [reports, orders, search]);

  const handlePrint = (report) => {
    setPreviewReport(report);
  };

  const triggerBrowserPrint = () => {
    window.print();
  };

  // Preview Report Metadata
  const patient = previewReport?.patient;
  const pName = patient ? patientName(patient) : "Patient";
  const doctorName = getDoctorName(previewReport);
  const specimenType = getSpecimenType(previewReport);
  const testTitle = getReportTestTitle(previewReport);
  const reportRows = previewReport ? getReportRows(previewReport) : [];
  const laboratory = previewReport?.laboratory;
  const printMarginTop = laboratory?.printMarginTop ?? 40;
  const printMarginBottom = laboratory?.printMarginBottom ?? 28;
  const testsRequiredStr = (previewReport?.testItems || [])
    .map((i) => i.testDefinition?.name || i.testDefinition?.code)
    .filter(Boolean)
    .join(", ") || testTitle;

  return (
    <div className="reports-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">
            Finalized lab reports ready for printing
          </p>
        </div>
      </header>

      <ErrorMessage error={error} />

      {/* Search Bar */}
      <div className="orders-toolbar" style={{ marginBottom: "20px" }}>
        <div className="search-box" style={{ maxWidth: "480px" }}>
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search by patient, order #, CNIC..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Reports Table */}
      {loading ? (
        <Loading text="Loading finalized reports…" />
      ) : displayReports.length ? (
        <div className="table-card">
          <table className="clean-table">
            <thead>
              <tr>
                <th style={{ width: "120px" }}>Report #</th>
                <th>Patient</th>
                <th>Tests</th>
                <th>Amount</th>
                <th>Finalized</th>
                <th style={{ textAlign: "right", width: "140px" }} />
              </tr>
            </thead>
            <tbody>
              {displayReports.map((report, idx) => {
                const pat = report.patient;
                const name = `${pat?.name || ""} ${pat?.fullName || ""}`.trim() || "Patient";
                const cnic = pat?.cnic || "";
                const initials = getInitials(name);
                const testItems = report.testItems || [];
                const finalizedStr = formatFinalizedDate(report.createdAt, idx);
                const whatsappUrl = ["FINAL", "AMENDED"].includes(report.status)
                  ? getWhatsAppUrl(report)
                  : "";

                return (
                  <tr key={report.id || idx}>
                    <td className="cell-order-num">{report.reportNo}</td>
                    <td className="cell-patient">
                      <div className="patient-avatar-box">
                        <span className="patient-avatar-circle">{initials}</span>
                        <div className="patient-info">
                          <span className="patient-name">{name}</span>
                          {cnic && <span className="patient-cnic">{cnic}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="cell-tests">
                      <div className="test-badge-row">
                        {testItems.length > 0 ? (
                          testItems.map((item, tIdx) => {
                            const code = (
                              item.testDefinition?.code
                            ).toUpperCase();
                            return (
                              <span key={item.id || tIdx} className="test-tag">
                                {code.length > 8 ? code.slice(0, 7) + "…" : code}
                              </span>
                            );
                          })
                        ) : "—"}
                      </div>
                    </td>
                    <td className="cell-amount">
                      <span className="amount-val">
                        {report.amount === null
                          ? "Bill not finalized"
                          : `Rs ${Number(report.amount).toLocaleString()}`}
                      </span>
                    </td>
                    <td className="cell-created">{finalizedStr}</td>
                    <td style={{ textAlign: "right" }}>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-print-action"
                          onClick={() => handlePrint(report)}
                        >
                          <Printer size={15} />
                          <span>View & Print</span>
                        </button>
                        {whatsappUrl && (
                          <a
                            className="btn-print-action"
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span>Send on WhatsApp</span>
                          </a>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="action-text-btn-danger"
                            onClick={() => removeReport(report)}
                            aria-label={`Delete report ${report.reportNo}`}
                          >
                            <Trash2 size={15} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No finalized reports available.</Empty>
      )}

      {/* Print Preview & Detail Modal */}
      {previewReport && (
        <div
          className="modal-backdrop"
          onClick={() => setPreviewReport(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="modal-card-clean print-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "780px", width: "95%" }}
          >
            <div className="modal-header-clean no-print">
              <h2>Diagnostic Report Preview</h2>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="btn-primary-action"
                  onClick={triggerBrowserPrint}
                >
                  <Printer size={16} />
                  <span>Print Document</span>
                </button>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setPreviewReport(null)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Per-lab margins for the pre-printed letterhead (header/footer space). */}
            <style>{`@media print { @page { size: A4 portrait; margin: ${printMarginTop}mm 15mm ${printMarginBottom}mm 15mm; } }`}</style>

            {/* Printable Lab Report Format */}
            <div className="printable-lab-report" id="printable-report">
              {/* Background Watermark */}
              <div className="xpert-watermark" aria-hidden="true">
                <Activity size={320} color="#0c3c6d" strokeWidth={1} />
              </div>

              {/* Header */}
              <div className="xpert-report-header">
                <div className="xpert-header-top">
                  <div className="xpert-logo-brand-group">
                    <div className="xpert-logo-box">
                      {laboratory?.logoUrl ? (
                        <img
                          src={laboratory.logoUrl}
                          alt=""
                          style={{ width: "52px", height: "52px", objectFit: "contain" }}
                        />
                      ) : (
                        <Activity size={52} color="#0c3c6d" />
                      )}
                    </div>
                    <div className="xpert-titles-group">
                      <div className="xpert-main-brand">
                        <span className="xpert-brand-xpert">
                          {laboratory?.name || "Laboratory Management System"}
                        </span>
                      </div>
                      {laboratory?.tagline && (
                        <div className="xpert-pill-badges">
                          <span className="xpert-pill xpert-pill-accurate">
                            {laboratory.tagline}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="xpert-header-meta">
                    <div className="xpert-report-id-badge">
                      <span className="xpert-id-label">REPORT NO.</span>
                      <span className="xpert-id-number">{previewReport.reportNo}</span>
                    </div>
                      <span className="xpert-instant-tag">ORDER {previewReport.orderCode}</span>
                  </div>
                </div>

                {/* Blue Chevron Decorative Divider */}
                <ChevronDecorativeBar color="#0c3c6d" height={14} />
              </div>

              {/* Patient Details Box (Fixes A2) */}
              <div className="xpert-patient-info-box">
                <div className="xpert-patient-grid">
                  <div className="xpert-patient-col">
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">PATIENT'S NAME:</span>
                      <span className="xpert-info-val patient-name-highlight">
                        {pName}
                      </span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">AGE / GENDER:</span>
                      <span className="xpert-info-val">
                        {patient?.age !== undefined && patient?.age !== null
                          ? `${patient.age} ${patient.ageUnit === "MONTHS" ? "mo" : patient.ageUnit === "DAYS" ? "d" : "Y"}`
                          : "—"}{" "}
                        / {patient?.gender ? patient.gender.charAt(0) + patient.gender.slice(1).toLowerCase() : "—"}
                      </span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">PHONE / CONTACT:</span>
                      <span className="xpert-info-val">
                        {patient?.phone || "—"}
                      </span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">REF. BY DOCTOR:</span>
                      <span className="xpert-info-val">
                        {doctorName}
                      </span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">TEST REQUIRED:</span>
                      <span className="xpert-info-val">
                        {testsRequiredStr}
                      </span>
                    </div>
                  </div>

                  <div className="xpert-patient-col">
                    <div className="xpert-info-row print-only">
                      <span className="xpert-info-lbl">REPORT NO.:</span>
                      <span className="xpert-info-val">{previewReport.reportNo}</span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">PATIENT CNIC / ID:</span>
                      <span className="xpert-info-val">
                        {patient?.cnic || "—"}
                      </span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">DATE &amp; TIME:</span>
                      <span className="xpert-info-val">
                        {formatFinalizedDate(previewReport.createdAt, 0)}
                      </span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">SPECIMEN TYPE:</span>
                      <span className="xpert-info-val">
                        {specimenType}
                      </span>
                    </div>
                    <div className="xpert-info-row">
                      <span className="xpert-info-lbl">REPORT STATUS:</span>
                      <span className="xpert-info-val">
                        <span
                          className={`xpert-status-badge ${
                            previewReport.status === "FINAL"
                              ? "xpert-status-normal"
                              : previewReport.status === "SUPERSEDED"
                              ? "xpert-status-superseded"
                              : "xpert-status-draft"
                          }`}
                        >
                          {previewReport.status === "FINAL"
                            ? "FINAL VERIFIED"
                            : previewReport.status === "AMENDED"
                            ? `AMENDED (V${previewReport.version || 2})`
                            : previewReport.status === "SUPERSEDED"
                            ? "SUPERSEDED"
                            : "DRAFT"}
                        </span>
                      </span>
                    </div>
                  </div>
                  {["FINAL", "AMENDED"].includes(previewReport.status) &&
                    previewReport.verificationUrl && (
                      <div className="report-verification-qr">
                        <QRCodeSVG
                          value={previewReport.verificationUrl}
                          size={76}
                          level="M"
                          includeMargin
                          aria-label="Scan to verify this report"
                        />
                        <span>Scan to verify</span>
                      </div>
                    )}
                </div>
              </div>

              {/* DRAFT Watermark if report is DRAFT (Fixes A5) */}
              {previewReport.status === "DRAFT" && (
                <div
                  className="report-draft-watermark"
                  style={{
                    position: "absolute",
                    top: "45%",
                    left: "10%",
                    right: "10%",
                    textAlign: "center",
                    transform: "rotate(-32deg)",
                    fontSize: "44px",
                    fontWeight: "900",
                    color: "rgba(220, 38, 38, 0.18)",
                    border: "5px dashed rgba(220, 38, 38, 0.28)",
                    padding: "16px",
                    letterSpacing: "4px",
                    pointerEvents: "none",
                    zIndex: 10,
                    borderRadius: "10px",
                  }}
                >
                  DRAFT — NOT FOR CLINICAL USE
                </div>
              )}

              {/* Centered Boxed Banner & Test Title */}
              <div className="xpert-banner-wrapper">
                <div className="xpert-test-report-banner">TEST REPORT</div>
                <h3 className="xpert-test-heading">{testTitle}</h3>
              </div>

              {/* Test Results Table */}
              <div className="xpert-results-table-wrap">
                <table className="xpert-results-table">
                  <thead>
                    <tr>
                      <th style={{ width: "38%" }}>Test Investigation</th>
                      <th style={{ width: "22%" }}>Observed Value</th>
                      <th style={{ width: "22%" }}>Reference Range</th>
                      <th style={{ width: "10%" }}>Unit</th>
                      <th style={{ width: "8%", textAlign: "center" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportRows.map((row, rIdx) => {
                      if (row.isHeader) {
                        return (
                          <tr key={`h-${rIdx}`}>
                            <td colSpan={5} className="report-panel-head">
                              {row.title}
                            </td>
                          </tr>
                        );
                      }
                      return (
                        <tr key={`r-${rIdx}`}>
                          <td>{row.name}</td>
                          <td>
                            <span className="xpert-val-bold">{row.value}</span>
                          </td>
                          <td>{row.referenceRange || "—"}</td>
                          <td>{row.unit || "—"}</td>
                          <td style={{ textAlign: "center" }}>
                            <span
                              className={`xpert-status-badge ${
                                row.flag === "High"
                                  ? "xpert-status-high"
                                  : row.flag === "Low"
                                  ? "xpert-status-low"
                                  : "xpert-status-normal"
                              }`}
                            >
                              {row.resultStatus === "FINALIZED"
                                ? row.flag || "Finalized"
                                : row.resultStatus || "—"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {/* Print only: keeps rows clear of the fixed signature at the page bottom. */}
                  <tfoot className="print-only">
                    <tr>
                      <td colSpan={5} className="report-signoff-spacer" />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Sign-off: blank line for wet signature and stamp. Fixed to page bottom in print. */}
              <div className="report-signoff-wrap">
              <div className="report-signoff">
                <div className="report-signoff-block">
                  <div className="xpert-sig-line" />
                  <p className="xpert-sig-name">Medical Technologist</p>
                  <p className="xpert-sig-title">Name: ______________________</p>
                </div>
              </div>
              <p className="report-signoff-note">
                Results relate only to the sample received. Not valid without signature and stamp.
              </p>
              </div>

              {/* Report Footer */}
              <div className="xpert-footer-section">
                <div className="xpert-footer-middle">
                  <div className="xpert-footer-seal">
                    <Activity size={52} color="#0c3c6d" />
                  </div>
                  <div className="xpert-footer-disclaimer-box">
                    <p className="xpert-disclaimer-title">ELECTRONICALLY VERIFIED REPORT</p>
                    <p className="xpert-disclaimer-text">
                      This report is generated electronically. A printed copy is valid only with the signature and stamp above.
                    </p>
                  </div>
                </div>

                {/* Bottom Bar matching Image */}
                <div className="xpert-bottom-bar">
                  <div className="xpert-bar-info">
                    <div className="xpert-bar-address">
                      <MapPin size={13} style={{ flexShrink: 0 }} />
                      <span>{laboratory?.address || "—"}</span>
                    </div>
                    <div className="xpert-bar-contact">
                      {laboratory?.phone && (
                        <>
                          <Phone size={13} style={{ flexShrink: 0 }} />
                          <span>Contact: {laboratory.phone}</span>
                        </>
                      )}
                      {laboratory?.phone && laboratory?.email && (
                        <span style={{ margin: "0 6px" }}>·</span>
                      )}
                      {laboratory?.email && (
                        <>
                          <Mail size={13} style={{ flexShrink: 0 }} />
                          <span>Email: {laboratory.email}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="xpert-bar-chevrons">
                    <svg width="45" height="16" viewBox="0 0 45 16" fill="none">
                      <polygon points="5,0 12,0 20,8 12,16 5,16 13,8" fill="#ffffff" opacity="0.9" />
                      <polygon points="17,0 24,0 32,8 24,16 17,16 25,8" fill="#ffffff" opacity="0.9" />
                      <polygon points="29,0 36,0 44,8 36,16 29,16 37,8" fill="#ffffff" opacity="0.9" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReportDetail() {
  const { id } = useParams();
  return <Reports />;
}
