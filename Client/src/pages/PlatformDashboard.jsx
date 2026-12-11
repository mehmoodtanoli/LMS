import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Building2,
  ClipboardList,
  FileCheck2,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { platformApi } from "../api/resources";
import { apiError } from "../api/client";
import { ErrorMessage, Loading } from "../components/Common";

const cards = [
  ["totalLabs", "Total laboratories", Building2],
  ["activeLabsThisWeek", "Active this week", Activity],
  ["totalOrders", "Orders across labs", ClipboardList],
  ["totalReports", "Reports across labs", FileCheck2],
  ["labsInactiveSevenDays", "Inactive 7+ days", TriangleAlert],
  ["subscriptionRevenue", "Subscription revenue", Wallet],
];

export default function PlatformDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    platformApi.dashboard()
      .then((response) => setData(response.data))
      .catch((err) => setError(apiError(err)));
  }, []);

  if (error) return <ErrorMessage error={error} />;
  if (!data) return <Loading text="Loading platform dashboard…" />;

  return (
    <div className="platform-dashboard">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Platform dashboard</h1>
          <p className="page-subtitle">Platform-wide operational counts.</p>
        </div>
        <Link className="btn-cancel" to="/admin/subscriptions?status=overdue">
          Review subscriptions
        </Link>
      </header>

      <div className="platform-stat-grid">
        {cards.map(([key, label, Icon]) => (
          <section className="platform-stat-card" key={key}>
            <div className="platform-stat-label">
              <span>{label}</span>
              <Icon size={18} aria-hidden="true" />
            </div>
            <strong>
              {key === "subscriptionRevenue"
                ? `Rs ${Number(data[key] || 0).toLocaleString()}`
                : Number(data[key] || 0).toLocaleString()}
            </strong>
          </section>
        ))}
      </div>
    </div>
  );
}
