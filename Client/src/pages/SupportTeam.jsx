import { Fragment, useEffect, useState } from "react";
import { adminUsersApi } from "../api/resources";
import { apiError } from "../api/client";
import { ErrorMessage, Loading, date } from "../components/Common";
import { generatePassword } from "../utils/password";
import { KeyRound, Plus, RefreshCw } from "lucide-react";

export default function SupportTeam() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  const [resetValue, setResetValue] = useState("");

  const load = () => {
    setLoading(true);
    adminUsersApi
      .listAll({ role: "SUPPORT_STAFF" })
      .then((r) => setStaff(r.data.users || []))
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const create = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (form.password.length < 8) {
      setError("The temporary password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      const email = form.email.trim();
      await adminUsersApi.create({
        email,
        password: form.password,
        role: "SUPPORT_STAFF",
      });
      setNotice(
        `Account created for ${email}. Share the temporary password with them directly.`,
      );
      setForm({ email: "", password: "" });
      setAdding(false);
      load();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (member) => {
    setError("");
    setNotice("");
    try {
      await adminUsersApi.setStatus(member.id, !member.isActive);
      load();
    } catch (err) {
      setError(apiError(err));
    }
  };

  const openReset = (member) => {
    setResetFor(member.id);
    setResetValue("");
    setError("");
    setNotice("");
  };

  const saveReset = async (member) => {
    if (resetValue.length < 8) {
      setError("The new password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await adminUsersApi.update(member.id, { password: resetValue });
      setNotice(
        `Password reset for ${member.email}. Share the new password with them directly.`,
      );
      setResetFor(null);
      setResetValue("");
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="support-team-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Support Team</h1>
          <p className="page-subtitle">
            Staff who answer tickets and register laboratories. They cannot see
            patient data, billing or settings.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary-action"
          onClick={() => setAdding((open) => !open)}
        >
          <Plus size={16} />
          <span>{adding ? "Close" : "Add support staff"}</span>
        </button>
      </header>

      <ErrorMessage error={error} />
      {notice ? <div className="alert-success-clean">{notice}</div> : null}

      {adding && (
        <form className="ticket-card team-add-form" onSubmit={create}>
          <h2>New support staff account</h2>
          <div className="form-row-2col">
            <div className="form-group-clean">
              <label>
                Email <span className="required-star">*</span>
              </label>
              <input
                required
                type="email"
                placeholder="e.g. support@yourcompany.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="form-group-clean">
              <label>
                Temporary password <span className="required-star">*</span>
              </label>
              <div className="password-row">
                <input
                  required
                  type="text"
                  minLength={8}
                  maxLength={128}
                  autoComplete="off"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      password: generatePassword(),
                    }))
                  }
                >
                  <RefreshCw size={15} />
                  <span>Generate</span>
                </button>
              </div>
            </div>
          </div>
          <div className="form-actions-clean">
            <button
              type="submit"
              className="btn-primary-action"
              disabled={busy}
            >
              <span>{busy ? "Creating…" : "Create account"}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <Loading text="Loading support team…" />
      ) : staff.length ? (
        <div className="table-card">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Status</th>
                <th>Added</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((member) => (
                <Fragment key={member.id}>
                  <tr>
                    <td className="cell-order-num">{member.email}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          member.isActive
                            ? "status-badge-finalized"
                            : "status-badge-cancelled"
                        }`}
                      >
                        {member.isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>
                    <td className="cell-created">{date(member.createdAt)}</td>
                    <td style={{ textAlign: "right" }}>
                      <div
                        style={{
                          display: "inline-flex",
                          gap: "10px",
                          alignItems: "center",
                        }}
                      >
                        <button
                          type="button"
                          className="action-text-btn"
                          onClick={() => openReset(member)}
                        >
                          <KeyRound size={14} /> Reset password
                        </button>
                        <button
                          type="button"
                          className={
                            member.isActive
                              ? "action-text-btn-danger"
                              : "action-text-btn"
                          }
                          onClick={() => toggle(member)}
                        >
                          {member.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {resetFor === member.id && (
                    <tr>
                      <td colSpan={4}>
                        <div className="password-row team-reset-row">
                          <input
                            type="text"
                            minLength={8}
                            maxLength={128}
                            autoComplete="off"
                            placeholder="New temporary password"
                            value={resetValue}
                            onChange={(e) => setResetValue(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn-cancel"
                            onClick={() => setResetValue(generatePassword())}
                          >
                            <RefreshCw size={15} />
                            <span>Generate</span>
                          </button>
                          <button
                            type="button"
                            className="btn-primary-action"
                            disabled={busy}
                            onClick={() => saveReset(member)}
                          >
                            <span>Save password</span>
                          </button>
                          <button
                            type="button"
                            className="btn-cancel"
                            onClick={() => setResetFor(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : error ? null : (
        <div className="state">
          <p>
            No support staff yet. Add the first account to start answering
            tickets.
          </p>
        </div>
      )}
    </div>
  );
}
