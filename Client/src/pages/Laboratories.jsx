import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { laboratoriesApi, platformApi } from "../api/resources";
import { apiError } from "../api/client";
import { Empty, ErrorMessage, Loading, date, roleLabel } from "../components/Common";
import {
  Building2,
  Plus,
  Search,
  ArrowLeft,
  Save,
  Edit,
} from "lucide-react";

const subscriptionPaymentMethods = [
  ["BANK_TRANSFER", "Bank transfer"],
  ["JAZZCASH", "JazzCash"],
  ["EASYPAISA", "Easypaisa"],
  ["CASH", "Cash"],
];

export default function Laboratories() {
  const [laboratories, setLaboratories] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    laboratoriesApi
      .listAll()
      .then((r) => setLaboratories(r.data.laboratories || []))
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const toggle = async (lab) => {
    try {
      await laboratoriesApi.setStatus(lab.id, !lab.isActive);
      load();
    } catch (e) {
      setError(apiError(e));
    }
  };

  const filtered = laboratories.filter((l) =>
    l.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="laboratories-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Laboratories</h1>
          <p className="page-subtitle">
            Manage laboratory branches and clinical centers on the platform ({filtered.length} total)
          </p>
        </div>

        <Link className="btn-primary-action" to="/admin/laboratories/new">
          <Plus size={16} />
          <span>New Laboratory</span>
        </Link>
      </header>

      <ErrorMessage error={error} />

      {/* Search Toolbar */}
      <div className="orders-toolbar" style={{ marginBottom: "20px" }}>
        <div className="search-box" style={{ maxWidth: "460px" }}>
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search laboratories by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <Loading text="Loading laboratories…" />
      ) : filtered.length ? (
        <div className="table-card">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Laboratory Name</th>
                <th>Status</th>
                <th>Users</th>
                <th>Plan</th>
                <th>Next due</th>
                <th>Last activity</th>
                <th>Created</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id}>
                  {/* Name with Icon */}
                  <td className="cell-patient">
                    <div className="patient-avatar-box">
                      <div className="lab-avatar-icon">
                        <Building2 size={16} />
                      </div>
                      <div className="patient-info">
                        <Link
                          to={`/admin/laboratories/${l.id}`}
                          className="patient-name"
                        >
                          {l.name}
                        </Link>
                        <span className="patient-cnic">ID: {l.id.slice(0, 8)}…</span>
                      </div>
                    </div>
                  </td>

                  {/* Status */}
                  <td className="cell-status">
                    <span
                      className={`status-pill ${
                        l.isActive
                          ? "status-badge-finalized"
                          : "status-badge-cancelled"
                      }`}
                    >
                      {l.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </td>

                  {/* Users */}
                  <td className="cell-param-name">{l._count?.users ?? 0}</td>

                  <td className="cell-param-name">{l.plan}</td>

                  <td className="cell-created">{date(l.nextDueDate)}</td>

                  <td className="cell-created">{date(l.lastActivityAt)}</td>

                  {/* Created */}
                  <td className="cell-created">{date(l.createdAt)}</td>

                  {/* Actions */}
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "10px", alignItems: "center" }}>
                      <Link
                        to={`/admin/laboratories/${l.id}/edit`}
                        className="action-text-btn"
                      >
                        Edit
                      </Link>
                      <Link
                        to={`/admin/laboratories/${l.id}#subscription`}
                        className="action-text-btn"
                      >
                        Manage subscription
                      </Link>
                      <button
                        type="button"
                        className={l.isActive ? "action-text-btn-danger" : "action-text-btn"}
                        onClick={() => toggle(l)}
                      >
                        {l.isActive ? "Suspend" : "Reactivate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No matching laboratories found.</Empty>
      )}
    </div>
  );
}

export function LaboratoryForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    logoUrl: "",
    tagline: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(Boolean(id));

  useEffect(() => {
    if (id) {
      laboratoriesApi
        .get(id)
        .then((r) => setForm({
          name: r.data.laboratory.name || "",
          address: r.data.laboratory.address || "",
          phone: r.data.laboratory.phone || "",
          email: r.data.laboratory.email || "",
          logoUrl: r.data.laboratory.logoUrl || "",
          tagline: r.data.laboratory.tagline || "",
        }))
        .catch((e) => setError(apiError(e)))
        .finally(() => setBusy(false));
    }
  }, [id]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("Laboratory name is required.");
      return;
    }

    setError("");
    setBusy(true);

    try {
      const response = id
        ? await laboratoriesApi.update(id, form)
        : await laboratoriesApi.create(form);
      navigate(`/admin/laboratories/${response.data.laboratory.id}`);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  if (busy && id) return <Loading text="Loading laboratory details…" />;

  return (
    <div className="patient-form-page">
      <div className="form-page-top">
        <Link to="/admin/laboratories" className="back-nav-link">
          <ArrowLeft size={16} />
          <span>Back to Laboratories</span>
        </Link>
      </div>

      <header className="page-header-simple">
        <div>
          <h1 className="page-title">{id ? "Edit Laboratory" : "New Laboratory"}</h1>
          <p className="page-subtitle">
            Configure laboratory name, branch information, and diagnostic permissions
          </p>
        </div>
      </header>

      <ErrorMessage error={error} />

      <div className="patient-form-card" style={{ maxWidth: "600px" }}>
        <form onSubmit={submit} className="patient-styled-form">
          <div className="form-group-clean">
            <label>
              Laboratory Center Name <span className="required-star">*</span>
            </label>
            <input
              required
              placeholder="e.g. City Diagnostic Laboratory - Abbottabad"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <span className="field-hint">
              Enter the full official name of this laboratory or diagnostic facility
            </span>
          </div>

          <div className="form-group-clean">
            <label>Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          <div className="form-group-clean">
            <label>Contact number</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="form-group-clean">
            <label>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="form-group-clean">
            <label>Logo URL</label>
            <input
              type="url"
              value={form.logoUrl}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
            />
          </div>

          <div className="form-group-clean">
            <label>Report tagline</label>
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
          </div>

          <div className="form-actions-clean">
            <Link to="/admin/laboratories" className="btn-cancel">
              Cancel
            </Link>
            <button
              type="submit"
              className="btn-primary-action"
              disabled={busy}
            >
              <Save size={16} />
              <span>{busy ? "Saving…" : id ? "Update Laboratory" : "Create Laboratory"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LaboratoryDetail() {
  const { id } = useParams();
  const [laboratory, setLaboratory] = useState(null);
  const [payments, setPayments] = useState([]);
  const [subscriptionForm, setSubscriptionForm] = useState({
    plan: "LIMITED",
    subscriptionStartDate: "",
    nextDueDate: "",
  });
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    method: "",
    note: "",
    paidAt: "",
  });
  const [savingSubscription, setSavingSubscription] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [labResponse, subscriptionResponse] = await Promise.all([
        laboratoriesApi.get(id),
        platformApi.getSubscription(id),
      ]);
      const lab = labResponse.data.laboratory;
      setLaboratory(lab);
      setPayments(subscriptionResponse.data.payments || []);
      setSubscriptionForm({
        plan: lab.plan || "LIMITED",
        subscriptionStartDate: localDate(lab.subscriptionStartDate),
        nextDueDate: localDate(lab.nextDueDate),
      });
      setError("");
    } catch (e) {
      setError(apiError(e));
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const toggle = async () => {
    try {
      await laboratoriesApi.setStatus(id, !laboratory.isActive);
      load();
    } catch (e) {
      setError(apiError(e));
    }
  };

  const saveSubscription = async (event) => {
    event.preventDefault();
    setSavingSubscription(true);
    setError("");
    try {
      await platformApi.updateSubscription(id, {
        plan: subscriptionForm.plan,
        subscriptionStartDate: subscriptionForm.subscriptionStartDate
          ? `${subscriptionForm.subscriptionStartDate}T00:00:00.000Z`
          : undefined,
        nextDueDate: subscriptionForm.nextDueDate
          ? `${subscriptionForm.nextDueDate}T00:00:00.000Z`
          : null,
      });
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setSavingSubscription(false);
    }
  };

  const recordPayment = async (event) => {
    event.preventDefault();
    setSavingPayment(true);
    setError("");
    try {
      await platformApi.recordSubscriptionPayment(id, {
        amount: Number(paymentForm.amount),
        method: paymentForm.method,
        note: paymentForm.note,
        ...(paymentForm.paidAt && {
          paidAt: `${paymentForm.paidAt}T00:00:00.000Z`,
        }),
      });
      setPaymentForm({ amount: "", method: "", note: "", paidAt: "" });
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setSavingPayment(false);
    }
  };

  if (!laboratory && error) return <ErrorMessage error={error} />;
  if (!laboratory) return <Loading text="Loading laboratory…" />;

  const users = laboratory.users || [];

  return (
    <div className="laboratory-detail-page">
      <ErrorMessage error={error} />
      <div className="form-page-top">
        <Link to="/admin/laboratories" className="back-nav-link">
          <ArrowLeft size={16} />
          <span>Back to Laboratories</span>
        </Link>
      </div>

      <header className="page-header-simple">
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div className="lab-avatar-icon-lg">
            <Building2 size={24} />
          </div>
          <div>
            <h1 className="page-title">{laboratory.name}</h1>
            <p className="page-subtitle">
              Status:{" "}
              <span
                className={`status-pill ${
                  laboratory.isActive
                    ? "status-badge-finalized"
                    : "status-badge-cancelled"
                }`}
                style={{ marginLeft: "6px" }}
              >
                {laboratory.isActive ? "ACTIVE" : "INACTIVE"}
              </span>
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <Link className="btn-cancel" to="edit">
            <Edit size={15} />
            <span>Edit</span>
          </Link>
          <button
            type="button"
            className={laboratory.isActive ? "btn-cancel" : "btn-primary-action"}
            onClick={toggle}
          >
            {laboratory.isActive ? "Suspend" : "Reactivate"}
          </button>
        </div>
      </header>

      <section id="subscription" className="dashboard-panel subscription-management-panel">
        <div className="panel-top-bar">
          <div>
            <h2 className="panel-heading">Subscription</h2>
            <p className="page-subtitle">
              Started {date(laboratory.subscriptionStartDate)} · Next due {date(laboratory.nextDueDate)}
            </p>
          </div>
        </div>
        <form className="patient-styled-form" onSubmit={saveSubscription}>
          <div className="form-row-2col">
            <div className="form-group-clean">
              <label htmlFor="lab-plan">Plan</label>
              <select
                id="lab-plan"
                value={subscriptionForm.plan}
                onChange={(event) => setSubscriptionForm((current) => ({ ...current, plan: event.target.value }))}
              >
                <option value="LIMITED">LIMITED</option>
                <option value="MAX">MAX</option>
              </select>
            </div>
            <div className="form-group-clean">
              <label htmlFor="subscription-start-date">Subscription start date</label>
              <input
                id="subscription-start-date"
                type="date"
                value={subscriptionForm.subscriptionStartDate}
                onChange={(event) => setSubscriptionForm((current) => ({ ...current, subscriptionStartDate: event.target.value }))}
              />
            </div>
          </div>
          <div className="form-row-2col">
            <div className="form-group-clean">
              <label htmlFor="subscription-due-date">Next due date (blank means not scheduled)</label>
              <input
                id="subscription-due-date"
                type="date"
                value={subscriptionForm.nextDueDate}
                onChange={(event) => setSubscriptionForm((current) => ({ ...current, nextDueDate: event.target.value }))}
              />
            </div>
          </div>
          <div className="form-actions-clean">
            <button type="submit" className="btn-primary-action" disabled={savingSubscription}>
              {savingSubscription ? "Saving…" : "Save subscription"}
            </button>
          </div>
        </form>

        <div className="subscription-ledger">
          <h3 className="panel-heading">Payment ledger</h3>
          <p className="page-subtitle">Entries are permanent and cannot be edited or deleted.</p>
          <form className="subscription-payment-form" onSubmit={recordPayment}>
            <div className="form-group-clean">
              <label htmlFor="payment-amount">Amount (Rs)</label>
              <input id="payment-amount" type="number" min="0.01" step="0.01" required value={paymentForm.amount} onChange={(event) => setPaymentForm((current) => ({ ...current, amount: event.target.value }))} />
            </div>
            <div className="form-group-clean">
              <label htmlFor="payment-method">Method</label>
              <select id="payment-method" required value={paymentForm.method} onChange={(event) => setPaymentForm((current) => ({ ...current, method: event.target.value }))}>
                <option value="">Select a method</option>
                {subscriptionPaymentMethods.map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="form-group-clean">
              <label htmlFor="payment-note">Note (optional)</label>
              <input id="payment-note" maxLength={500} value={paymentForm.note} onChange={(event) => setPaymentForm((current) => ({ ...current, note: event.target.value }))} />
            </div>
            <div className="form-group-clean">
              <label htmlFor="payment-date">Paid date (defaults to today)</label>
              <input id="payment-date" type="date" value={paymentForm.paidAt} onChange={(event) => setPaymentForm((current) => ({ ...current, paidAt: event.target.value }))} />
            </div>
            <button type="submit" className="btn-primary-action" disabled={savingPayment}>
              {savingPayment ? "Recording…" : "Record payment"}
            </button>
          </form>
          {payments.length ? (
            <div className="table-card">
              <table className="clean-table">
                <thead><tr><th>Paid date</th><th>Amount</th><th>Method</th><th>Note</th><th>Recorded by</th></tr></thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{date(payment.paidAt)}</td>
                      <td>Rs {Number(payment.amount).toLocaleString()}</td>
                      <td>{subscriptionPaymentMethods.find(([value]) => value === payment.method)?.[1] || payment.method || "—"}</td>
                      <td>{payment.note || "—"}</td>
                      <td>{payment.actor?.email || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-subtext">No payments recorded.</div>}
        </div>
      </section>

      {/* Assigned Users Section */}
      <div className="dashboard-panel" style={{ marginTop: "24px" }}>
        <div className="panel-top-bar">
          <div>
            <h2 className="panel-heading">Assigned Staff & Operators</h2>
            <p className="page-subtitle" style={{ fontSize: "0.8rem", marginTop: "2px" }}>
              {users.length} user{users.length === 1 ? "" : "s"} attached to this laboratory
            </p>
          </div>
        </div>

        {users.length ? (
          <table className="clean-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="cell-patient-name">{u.email}</td>
                  <td>
                    <span className="test-tag">{roleLabel(u.role)}</span>
                  </td>
                  <td>
                    <span
                      className={`status-pill ${
                        u.isActive
                          ? "status-badge-finalized"
                          : "status-badge-cancelled"
                      }`}
                    >
                      {u.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </td>
                  <td className="cell-created">{date(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty-subtext">No staff accounts assigned to this laboratory yet.</div>
        )}
      </div>
    </div>
  );
}

function localDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}
