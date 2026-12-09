import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { publicReportsApi } from "../api/resources";
import { apiError } from "../api/client";
import { Loading } from "../components/Common";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

export default function VerifyReport() {
  const { token } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    publicReportsApi
      .verify(token)
      .then((response) => {
        if (active) setReport(response.data.report);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.status === 404
              ? "Report not found."
              : apiError(requestError),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <main className="public-report-page">
        <Loading text="Verifying report…" />
      </main>
    );
  }

  if (error || !report) {
    return (
      <main className="public-report-page">
        <section className="public-report-card">
          <h1>Report verification</h1>
          <p role="alert">{error || "Report not found."}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="public-report-page">
      <article className="public-report-card">
        <header className="public-report-header">
          <p className="public-report-eyebrow">Report verification</p>
          <h1>{report.laboratory.name}</h1>
          {report.laboratory.tagline && <p>{report.laboratory.tagline}</p>}
        </header>

        <section className="public-report-overview">
          <div>
            <span>Report number</span>
            <strong>{report.reportNumber}</strong>
          </div>
          <div>
            <span>Status</span>
            <strong>{report.status}</strong>
          </div>
          <div>
            <span>Report date</span>
            <strong>{formatDate(report.reportDate)}</strong>
          </div>
          {report.amendmentDate && (
            <div>
              <span>Amended</span>
              <strong>{formatDate(report.amendmentDate)}</strong>
            </div>
          )}
        </section>

        <section className="public-report-patient">
          <h2>Patient</h2>
          <p>
            <strong>{report.patient.name || "—"}</strong>
          </p>
          <p>
            Age:{" "}
            {report.patient.age === null || report.patient.age === undefined
              ? "—"
              : `${report.patient.age} ${report.patient.ageUnit === "MONTHS" ? "mo" : report.patient.ageUnit === "DAYS" ? "d" : "years"}`}
            {" · "}
            Gender: {report.patient.gender || "—"}
          </p>
        </section>

        <section className="public-report-tests">
          <h2>Results</h2>
          {report.tests.map((test, testIndex) => (
            <div className="public-report-test" key={`${test.name}-${testIndex}`}>
              <h3>{test.name}</h3>
              {test.results.length ? (
                <div className="public-report-result-list">
                  <div className="public-report-result public-report-result-header">
                    <strong>Parameter</strong>
                    <strong>Value</strong>
                    <strong>Unit</strong>
                    <strong>Reference range</strong>
                  </div>
                  {test.results.map((result, resultIndex) => (
                    <div
                      className="public-report-result"
                      key={`${result.name}-${resultIndex}`}
                    >
                      <strong>{result.name}</strong>
                      <span>{result.value}</span>
                      <span>{result.unit || "—"}</span>
                      <span>{result.referenceRange || "—"}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p>No result values are available.</p>
              )}
            </div>
          ))}
        </section>

        <footer className="public-report-footer">
          <a
            className="btn-primary-action"
            href={report.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View PDF
          </a>
        </footer>
      </article>
    </main>
  );
}
