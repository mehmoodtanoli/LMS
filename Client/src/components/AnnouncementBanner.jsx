import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { announcementsApi } from "../api/resources";
import { useAuth } from "../auth/AuthContext";
import { apiError } from "../api/client";
import { ErrorMessage, date } from "./Common";

const typeLabels = {
  INFO: "Information",
  WARNING: "Warning",
  MAINTENANCE: "Maintenance",
  PAYMENT: "Payment",
};

export default function AnnouncementBanner() {
  const [announcements, setAnnouncements] = useState([]);
  const [error, setError] = useState("");

  const { user } = useAuth();
  const mustChangePassword = Boolean(user?.mustChangePassword);

  // The API refuses everything but /me until a forced password change is done,
  // so wait for it and load once the flag clears.
  useEffect(() => {
    if (mustChangePassword) return undefined;
    let active = true;
    setError("");
    announcementsApi.active()
      .then((response) => {
        if (active) setAnnouncements(response.data.announcements || []);
      })
      .catch((err) => active && setError(apiError(err)));
    return () => { active = false; };
  }, [mustChangePassword]);

  const dismiss = async (id) => {
    try {
      await announcementsApi.dismiss(id);
      setAnnouncements((items) => items.filter((item) => item.id !== id));
      setError("");
    } catch (err) {
      setError(apiError(err));
    }
  };

  if (mustChangePassword || (!announcements.length && !error)) return null;
  return (
    <div className="announcement-area" aria-label="Laboratory notices">
      <ErrorMessage error={error} />
      {announcements.slice(0, 2).map((announcement) => (
        <section
          className={`announcement-banner announcement-${announcement.type.toLowerCase()}`}
          key={announcement.id}
          aria-label={`${typeLabels[announcement.type] || "Notice"}: ${announcement.title}`}
        >
          <div className="announcement-banner-copy">
            <span className="announcement-type">
              {typeLabels[announcement.type] || "Notice"}
            </span>
            <strong>{announcement.title}</strong>
            <span>{announcement.message}</span>
            {announcement.expiresAt && (
              <small>Until {date(announcement.expiresAt)}</small>
            )}
          </div>
          <button
            type="button"
            className="announcement-dismiss"
            aria-label={`Dismiss ${announcement.title}`}
            onClick={() => dismiss(announcement.id)}
          >
            <X size={18} />
          </button>
        </section>
      ))}
    </div>
  );
}
