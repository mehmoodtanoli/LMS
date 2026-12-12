import { useEffect, useState } from "react";
import { announcementsApi } from "../api/resources";
import { apiError } from "../api/client";
import { Empty, ErrorMessage, Loading, date } from "../components/Common";

const labels = {
  INFO: "Information",
  WARNING: "Warning",
  MAINTENANCE: "Maintenance",
  PAYMENT: "Payment",
};

export default function PastAnnouncements() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    announcementsApi.past({ page: 1, limit: 100 })
      .then((response) => setItems(response.data.announcements || []))
      .catch((err) => setError(apiError(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="past-announcements-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Past notices</h1>
          <p className="page-subtitle">Expired or inactive notices for this laboratory.</p>
        </div>
      </header>
      <ErrorMessage error={error} />
      {loading ? <Loading text="Loading past notices…" /> : items.length ? (
        <div className="announcement-list">
          {items.map((item) => (
            <article className={`announcement-card announcement-${item.type.toLowerCase()}`} key={item.id}>
              <div className="announcement-card-heading">
                <span className="announcement-type">{labels[item.type] || "Notice"}</span>
                <span className="announcement-expired">
                  {item.isActive ? `Expired ${date(item.expiresAt)}` : "Inactive"}
                </span>
              </div>
              <h2>{item.title}</h2>
              <p>{item.message}</p>
              <small>Posted {date(item.createdAt)}</small>
            </article>
          ))}
        </div>
      ) : <Empty>No past notices.</Empty>}
    </div>
  );
}
