import { useState } from "react";
import { Link } from "react-router-dom";
import { laboratoriesApi } from "../api/resources";
import { apiError } from "../api/client";
import { ErrorMessage } from "../components/Common";
import { generatePassword } from "../utils/password";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  RefreshCw,
  Save,
} from "lucide-react";

const blank = {
  name: "",
  phone: "",
  email: "",
  address: "",
  tagline: "",
  adminEmail: "",
  adminPassword: "",
};

export default function RegisterLaboratory() {
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);

  const field = (name) => ({
    value: form[name],
    onChange: (e) => {
      setForm((current) => ({ ...current, [name]: e.target.value }));
      setError("");
    },
  });

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.adminPassword.length < 8) {
      setError("The temporary password must be at least 8 characters.");
      return;
    }

    const laboratory = { name: form.name.trim() };
    for (const key of ["phone", "email", "address", "tagline"]) {
      const value = form[key].trim();
      if (value) laboratory[key] = value;
    }

    setBusy(true);
    try {
      const response = await laboratoriesApi.onboard({
        laboratory,
        admin: { email: form.adminEmail.trim(), password: form.adminPassword },
      });
      setCreated(response.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setForm(blank);
    setCreated(null);
    setError("");
  };

  if (created) {
    return (
      <div className="patient-form-page">
        <header className="page-header-simple">
          <div>
            <h1 className="page-title">Laboratory registered</h1>
            <p className="page-subtitle">
              The laboratory and its first administrator account are ready.
            </p>
          </div>
        </header>

        <div
          className="support-ticket-success-card"
          style={{
            maxWidth: "680px",
            alignItems: "flex-start",
            textAlign: "left",
          }}
        >
          <CheckCircle2 size={36} color="#16a34a" />
          <div>
            <strong>{created.laboratory.name}</strong>
            <p style={{ margin: "6px 0 0" }}>
              Administrator login: <strong>{created.admin.email}</strong>
            </p>
          </div>
          <p style={{ margin: 0, fontSize: "0.88rem" }}>
            Give the administrator the email and the temporary password you set.
            Ask them to sign in and change it from the key icon next to their
            name in the sidebar.
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-primary-action"
              onClick={reset}
            >
              <Building2 size={16} />
              <span>Register another</span>
            </button>
            <Link className="btn-cancel" to="/admin/laboratories">
              Back to Laboratories
            </Link>
          </div>
        </div>
      </div>
    );
  }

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
          <h1 className="page-title">Register laboratory</h1>
          <p className="page-subtitle">
            Creates the laboratory and its first Lab Administrator account.
          </p>
        </div>
      </header>

      <ErrorMessage error={error} />

      <div className="patient-form-card" style={{ maxWidth: "680px" }}>
        <form onSubmit={submit} className="patient-styled-form">
          <div className="form-group-clean">
            <label>
              Laboratory name <span className="required-star">*</span>
            </label>
            <input
              required
              maxLength={255}
              placeholder="e.g. Apex Pathology Lab"
              {...field("name")}
            />
          </div>

          <div className="form-row-2col">
            <div className="form-group-clean">
              <label>Phone</label>
              <input
                maxLength={255}
                placeholder="e.g. 0300 1234567"
                {...field("phone")}
              />
            </div>
            <div className="form-group-clean">
              <label>Laboratory email</label>
              <input
                type="email"
                maxLength={255}
                placeholder="e.g. info@apexlab.com"
                {...field("email")}
              />
            </div>
          </div>

          <div className="form-group-clean">
            <label>Address</label>
            <input
              maxLength={500}
              placeholder="Street, city"
              {...field("address")}
            />
          </div>

          <div className="form-group-clean">
            <label>Tagline (printed on reports)</label>
            <input maxLength={160} {...field("tagline")} />
          </div>

          <h2 className="form-section-title">First administrator</h2>

          <div className="form-group-clean">
            <label>
              Administrator email <span className="required-star">*</span>
            </label>
            <input
              required
              type="email"
              placeholder="e.g. owner@apexlab.com"
              {...field("adminEmail")}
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
                {...field("adminPassword")}
              />
              <button
                type="button"
                className="btn-cancel"
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    adminPassword: generatePassword(),
                  }))
                }
              >
                <RefreshCw size={15} />
                <span>Generate</span>
              </button>
            </div>
            <span className="field-hint">
              At least 8 characters. Share it with the administrator directly.
            </span>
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
              <span>{busy ? "Registering…" : "Register laboratory"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
