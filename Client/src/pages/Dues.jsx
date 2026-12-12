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
            {`${data.patientCount || 0} ${data.patientCount === 1 ? "patient owes" : "patients owe"} ${rs(data.totalDue)}`}
            {data.unbilledPatientCount > 0
              ? `, ${data.unbilledPatientCount} more have unbilled orders`
              : ""}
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
                <th>Order</th>
                <th>Date</th>
                <th>Billed</th>
                <th>Paid</th>
                <th>Balance</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {patients.flatMap((patient) => [
                <tr key={`${patient.patientId}-summary`}>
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
                    {patient.orderCount === 0
                      ? `Not billed: ${patient.unbilledCount}`
                      : `${patient.orderCount} unpaid${patient.unbilledCount > 0
                          ? ` · ${patient.unbilledCount} not billed`
                          : ""}`}
                  </td>
                  <td>{date(patient.oldestOrderAt)}</td>
                  <td>{patient.orderCount === 0 ? "—" : rs(patient.billed)}</td>
                  <td>{patient.orderCount === 0 ? "—" : rs(patient.paid)}</td>
                  <td>
                    <strong>
                      {patient.orderCount === 0 ? "—" : rs(patient.balance)}
                    </strong>
                  </td>
                  <td></td>
                </tr>,
                ...(patient.orders || []).map((order) => (
                  <tr key={`${patient.patientId}-${order.id}`}>
                    <td></td>
                    <td></td>
                    <td>{orderCode(order)}</td>
                    <td>{date(order.createdAt)}</td>
                    <td>{rs(order.billed)}</td>
                    <td>{rs(order.paid)}</td>
                    <td><strong>{rs(order.balance)}</strong></td>
                    <td>
                      <Link
                        to={`/payments?orderId=${encodeURIComponent(order.id)}`}
                        className="btn-primary-action"
                        style={{ textDecoration: "none" }}
                      >
                        Collect
                      </Link>
                    </td>
                  </tr>
                )),
                ...(patient.unbilledOrders || []).map((order) => (
                  <tr key={`${patient.patientId}-${order.id}-unbilled`}>
                    <td></td>
                    <td></td>
                    <td>Not billed</td>
                    <td>{date(order.createdAt)}</td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                    <td>
                      <Link
                        to={`/payments?orderId=${encodeURIComponent(order.id)}`}
                        className="btn-primary-action"
                        style={{ textDecoration: "none" }}
                      >
                        Set bill and collect
                      </Link>
                    </td>
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No outstanding dues or unbilled orders.</Empty>
      )}
    </div>
  );
}
