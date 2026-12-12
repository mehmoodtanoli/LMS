import { useState } from "react";
import { authApi } from "../api/resources";
import { apiError } from "../api/client";
import { ErrorMessage } from "../components/Common";
import { Save } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

const blank = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function ChangePassword() {
  const { updateUser } = useAuth();
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const update = (name) => (e) => {
    setForm((current) => ({ ...current, [name]: e.target.value }));
    setError("");
    setDone(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setDone(false);

    if (form.newPassword.length < 8) {
      setError("The new password must be at least 8 characters.");
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    if (form.newPassword === form.currentPassword) {
      setError("The new password must be different from the current one.");
      return;
    }

    setBusy(true);
    try {
      const response = await authApi.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      if (response.data.user) updateUser(response.data.user);
      setForm(blank);
      setDone(true);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="patient-form-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Change password</h1>
          <p className="page-subtitle">
            Other devices signed in to your account will be signed out.
          </p>
        </div>
      </header>

      <ErrorMessage error={error} />
      {done ? (
        <div className="alert-success-clean">
          Your password has been updated.
        </div>
      ) : null}

      <div className="patient-form-card" style={{ maxWidth: "520px" }}>
        <form onSubmit={submit} className="patient-styled-form">
          <div className="form-group-clean">
            <label>
              Current password <span className="required-star">*</span>
            </label>
            <input
              required
              type="password"
              autoComplete="current-password"
              value={form.currentPassword}
              onChange={update("currentPassword")}
            />
          </div>

          <div className="form-group-clean">
            <label>
              New password <span className="required-star">*</span>
            </label>
            <input
              required
              type="password"
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={form.newPassword}
              onChange={update("newPassword")}
            />
            <span className="field-hint">At least 8 characters.</span>
          </div>

          <div className="form-group-clean">
            <label>
              Confirm new password <span className="required-star">*</span>
            </label>
            <input
              required
              type="password"
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={update("confirmPassword")}
            />
          </div>

          <div className="form-actions-clean">
            <button
              type="submit"
              className="btn-primary-action"
              disabled={busy}
            >
              <Save size={16} />
              <span>{busy ? "Saving…" : "Update password"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
