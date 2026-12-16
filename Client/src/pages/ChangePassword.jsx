import { useState } from "react";
import { authApi } from "../api/resources";
import { apiError } from "../api/client";
import { ErrorMessage } from "../components/Common";
import { LogOut, Save } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

const blank = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function ChangePassword() {
  const { user, updateUser } = useAuth();
  const [devicesBusy, setDevicesBusy] = useState(false);
  const [devicesMessage, setDevicesMessage] = useState("");
  const [devicesError, setDevicesError] = useState("");

  const logoutOtherDevices = async () => {
    setDevicesBusy(true);
    setDevicesMessage("");
    setDevicesError("");
    try {
      const response = await authApi.logoutOtherDevices();
      const count = response.data?.count ?? 0;
      setDevicesMessage(
        count === 0
          ? "No other devices were signed in."
          : `Logged out ${count} other device${count === 1 ? "" : "s"}.`
      );
    } catch (err) {
      setDevicesError(apiError(err));
    } finally {
      setDevicesBusy(false);
    }
  };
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
          <h1 className="page-title">Password and devices</h1>
          <p className="page-subtitle">
            Changing your password signs out your other devices.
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

      {/* SUPERADMIN logins are not tracked as sessions, so there is nothing to end. */}
      {user?.role !== "SUPERADMIN" ? (
        <div className="patient-form-card" style={{ maxWidth: "520px", marginTop: "20px" }}>
          <h2 className="form-section-title" style={{ borderTop: "none", paddingTop: 0, margin: 0 }}>Signed-in devices</h2>
          <p className="field-hint">
            Your account can be signed in on up to 3 devices at once. Log out the others
            if you signed in somewhere you no longer use, or if you hit the limit.
          </p>
          <ErrorMessage error={devicesError} />
          {devicesMessage ? <div className="alert-success-clean">{devicesMessage}</div> : null}
          <div className="form-actions-clean">
            <button
              type="button"
              className="btn-cancel"
              disabled={devicesBusy}
              onClick={logoutOtherDevices}
            >
              <LogOut size={16} />
              <span>{devicesBusy ? "Logging out…" : "Log out other devices"}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
