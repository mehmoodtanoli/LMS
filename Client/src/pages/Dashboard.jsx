import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Clock,
  Users,
  ClipboardList,
  FlaskConical,
  TrendingUp,
  ArrowRight,
  AlertTriangle,
  FileCheck,
} from "lucide-react";
import { adminDashboardApi } from "../api/resources";
import { apiError } from "../api/client";
import { Loading, ErrorMessage } from "../components/Common";
import { orderCode } from "../utils/orderCode";

// An open order older than this gets the warning icon in Active Work.
const OVERDUE_HOURS = 24;

const cardLinkStyle = {
  textDecoration: "none",
  color: "inherit",
  cursor: "pointer",
};
const prominentCardLinkStyle = { textDecoration: "none", cursor: "pointer" };

function getFormattedToday() {
  const now = new Date();
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

function formatTime(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  const hours = d.getHours().toString().padStart(2, "0");
  const mins = d.getMinutes().toString().padStart(2, "0");
  return `${hours}:${mins}`;
}

function ageHours(isoString) {
  if (!isoString) return 0;
  return Math.max(0, (Date.now() - new Date(isoString).getTime()) / 3600000);
}

function formatAge(isoString) {
  const hours = ageHours(isoString);
  if (hours < 1) return "just now";
  if (hours < 24) return `${Math.floor(hours)}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const formatOrderNum = (order) => orderCode(order);

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminDashboardApi
      .summary()
      .then((response) => setData(response.data))
      .catch((e) => setError(apiError(e)));
  }, []);

  if (error) return <ErrorMessage error={error} />;
  if (!data) return <Loading text="Loading dashboard…" />;

  const {
    pendingResults,
    unpaidOrdersAmount,
    patientsToday,
    ordersToday,
    reportsFinalizedToday,
    testsInCatalog,
    totalRevenueCollected,
  } = data;

  const recentOrders = data.recentOrders || [];
  const activeWorkOrders = data.activeWorkOrders || [];

  return (
    <div className="dashboard-page">
      {/* Page Header */}
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">{getFormattedToday()}</p>
        </div>
      </header>

      {/* Top 4 Metrics Cards Grid matching Image 3 */}
      <div className="metrics-row-top">
        {/* Card 1: Prominent Hero Blue Card */}
        <Link
          to="/results"
          className="stat-card stat-card-prominent"
          style={prominentCardLinkStyle}
        >
          <div className="stat-card-header">
            <span className="stat-label">Pending Results</span>
            <Clock size={18} className="stat-icon-prominent" />
          </div>
          <div className="stat-value">{pendingResults}</div>
        </Link>

        {/* Card 2: Unpaid Orders */}
        <Link to="/payments/dues" className="stat-card" style={cardLinkStyle}>
          <div className="stat-card-header">
            <span className="stat-label">Outstanding dues</span>
            <span className="currency-symbol-icon">Rs</span>
          </div>
          <div className="stat-value">
            Rs {Number(unpaidOrdersAmount || 0).toLocaleString()}
          </div>
        </Link>

        {/* Card 3: Today's Patients */}
        <Link to="/patients" className="stat-card" style={cardLinkStyle}>
          <div className="stat-card-header">
            <span className="stat-label">Today's Patients</span>
            <Users size={18} className="stat-icon-neutral" />
          </div>
          <div className="stat-value">{patientsToday}</div>
        </Link>

        {/* Card 4: Today's Orders */}
        <Link to="/orders" className="stat-card" style={cardLinkStyle}>
          <div className="stat-card-header">
            <span className="stat-label">Today's Orders</span>
            <ClipboardList size={18} className="stat-icon-neutral" />
          </div>
          <div className="stat-value">{ordersToday}</div>
        </Link>
      </div>

      {/* Row 2: 3 Metrics Cards Grid matching Image 3 */}
      <div className="metrics-row-bottom">
        {/* Card 5: Reports Finalized Today */}
        <Link to="/reports" className="stat-card" style={cardLinkStyle}>
          <div className="stat-card-header">
            <div className="stat-title-with-icon">
              <TrendingUp size={16} className="stat-row-icon" />
              <span className="stat-label">Reports Finalized Today</span>
            </div>
          </div>
          <div className="stat-value">{reportsFinalizedToday}</div>
        </Link>

        {/* Card 6: Tests in Catalog */}
        <Link to="/admin/tests" className="stat-card" style={cardLinkStyle}>
          <div className="stat-card-header">
            <div className="stat-title-with-icon">
              <FlaskConical size={16} className="stat-row-icon" />
              <span className="stat-label">Tests in Catalog</span>
            </div>
          </div>
          <div className="stat-value">{testsInCatalog}</div>
        </Link>

        {/* Card 7: Total Revenue Collected */}
        <Link to="/payments" className="stat-card" style={cardLinkStyle}>
          <div className="stat-card-header">
            <div className="stat-title-with-icon">
              <span className="currency-symbol-icon-small">Rs</span>
              <span className="stat-label">Total Revenue Collected</span>
            </div>
          </div>
          <div className="stat-value">
            Rs {Number(totalRevenueCollected || 0).toLocaleString()}
          </div>
        </Link>
      </div>

      {/* Bottom 2 Column Split Grid matching Image 3 */}
      <div className="dashboard-split-grid">
        {/* Left: Recent Orders */}
        <div className="dashboard-panel">
          <div className="panel-top-bar">
            <h2 className="panel-heading">Recent Orders</h2>
            <Link to="/orders" className="panel-action-link">
              <span>View all</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <table className="clean-table compact">
            <thead>
              <tr>
                <th>Order</th>
                <th>Patient</th>
                <th>Time</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length ? (
                recentOrders.map((order, idx) => {
                  const code = formatOrderNum(order, idx);
                  const pName =
                    `${order.patient?.name || ""} ${
                      order.patient?.fullName || ""
                    }`.trim() || "Patient";
                  const time = formatTime(order.createdAt);
                  const status = (order.status || "PENDING").toUpperCase();

                  let statusClass = "status-badge-pending";
                  let statusText = "Pending";
                  if (status === "IN_PROGRESS") {
                    statusClass = "status-badge-inprogress";
                    statusText = "In Progress";
                  } else if (status === "COMPLETED" || status === "FINALIZED") {
                    statusClass = "status-badge-finalized";
                    statusText = "Finalized";
                  }

                  return (
                    <tr key={order.id}>
                      <td className="cell-order-num">
                        <Link
                          to={`/results?orderId=${order.id}`}
                          className="order-link"
                        >
                          {code}
                        </Link>
                      </td>
                      <td className="cell-patient-compact">{pName}</td>
                      <td className="cell-time">{time}</td>
                      <td className="cell-status">
                        <span className={`status-pill ${statusClass}`}>
                          {statusText}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="cell-empty">
                    No recent orders.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Right: Active Work (oldest open order first) */}
        <div className="dashboard-panel">
          <div className="panel-top-bar">
            <h2 className="panel-heading">Active Work</h2>
            <Link to="/results" className="panel-action-link">
              <span>Enter results</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="active-work-list">
            {activeWorkOrders.length ? (
              activeWorkOrders.map((order, idx) => {
                const code = formatOrderNum(order, idx);
                const pName =
                  `${order.patient?.name || ""} ${
                    order.patient?.fullName || ""
                  }`.trim() || "Patient";
                const testItems = order.orderedTestItems || [];
                const testCount = order.testCount ?? testItems.length;
                const pendingCount = order.pendingCount ?? 0;
                const status = (order.status || "PENDING").toUpperCase();
                const isOverdue = ageHours(order.createdAt) >= OVERDUE_HOURS;

                let statusClass = "status-badge-pending";
                let statusText = "Pending";
                if (status === "IN_PROGRESS") {
                  statusClass = "status-badge-inprogress";
                  statusText = "In Progress";
                }

                return (
                  <Link
                    key={order.id}
                    to={`/results?orderId=${order.id}`}
                    className="active-work-card"
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <div className="work-main-info">
                      <h3 className="work-patient-name">{pName}</h3>
                      <p className="work-order-sub">
                        {code} · {testCount} test{testCount === 1 ? "" : "s"} ·{" "}
                        {pendingCount} pending · {formatAge(order.createdAt)}
                      </p>
                      <div className="work-test-badges">
                        {testItems.map((item, tIdx) => {
                          const c = (
                            item.testDefinition?.code || "TST"
                          ).toUpperCase();
                          return (
                            <span
                              key={item.id || tIdx}
                              className="test-tag"
                              style={
                                item.pending ? undefined : { opacity: 0.45 }
                              }
                            >
                              {c.length > 8 ? c.slice(0, 7) + "…" : c}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="work-status-col">
                      <div className="status-with-warning">
                        {isOverdue && (
                          <AlertTriangle
                            size={14}
                            className="warning-icon-pill"
                          />
                        )}
                        <span className={`status-pill ${statusClass}`}>
                          {statusText}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })
            ) : (
              <div className="empty-subtext">
                No active laboratory work pending.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
