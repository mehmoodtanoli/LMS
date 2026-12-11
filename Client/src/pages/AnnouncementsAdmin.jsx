import { useEffect, useState } from "react";
import { Edit, Plus, Trash2 } from "lucide-react";
import { adminAnnouncementsApi, laboratoriesApi } from "../api/resources";
import { apiError } from "../api/client";
import { Empty, ErrorMessage, Loading, date } from "../components/Common";

const emptyForm = {
  title: "",
  message: "",
  type: "INFO",
  target: "ALL",
  laboratoryId: "",
  startsAt: "",
  expiresAt: "",
  isActive: true,
};

function localDateTime(value) {
  if (!value) return "";
  const dateValue = new Date(value);
  const offset = dateValue.getTimezoneOffset() * 60000;
  return new Date(dateValue.getTime() - offset).toISOString().slice(0, 16);
}

function toPayload(form) {
  return {
    ...form,
    laboratoryId: form.target === "LABORATORY" ? form.laboratoryId : null,
    startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
    expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
  };
}

export default function AnnouncementsAdmin() {
  const [items, setItems] = useState([]);
  const [laboratories, setLaboratories] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [announcementResponse, laboratoryResponse] = await Promise.all([
        adminAnnouncementsApi.listAll(),
        laboratoriesApi.listAll(),
      ]);
      setItems(announcementResponse.data.announcements || []);
      setLaboratories(laboratoryResponse.data.laboratories || []);
      setError("");
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const beginEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      message: item.message,
      type: item.type,
      target: item.target,
      laboratoryId: item.laboratoryId || "",
      startsAt: localDateTime(item.startsAt),
      expiresAt: localDateTime(item.expiresAt),
      isActive: item.isActive,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingId("");
    setForm(emptyForm);
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = toPayload(form);
      if (editingId) {
        await adminAnnouncementsApi.update(editingId, payload);
      } else {
        await adminAnnouncementsApi.create(payload);
      }
      cancelEdit();
      await load();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item) => {
    try {
      await adminAnnouncementsApi.update(item.id, { isActive: !item.isActive });
      await load();
    } catch (err) {
      setError(apiError(err));
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await adminAnnouncementsApi.remove(item.id);
      await load();
    } catch (err) {
      setError(apiError(err));
    }
  };

  const setField = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }));

  return (
    <div className="announcements-admin-page">
      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Announcements</h1>
          <p className="page-subtitle">Create notices for all laboratories or one laboratory.</p>
        </div>
      </header>
      <ErrorMessage error={error} />

      <section className="dashboard-panel announcement-editor">
        <div className="panel-top-bar">
          <div>
            <h2 className="panel-heading">{editingId ? "Edit notice" : "Create notice"}</h2>
            <p className="page-subtitle">Notice content is displayed as plain text in the lab app.</p>
          </div>
          {editingId && <button className="btn-cancel" type="button" onClick={cancelEdit}>Cancel edit</button>}
        </div>
        <form className="patient-styled-form" onSubmit={submit}>
          <div className="form-row-2col">
            <div className="form-group-clean">
              <label htmlFor="announcement-title">Title</label>
              <input id="announcement-title" required minLength={3} maxLength={150} value={form.title} onChange={(e) => setField("title", e.target.value)} />
            </div>
            <div className="form-group-clean">
              <label htmlFor="announcement-type">Type</label>
              <select id="announcement-type" value={form.type} onChange={(e) => setField("type", e.target.value)}>
                <option value="INFO">Information</option>
                <option value="WARNING">Warning</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="PAYMENT">Payment</option>
              </select>
            </div>
          </div>
          <div className="form-group-clean">
            <label htmlFor="announcement-message">Message</label>
            <textarea id="announcement-message" required maxLength={2000} rows={4} value={form.message} onChange={(e) => setField("message", e.target.value)} />
          </div>
          <div className="form-row-2col">
            <div className="form-group-clean">
              <label htmlFor="announcement-target">Target</label>
              <select id="announcement-target" value={form.target} onChange={(e) => setField("target", e.target.value)}>
                <option value="ALL">All laboratories</option>
                <option value="LABORATORY">One laboratory</option>
              </select>
            </div>
            {form.target === "LABORATORY" && (
              <div className="form-group-clean">
                <label htmlFor="announcement-lab">Laboratory</label>
                <select id="announcement-lab" required value={form.laboratoryId} onChange={(e) => setField("laboratoryId", e.target.value)}>
                  <option value="">Select a laboratory</option>
                  {laboratories.map((lab) => <option key={lab.id} value={lab.id}>{lab.name}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="form-row-2col">
            <div className="form-group-clean">
              <label htmlFor="announcement-start">Starts at (optional)</label>
              <input id="announcement-start" type="datetime-local" value={form.startsAt} onChange={(e) => setField("startsAt", e.target.value)} />
            </div>
            <div className="form-group-clean">
              <label htmlFor="announcement-expiry">Expires at (optional)</label>
              <input id="announcement-expiry" type="datetime-local" value={form.expiresAt} onChange={(e) => setField("expiresAt", e.target.value)} />
            </div>
          </div>
          <label className="announcement-active-toggle">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setField("isActive", e.target.checked)} />
            Active
          </label>
          <div className="form-actions-clean">
            <button type="submit" className="btn-primary-action" disabled={saving}>
              <Plus size={16} />
              {saving ? "Saving…" : editingId ? "Save changes" : "Create notice"}
            </button>
          </div>
        </form>
      </section>

      <section className="dashboard-panel">
        <div className="panel-top-bar">
          <div>
            <h2 className="panel-heading">All notices</h2>
            <p className="page-subtitle">Newest first · {items.length} total</p>
          </div>
        </div>
        {loading ? <Loading text="Loading announcements…" /> : items.length ? (
          <div className="announcement-list">
            {items.map((item) => (
              <article className={`announcement-card announcement-${item.type.toLowerCase()}`} key={item.id}>
                <div className="announcement-card-heading">
                  <span className="announcement-type">{item.type}</span>
                  <span className={item.isActive ? "status-pill status-badge-finalized" : "status-pill status-badge-cancelled"}>
                    {item.isActive ? "ACTIVE" : "INACTIVE"}
                  </span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.message}</p>
                <small>
                  {item.target === "ALL" ? "All laboratories" : item.laboratory?.name || "Selected laboratory"}
                  {" · "}Posted {date(item.createdAt)}
                  {item.expiresAt && ` · Expires ${date(item.expiresAt)}`}
                </small>
                <div className="announcement-actions">
                  <button type="button" className="action-text-btn" onClick={() => beginEdit(item)}><Edit size={14} /> Edit</button>
                  <button type="button" className="action-text-btn" onClick={() => toggle(item)}>{item.isActive ? "Deactivate" : "Activate"}</button>
                  <button type="button" className="action-text-btn-danger" onClick={() => remove(item)}><Trash2 size={14} /> Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : <Empty>No announcements created yet.</Empty>}
      </section>
    </div>
  );
}
