import { useEffect, useState } from "react";
import { Building2, Image, Mail, MapPin, Phone, Printer, Save, Settings } from "lucide-react";
import { laboratorySettingsApi } from "../api/resources";
import { apiError } from "../api/client";
import { ErrorMessage, Loading } from "../components/Common";
import DataManagement from "./DataManagement";

const initialForm = {
  name: "",
  address: "",
  phone: "",
  email: "",
  logoUrl: "",
  tagline: "",
  printMarginTop: "40",
  printMarginBottom: "28",
};

function formFromLaboratory(laboratory) {
  return {
    name: laboratory.name || "",
    address: laboratory.address || "",
    phone: laboratory.phone || "",
    email: laboratory.email || "",
    logoUrl: laboratory.logoUrl || "",
    tagline: laboratory.tagline || "",
    printMarginTop: String(laboratory.printMarginTop ?? 40),
    printMarginBottom: String(laboratory.printMarginBottom ?? 28),
  };
}

function validMargin(value, max) {
  const number = Number(value);
  return value !== "" && Number.isInteger(number) && number >= 0 && number <= max;
}

function LaboratoryProfileSettings() {

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    laboratorySettingsApi
      .get()
      .then((response) => {
        setForm(formFromLaboratory(response.data.laboratory));
      })
      .catch((err) => setError(apiError(err)))
      .finally(() => setLoading(false));
  }, []);

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setError("");
    setSuccess("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!form.name.trim()) {
      setError("Laboratory name is required.");
      return;
    }

    if (!validMargin(form.printMarginTop, 80) || !validMargin(form.printMarginBottom, 60)) {
      setError("Print margins must be whole numbers: top 0 to 80 mm, bottom 0 to 60 mm.");
      return;
    }

    setSaving(true);
    try {
      const response = await laboratorySettingsApi.update({
        ...form,
        printMarginTop: Number(form.printMarginTop),
        printMarginBottom: Number(form.printMarginBottom),
      });
      setForm(formFromLaboratory(response.data.laboratory));
      setSuccess("Laboratory settings saved successfully.");
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading text="Loading laboratory settings…" />;

  return (
    <div className="settings-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Laboratory Settings</h1>
          <p className="page-subtitle">Keep your laboratory profile and report details up to date.</p>
        </div>
        <Settings size={28} color="#1d4ed8" aria-hidden="true" />
      </header>

      <ErrorMessage error={error} />
      {success && <div className="alert success">{success}</div>}

      <form className="settings-card" onSubmit={submit}>
        <div className="settings-section-heading">
          <Building2 size={18} />
          <div>
            <h2>Laboratory profile</h2>
            <p>This information appears on newly generated reports.</p>
          </div>
        </div>

        <div className="settings-form-grid">
          <label className="form-group-clean">
            <span>Laboratory Name <span className="required-star">*</span></span>
            <input value={form.name} onChange={updateField("name")} required />
          </label>
          <label className="form-group-clean">
            <span>Tagline</span>
            <input value={form.tagline} onChange={updateField("tagline")} maxLength={160} />
          </label>
          <label className="form-group-clean settings-field-wide">
            <span><MapPin size={14} /> Address</span>
            <textarea value={form.address} onChange={updateField("address")} rows={3} maxLength={500} />
          </label>
          <label className="form-group-clean">
            <span><Phone size={14} /> Phone Number</span>
            <input type="tel" value={form.phone} onChange={updateField("phone")} />
          </label>
          <label className="form-group-clean">
            <span><Mail size={14} /> Email Address</span>
            <input type="email" value={form.email} onChange={updateField("email")} />
          </label>
        </div>

        <div className="settings-section-heading settings-section-heading-spaced">
          <Image size={18} />
          <div>
            <h2>Laboratory logo</h2>
            <p>Use a secure, persistent image URL. Direct file uploads are not enabled because no persistent file storage is configured.</p>
          </div>
        </div>
        <label className="form-group-clean">
          <span>Logo URL</span>
          <input type="url" value={form.logoUrl} onChange={updateField("logoUrl")} placeholder="https://example.com/laboratory-logo.png" />
        </label>

        <div className="settings-section-heading settings-section-heading-spaced">
          <Printer size={18} />
          <div>
            <h2>Report printing</h2>
            <p>Blank space left for your pre-printed letterhead. If the report prints too high, increase the top margin. If it prints too low, decrease it. In the browser print dialog, keep Margins on Default and Scale on 100%.</p>
          </div>
        </div>
        <div className="settings-form-grid">
          <label className="form-group-clean">
            <span>Top margin (mm)</span>
            <input type="number" min={0} max={80} step={1} value={form.printMarginTop} onChange={updateField("printMarginTop")} />
          </label>
          <label className="form-group-clean">
            <span>Bottom margin (mm)</span>
            <input type="number" min={0} max={60} step={1} value={form.printMarginBottom} onChange={updateField("printMarginBottom")} />
          </label>
        </div>

        <div className="settings-actions">
          <button type="submit" className="btn-primary-action" disabled={saving}>
            <Save size={16} />
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
export default function LaboratorySettings() {
  const [tab, setTab] = useState("profile");

  return (
    <div>
      <div className="settings-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "profile"}
          className={`settings-tab ${tab === "profile" ? "active" : ""}`}
          onClick={() => setTab("profile")}
        >
          Laboratory Profile
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "data"}
          className={`settings-tab ${tab === "data" ? "active" : ""}`}
          onClick={() => setTab("data")}
        >
          Data Management
        </button>
      </div>

      {tab === "profile" ? (
        <LaboratoryProfileSettings />
      ) : (
        <DataManagement />
      )}
    </div>
  );
}
