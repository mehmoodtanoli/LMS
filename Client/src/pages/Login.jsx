import { useState } from "react";
import { NatijaLogo } from "../components/NatijaLogo";

import { Navigate, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

import { apiError } from "../api/client";

import { ErrorMessage } from "../components/Common";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [limitReached, setLimitReached] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const signIn = async (logoutOtherDevices = false) => {
    setError("");
    setLimitReached(false);
    setBusy(true);

    try {
      await login(logoutOtherDevices ? { ...form, logoutOtherDevices: true } : form);
      navigate("/");
    } catch (err) {
      setError(apiError(err));
      setLimitReached(err.response?.data?.meta?.details?.code === "SESSION_LIMIT_REACHED");
    } finally {
      setBusy(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    signIn();
  };

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand-header">
          <NatijaLogo size={52} animated />
        </div>

        <h1>Sign in</h1>
        <p>Use your laboratory credentials to access the workspace.</p>

        <ErrorMessage error={error} />
        {limitReached ? (
          <button
            type="button"
            className="login-secondary"
            disabled={busy}
            onClick={() => signIn(true)}
          >
            Log out other devices and sign in
          </button>
        ) : null}

        <label>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(e) =>
              setForm({
                ...form,
                email: e.target.value,
              })
            }
          />
        </label>

        <label>
          Password
          <input
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            value={form.password}
            onChange={(e) =>
              setForm({
                ...form,
                password: e.target.value,
              })
            }
          />
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(e) => setShowPassword(e.target.checked)}
          />
          Show password
        </label>

        <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
