import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supportApi } from "../api/resources";
import { apiError } from "../api/client";
import { ErrorMessage, Loading, roleLabel } from "../components/Common";
import {
  TICKET_STATUSES,
  TicketStatus,
  categoryLabel,
  dateTime,
} from "../components/TicketParts";
import { ArrowLeft, Send } from "lucide-react";

export default function SupportDeskTicket() {
  const { id } = useParams();
  const [ticket, setTicket] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const loadTicket = async () => {
    const response = await supportApi.deskGetTicket(id);
    setTicket(response.data.ticket);
  };

  useEffect(() => {
    let active = true;
    setTicket(null);
    setMessage("");
    setError("");
    setLoading(true);

    supportApi
      .deskGetTicket(id)
      .then((response) => active && setTicket(response.data.ticket))
      .catch((err) => active && setError(apiError(err)))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [id]);

  const sendReply = async (event) => {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      setError("Enter a reply before sending.");
      return;
    }

    setSending(true);
    setError("");
    try {
      await supportApi.deskReply(id, trimmed);
      setMessage("");
      await loadTicket();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSending(false);
    }
  };

  const changeStatus = async (event) => {
    const nextStatus = event.target.value;
    if (!ticket || nextStatus === ticket.status) return;

    setStatusBusy(true);
    setError("");
    try {
      await supportApi.deskSetStatus(id, nextStatus);
      await loadTicket();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setStatusBusy(false);
    }
  };

  if (loading) {
    return (
      <>
        <div className="form-page-top">
          <Link to="/support" className="back-nav-link">
            <ArrowLeft size={16} />
            <span>Back to Support Desk</span>
          </Link>
        </div>
        <Loading text="Loading ticket…" />
      </>
    );
  }

  if (!ticket) {
    return (
      <>
        <div className="form-page-top">
          <Link to="/support" className="back-nav-link">
            <ArrowLeft size={16} />
            <span>Back to Support Desk</span>
          </Link>
        </div>
        <ErrorMessage error={error} />
      </>
    );
  }

  const submitter = ticket.submitter || {};

  return (
    <div className="support-desk-ticket-page">
      <div className="form-page-top">
        <Link to="/support" className="back-nav-link">
          <ArrowLeft size={16} />
          <span>Back to Support Desk</span>
        </Link>
      </div>

      <header className="page-header-simple">
        <div>
          <h1 className="page-title">{ticket.subject}</h1>
          <p className="page-subtitle">
            {ticket.referenceCode} · {categoryLabel(ticket.category)}
          </p>
        </div>
        <TicketStatus value={ticket.status} />
      </header>

      <ErrorMessage error={error} />

      <div className="ticket-layout">
        <div className="ticket-main">
          <div className="ticket-card">
            <h2>Conversation</h2>
            <div className="ticket-thread">
              <article className="thread-message">
                <header className="thread-meta">
                  <strong>{submitter.displayName || "—"}</strong>
                  <span>{dateTime(ticket.createdAt)}</span>
                </header>
                <p className="thread-body">{ticket.description}</p>
              </article>
              {(ticket.replies || []).map((reply) => (
                <article
                  key={reply.id}
                  className={`thread-message ${reply.isStaff ? "staff" : ""}`}
                >
                  <header className="thread-meta">
                    <strong>{reply.author?.displayName || "—"}</strong>
                    <span>{dateTime(reply.createdAt)}</span>
                  </header>
                  <p className="thread-body">{reply.message}</p>
                </article>
              ))}
            </div>
          </div>

          <form className="ticket-card ticket-reply-form" onSubmit={sendReply}>
            <h2>Reply</h2>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={2000}
              disabled={sending}
              placeholder="Write your reply…"
              aria-label="Reply"
            />
            <div className="ticket-reply-actions">
              <span className="field-hint">{message.length}/2000</span>
              <button
                type="submit"
                className="btn-primary-action"
                disabled={sending || !message.trim()}
              >
                <Send size={16} />
                <span>{sending ? "Sending…" : "Send reply"}</span>
              </button>
            </div>
          </form>
        </div>

        <aside className="ticket-side">
          <div className="ticket-card">
            <h2>Status</h2>
            <select
              className="ticket-status-select"
              value={ticket.status}
              onChange={changeStatus}
              disabled={statusBusy}
              aria-label="Ticket status"
            >
              {TICKET_STATUSES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ticket-card">
            <h2>Details</h2>
            <dl className="ticket-info-list">
              <div>
                <dt>Submitter</dt>
                <dd>{submitter.displayName || "—"}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{submitter.email || "—"}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{submitter.role ? roleLabel(submitter.role) : "—"}</dd>
              </div>
              <div>
                <dt>Laboratory</dt>
                <dd>{ticket.laboratory?.name || "—"}</dd>
              </div>
              <div>
                <dt>Laboratory ID</dt>
                <dd>{ticket.laboratory?.id || "—"}</dd>
              </div>
              <div>
                <dt>Alternate contact</dt>
                <dd>{ticket.contactInfo || "—"}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{dateTime(ticket.createdAt)}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{dateTime(ticket.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
