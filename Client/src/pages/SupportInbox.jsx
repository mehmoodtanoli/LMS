import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supportApi } from "../api/resources";
import { apiError } from "../api/client";
import { Empty, ErrorMessage, Loading } from "../components/Common";
import {
  TICKET_STATUSES,
  TicketStatus,
  categoryLabel,
  dateTime,
} from "../components/TicketParts";
import { Search } from "lucide-react";

const PAGE_SIZE = 20;
const DEFAULT_STATUS = "OPEN,IN_PROGRESS";

export default function SupportInbox() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const params = { page, limit: PAGE_SIZE, status };
    if (status === "ALL") delete params.status;
    if (query) params.q = query;

    supportApi
      .deskListTickets(params)
      .then((response) => {
        if (!active) return;
        setTickets(response.data.tickets || []);
        setMeta(response.meta || null);
      })
      .catch((err) => {
        if (!active) return;
        setTickets([]);
        setMeta(null);
        setError(apiError(err));
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [query, status, page]);

  const changeStatus = (event) => {
    setStatus(event.target.value);
    setPage(1);
  };

  const openTicket = (id) => navigate(`/support/desk/${id}`);

  return (
    <div className="support-inbox-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Support Desk</h1>
          <p className="page-subtitle">Review and respond to support tickets.</p>
        </div>
      </header>

      <ErrorMessage error={error} />

      <div className="orders-toolbar">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="search"
            placeholder="Search reference or subject..."
            aria-label="Search reference or subject"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={100}
          />
        </div>

        <select
          className="toolbar-select"
          value={status}
          onChange={changeStatus}
          aria-label="Filter tickets by status"
        >
          <option value={DEFAULT_STATUS}>Open + In progress</option>
          <option value="ALL">All statuses</option>
          {TICKET_STATUSES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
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
                  <th>Laboratory</th>
                  <th>Submitter</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    tabIndex={0}
                    role="link"
                    aria-label={`Open ticket ${ticket.referenceCode}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => openTicket(ticket.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openTicket(ticket.id);
                      }
                    }}
                  >
                    <td className="cell-order-num">{ticket.referenceCode}</td>
                    <td>{ticket.subject}</td>
                    <td>{categoryLabel(ticket.category)}</td>
                    <td>{ticket.laboratory?.name || "—"}</td>
                    <td>{ticket.submitter?.displayName || "—"}</td>
                    <td>
                      <TicketStatus value={ticket.status} />
                    </td>
                    <td className="cell-created">{dateTime(ticket.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>
              {meta?.total ?? tickets.length} tickets
              {meta?.totalPages > 1
                ? ` · page ${meta.page} of ${meta.totalPages}`
                : ""}
            </span>
            <div className="pager-buttons">
              <button
                type="button"
                className="btn-cancel"
                disabled={!meta || page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-cancel"
                disabled={!meta || page >= (meta.totalPages || 1)}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      ) : error ? null : (
        <Empty>No tickets match these filters.</Empty>
      )}
    </div>
  );
}
