import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { adminDashboardApi } from "../api/resources";
import { apiError } from "../api/client";
import {
  Empty,
  ErrorMessage,
  Loading,
  date,
  patientName,
} from "../components/Common";
import { orderCode } from "../utils/orderCode";

const rs = (value) => `Rs ${Number(value || 0).toLocaleString()}`;

export default function Dues() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminDashboardApi
      .dues()
      .then((response) => setData(response.data))
      .catch((e) => setError(apiError(e)));
  }, []);

  if (error) return <ErrorMessage error={error} />;
  if (!data) return <Loading text="Loading outstanding dues…" />;

  const patients = data.patients || [];

  return (
    <div className="payments-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Outstanding dues</h1>
          <p className="page-subtitle">
            {patients.length
              ? `${patients.length} patient${patients.length === 1 ? "" : "s"} owe ${rs(data.totalDue)}`
              : "Patients who still owe money on finalized bills"}
          </p>
        </div>

        <Link
          to="/payments"
          className="btn-primary-action"
          style={{ textDecoration: "none" }}
        >
          <ArrowLeft size={16} />
          <span>Back to Payments</span>
        </Link>
      </header>

      {patients.length ? (
        <div className="table-card">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Phone</th>
                <th>Unpaid orders</th>
                <th>Oldest bill</th>
                <th>Billed</th>
                <th>Paid</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((patient) => (
                <tr key={patient.patientId}>
                  <td>
                    <Link
                      to={`/patients/${patient.patientId}`}
                      className="order-link"
                    >
                      {patientName(patient)}
                    </Link>
                  </td>
                  <td>{patient.phone || "—"}</td>
                  <td>
                    {patient.orders.map((order) => orderCode(order)).join(", ")}
                  </td>
                  <td>{date(patient.oldestOrderAt)}</td>
                  <td>{rs(patient.billed)}</td>
                  <td>{rs(patient.paid)}</td>
                  <td>
                    <strong>{rs(patient.balance)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No outstanding dues. Every finalized bill is fully paid.</Empty>
      )}
    </div>
  );
}
