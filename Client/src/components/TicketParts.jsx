import { roleLabel } from "./Common";

export const TICKET_STATUSES = [
  { id: "OPEN", label: "Open" },
  { id: "IN_PROGRESS", label: "In progress" },
  { id: "RESOLVED", label: "Resolved" },
  { id: "CLOSED", label: "Closed" },
];

export const TICKET_CATEGORIES = [
  { id: "TECHNICAL_ISSUE", label: "Technical issue" },
  { id: "COMPLAINT", label: "Complaint" },
  { id: "FEATURE_REQUEST", label: "Feature request" },
  { id: "GENERAL_INQUIRY", label: "General inquiry" },
  { id: "OTHER", label: "Other" },
];

const labelOf = (list, id) =>
  list.find((item) => item.id === id)?.label || String(id || "—");

export const statusLabel = (id) => labelOf(TICKET_STATUSES, id);
export const categoryLabel = (id) => labelOf(TICKET_CATEGORIES, id);

export const dateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export function TicketStatus({ value }) {
  const slug = String(value || "")
    .toLowerCase()
    .replaceAll("_", "-");
  return (
    <span className={`ticket-status ticket-status-${slug}`}>
      {statusLabel(value)}
    </span>
  );
}

export function StatusPills({ value, onChange }) {
  return (
    <div className="filter-pill-group">
      {[{ id: "ALL", label: "All" }, ...TICKET_STATUSES].map((pill) => (
        <button
          type="button"
          key={pill.id}
          className={`filter-pill-btn ${value === pill.id ? "active" : ""}`}
          onClick={() => onChange(pill.id)}
        >
          {pill.label}
        </button>
      ))}
    </div>
  );
}

export function Pager({ meta, onPage }) {
  if (!meta) return null;
  return (
    <div className="pager">
      <span>
        {meta.total} ticket{meta.total === 1 ? "" : "s"}
        {meta.totalPages > 1
          ? ` · page ${meta.page} of ${meta.totalPages}`
          : ""}
      </span>
      {meta.totalPages > 1 && (
        <div className="pager-buttons">
          <button
            type="button"
            className="btn-cancel"
            disabled={meta.page <= 1}
            onClick={() => onPage(meta.page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn-cancel"
            disabled={meta.page >= meta.totalPages}
            onClick={() => onPage(meta.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

// Staff see who replied; lab users only ever receive the string "Natija Support Team".
const authorLabel = (author) => {
  if (typeof author === "string") return author;
  if (author?.displayName) return author.displayName;
  if (author?.email) return `${author.email} · ${roleLabel(author.role)}`;
  return "Natija Support Team";
};

export function TicketThread({ ticket, requester }) {
  const replies = ticket.replies || [];
  return (
    <div className="ticket-thread">
      <article className="thread-message">
        <header className="thread-meta">
          <strong>{requester}</strong>
          <span>{dateTime(ticket.createdAt)}</span>
        </header>
        <p className="thread-body">{ticket.description}</p>
      </article>
      {replies.map((reply) => (
        <article key={reply.id} className="thread-message staff">
          <header className="thread-meta">
            <strong>{authorLabel(reply.author)}</strong>
            <span>{dateTime(reply.createdAt)}</span>
          </header>
          <p className="thread-body">{reply.message}</p>
        </article>
      ))}
    </div>
  );
}
