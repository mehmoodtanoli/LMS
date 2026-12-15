import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supportApi } from "../api/resources";
import { apiError } from "../api/client";
import { Empty, ErrorMessage, Loading } from "../components/Common";
import {
  Pager,
  StatusPills,
  TicketStatus,
  TicketThread,
  categoryLabel,
  dateTime,
} from "../components/TicketParts";
import { ArrowLeft, Plus } from "lucide-react";

const PAGE_SIZE = 20;

export default function SupportTickets() {
  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);

    const params = { page, limit: PAGE_SIZE };
    if (status !== "ALL") params.status = status;

    supportApi
      .listTickets(params)
      .then((r) => {
        if (!active) return;
        setTickets(r.data.tickets || []);
        setMeta(r.meta || null);
        setError("");
      })
      .catch((e) => active && setError(apiError(e)))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [status, page]);

  const changeStatus = (next) => {
    setStatus(next);
    setPage(1);
  };

  return (
    <div className="support-tickets-page">
      <div className="form-page-top">
        <Link to="/support" className="back-nav-link">
          <ArrowLeft size={16} />
          <span>Back to Support</span>
        </Link>
      </div>

      <header className="page-header-simple">
        <div>
          <h1 className="page-title">My Support Tickets</h1>
          <p className="page-subtitle">
            Requests from your laboratory and the replies from the Natija Support
            Team
          </p>
        </div>
        <Link className="btn-primary-action" to="/support">
          <Plus size={16} />
          <span>New request</span>
        </Link>
      </header>

      <ErrorMessage error={error} />

      <div className="orders-toolbar">
        <StatusPills value={status} onChange={changeStatus} />
      </div>

      {loading ? (
        <Loading text="Loading tickets…" />
      ) : tickets.length ? (
        <>
          <div className="table-card">
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Replies</th>
                  <th>Submitted by</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td className="cell-order-num">
                      <Link
                        className="order-link"
                        to={`/support/tickets/${ticket.id}`}
                      >
                        {ticket.referenceCode}
                      </Link>
                    </td>
                    <td>
                      <Link
                        className="order-link"
                        to={`/support/tickets/${ticket.id}`}
                      >
                        {ticket.subject}
                      </Link>
                    </td>
                    <td>{categoryLabel(ticket.category)}</td>
                    <td>
                      <TicketStatus value={ticket.status} />
                    </td>
                    <td>{ticket.replyCount}</td>
                    <td>{ticket.submittedBy || "—"}</td>
                    <td className="cell-created">
                      {dateTime(ticket.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={meta} onPage={setPage} />
        </>
      ) : error ? null : (
        <Empty>No support tickets yet.</Empty>
      )}
    </div>
  );
}

export function SupportTicketView() {
  const { id } = useParams();
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setTicket(null);
    setError("");
    supportApi
      .getTicket(id)
      .then((r) => setTicket(r.data.ticket))
      .catch((e) => setError(apiError(e)));
  }, [id]);

  const sendReply = async (event) => {
    event.preventDefault();
    const text = message.trim();
    if (!text) {
      setError("Enter a reply before sending.");
      return;
    }

    setSending(true);
    setError("");
    try {
      await supportApi.replyToMyTicket(id, text);
      setMessage("");
      const response = await supportApi.getTicket(id);
      setTicket(response.data.ticket);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="support-ticket-view-page">
      <div className="form-page-top">
        <Link to="/support/tickets" className="back-nav-link">
          <ArrowLeft size={16} />
          <span>Back to My Tickets</span>
        </Link>
      </div>

      {!ticket ? (
        error ? <ErrorMessage error={error} /> : <Loading text="Loading ticket…" />
      ) : (
        <>
          <ErrorMessage error={error} />
          <header className="page-header-simple">
            <div>
              <h1 className="page-title">{ticket.subject}</h1>
              <p className="page-subtitle">
                {ticket.referenceCode} · {categoryLabel(ticket.category)}
              </p>
            </div>
            <TicketStatus value={ticket.status} />
          </header>

          <div className="ticket-layout">
            <div className="ticket-main">
              <div className="ticket-card">
                <h2>Conversation</h2>
                <TicketThread
                  ticket={ticket}
                  requester={ticket.submittedBy || "Your laboratory"}
                />
                {ticket.replyCount === 0 && (
                  <p className="field-hint" style={{ marginTop: "12px" }}>
                    No reply yet. The Natija Support Team will respond here.
                  </p>
                )}
              </div>
              <form className="ticket-card ticket-reply-form" onSubmit={sendReply}>
                <h2>Reply</h2>
                {(ticket.status === "RESOLVED" || ticket.status === "CLOSED") && (
                  <p className="field-hint">
                    Replying to a resolved or closed ticket will reopen it.
                  </p>
                )}
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={2000}
                  disabled={sending}
                  placeholder="Add information to this conversation…"
                  aria-label="Reply"
                />
                <div className="ticket-reply-actions">
                  <span className="field-hint">{message.length}/2000</span>
                  <button
                    type="submit"
                    className="btn-primary-action"
                    disabled={sending || !message.trim()}
                  >
                    {sending ? "Sending…" : "Send reply"}
                  </button>
                </div>
              </form>
            </div>

            <aside className="ticket-side">
              <div className="ticket-card">
                <h2>Details</h2>
                <dl className="ticket-info-list">
                  <div>
                    <dt>Reference</dt>
                    <dd>{ticket.referenceCode}</dd>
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
        </>
      )}
    </div>
  );
}
