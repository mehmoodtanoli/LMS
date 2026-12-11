import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { platformApi } from "../api/resources";
import { apiError } from "../api/client";
import { Empty, ErrorMessage, Loading, date } from "../components/Common";

export default function Subscriptions() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [laboratories, setLaboratories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const status = searchParams.get("status") === "overdue" ? "overdue" : "due-soon";

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    platformApi.dueSubscriptions(status)
      .then((response) => {
        if (active) setLaboratories(response.data.laboratories || []);
      })
      .catch((err) => {
        if (active) setError(apiError(err));
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [status]);

  return (
    <div className="subscriptions-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Subscriptions</h1>
          <p className="page-subtitle">Monthly plans due soon or overdue.</p>
        </div>
      </header>
      <ErrorMessage error={error} />
      <div className="orders-toolbar">
        <div className="subscription-tabs" role="group" aria-label="Subscription status">
          <button
            type="button"
            className={status === "due-soon" ? "btn-primary-action" : "btn-cancel"}
            onClick={() => setSearchParams({ status: "due-soon" })}
          >
            Due soon
          </button>
          <button
            type="button"
            className={status === "overdue" ? "btn-primary-action" : "btn-cancel"}
            onClick={() => setSearchParams({ status: "overdue" })}
          >
            Overdue
          </button>
        </div>
      </div>
      {loading ? (
        <Loading text="Loading subscriptions…" />
      ) : laboratories.length ? (
        <div className="table-card">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Laboratory</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Next due</th>
                <th>Manage</th>
              </tr>
            </thead>
            <tbody>
              {laboratories.map((lab) => (
                <tr key={lab.id}>
                  <td>{lab.name}</td>
                  <td>{lab.plan}</td>
                  <td>{lab.isActive ? "Active" : "Suspended"}</td>
                  <td>{date(lab.nextDueDate)}</td>
                  <td><Link to={`/admin/laboratories/${lab.id}`}>Open lab</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>{status === "overdue" ? "No overdue subscriptions." : "No subscriptions due in the next 7 days."}</Empty>
      )}
    </div>
  );
}
