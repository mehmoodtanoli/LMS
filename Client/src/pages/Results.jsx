import { useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { ordersApi, resultsApi } from "../api/resources";
import { apiError } from "../api/client";
import { trackAnalyticsEvent } from "../analytics";
import {
  Loading,
  ErrorMessage,
  Empty,
  patientName,
} from "../components/Common";
import { useAuth } from "../auth/AuthContext";
import {
  Save,
  CheckCircle2,
  Lock,
  Edit3,
  X,
  FileCheck,
  Search,
  Circle,
} from "lucide-react";
import { orderCode } from "../utils/orderCode";
import { computeFlag } from "../utils/flags";

// Standard laboratory panel default parameters if DB test parameters are empty
const DEFAULT_PARAMETERS = {
  CBC: [
    { name: "Hemoglobin (Hb)", unit: "g/dL", referenceRange: "13.0 - 17.0" },
    {
      name: "Red Blood Cell Count",
      unit: "x10⁶/µL",
      referenceRange: "4.5 - 5.5",
    },
    {
      name: "White Blood Cell Count",
      unit: "x10³/µL",
      referenceRange: "4.0 - 11.0",
    },
    { name: "Platelet Count", unit: "x10³/µL", referenceRange: "150 - 450" },
    { name: "Hematocrit (PCV)", unit: "%", referenceRange: "40 - 50" },
    { name: "MCV", unit: "fL", referenceRange: "80 - 100" },
    { name: "MCH", unit: "pg", referenceRange: "27 - 32" },
    { name: "MCHC", unit: "g/dL", referenceRange: "32 - 36" },
    { name: "Neutrophils", unit: "%", referenceRange: "40 - 75" },
    { name: "Lymphocytes", unit: "%", referenceRange: "20 - 45" },
    { name: "Monocytes", unit: "%", referenceRange: "2 - 10" },
    { name: "Eosinophils", unit: "%", referenceRange: "1 - 6" },
    { name: "Basophils", unit: "%", referenceRange: "0 - 1" },
    { name: "ESR (1st Hour)", unit: "mm/hr", referenceRange: "0 - 15" },
    { name: "RDW-CV", unit: "%", referenceRange: "11.5 - 14.5" },
  ],
  LFT: [
    { name: "Total Bilirubin", unit: "mg/dL", referenceRange: "0.2 - 1.2" },
    { name: "Direct Bilirubin", unit: "mg/dL", referenceRange: "0.0 - 0.3" },
    { name: "Indirect Bilirubin", unit: "mg/dL", referenceRange: "0.2 - 0.8" },
    { name: "SGPT / ALT", unit: "U/L", referenceRange: "10 - 40" },
    { name: "SGOT / AST", unit: "U/L", referenceRange: "10 - 35" },
    {
      name: "Alkaline Phosphatase (ALP)",
      unit: "U/L",
      referenceRange: "44 - 147",
    },
    { name: "Total Protein", unit: "g/dL", referenceRange: "6.0 - 8.3" },
    { name: "Serum Albumin", unit: "g/dL", referenceRange: "3.5 - 5.0" },
    { name: "Serum Globulin", unit: "g/dL", referenceRange: "2.3 - 3.4" },
  ],
  RFT: [
    { name: "Blood Urea", unit: "mg/dL", referenceRange: "15 - 45" },
    { name: "Serum Creatinine", unit: "mg/dL", referenceRange: "0.6 - 1.3" },
    {
      name: "Blood Urea Nitrogen (BUN)",
      unit: "mg/dL",
      referenceRange: "7 - 20",
    },
    { name: "Serum Uric Acid", unit: "mg/dL", referenceRange: "3.5 - 7.2" },
    { name: "Sodium (Na+)", unit: "mEq/L", referenceRange: "135 - 145" },
    { name: "Potassium (K+)", unit: "mEq/L", referenceRange: "3.5 - 5.1" },
    { name: "Chloride (Cl-)", unit: "mEq/L", referenceRange: "98 - 107" },
    {
      name: "Estimated GFR (eGFR)",
      unit: "mL/min/1.73m²",
      referenceRange: "> 90",
    },
  ],
  PT: [
    { name: "Patient Value", unit: "Seconds", referenceRange: "11.0 - 15.0" },
    { name: "Control Value", unit: "Seconds", referenceRange: "12.0 - 14.0" },
    { name: "I.N.R", unit: "Ratio", referenceRange: "0.8 - 1.2" },
    {
      name: "Prothrombin Activity / Index",
      unit: "%",
      referenceRange: "70 - 100",
    },
  ],
  APTT: [
    { name: "Patient Value", unit: "Seconds", referenceRange: "26.0 - 38.0" },
    { name: "Control Value", unit: "Seconds", referenceRange: "28.0 - 32.0" },
    { name: "Ratio", unit: "Ratio", referenceRange: "0.8 - 1.2" },
  ],
};

// Styles for this page only. Uses the existing design tokens from the global stylesheet.
const RESULT_ENTRY_STYLES = `
.rx-layout {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

/* Worklist (left) */
.rx-worklist {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 150px);
  overflow: hidden;
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.rx-worklist-head {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-bottom: 1px solid var(--border-light);
}
.rx-search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 10px;
  background: #ffffff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  color: var(--text-muted);
}
.rx-search:focus-within {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px rgba(29, 78, 216, 0.1);
}
.rx-search input {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 0.85rem;
  color: var(--text-primary);
}
.rx-tabs {
  display: flex;
  gap: 4px;
  padding: 3px;
  background: var(--bg-surface-hover);
  border-radius: var(--radius-md);
}
.rx-tab {
  flex: 1;
  height: 30px;
  border: none;
  background: transparent;
  border-radius: var(--radius-sm);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
}
.rx-tab.active {
  background: #ffffff;
  color: var(--text-primary);
  box-shadow: var(--shadow-sm);
}
.rx-tab-count {
  margin-left: 4px;
  font-weight: 500;
  color: var(--text-muted);
}
.rx-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  overflow-y: auto;
}
.rx-order {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 10px 12px;
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  border-left: 3px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background 0.15s ease;
}
.rx-order:hover {
  background: var(--bg-surface-hover);
}
.rx-order.active {
  background: var(--accent-primary-light);
  border-color: var(--accent-primary-border);
  border-left-color: var(--accent-primary);
}
.rx-order-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.rx-order-name {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rx-order-sub {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.75rem;
  color: var(--text-muted);
}
.rx-order .status-pill {
  padding: 2px 8px;
  font-size: 0.68rem;
  flex-shrink: 0;
}
.rx-list-empty {
  padding: 28px 12px;
  text-align: center;
  font-size: 0.85rem;
  color: var(--text-muted);
}

/* Entry panel (right) */
.rx-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.rx-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.rx-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px 24px;
  padding: 16px 20px;
}
.rx-head-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 28px;
}
.rx-tests {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rx-test {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 14px;
  background: #ffffff;
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease;
}
.rx-test:hover {
  background: var(--bg-surface-hover);
}
.rx-test.active {
  background: #0e2a47;
  border-color: #0e2a47;
  color: #ffffff;
}
.rx-test-code {
  font-size: 0.7rem;
  font-weight: 500;
  opacity: 0.7;
}
.rx-test-state {
  display: inline-flex;
  align-items: center;
}
.rx-test-state.done { color: var(--accent-success); }
.rx-test-state.draft { color: var(--accent-warning); }
.rx-test.active .rx-test-state { color: #ffffff; }

/* Table */
.rx-table-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
  border-bottom: 1px solid var(--border-color);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--text-secondary);
  text-transform: uppercase;
}
.rx-table-scroll {
  overflow-x: auto;
}
/* Fixed column widths need a floor, or the Parameter column collapses to
   nothing and its header overlaps "Observed value" on narrow screens. */
.rx-table {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
  table-layout: fixed;
}
.rx-table th {
  padding: 10px 14px;
  text-align: left;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #64748b;
  background: #f8fafc;
  border-bottom: 1px solid var(--border-color);
  white-space: nowrap;
}
.rx-table td {
  padding: 6px 14px;
  height: 48px;
  vertical-align: middle;
  font-size: 0.875rem;
  color: var(--text-secondary);
  border-bottom: 1px solid var(--border-light);
}
.rx-table tbody tr:last-child td {
  border-bottom: none;
}
.rx-table tbody tr:focus-within {
  background: var(--accent-primary-light);
}
.rx-col-num { width: 44px; }
.rx-col-value { width: 170px; }
.rx-col-unit { width: 130px; }
.rx-col-range { width: 130px; }
.rx-col-flag { width: 90px; }
.rx-num {
  font-size: 0.78rem;
  color: var(--text-muted);
}
.rx-param {
  font-weight: 500;
  color: var(--text-primary);
}
.rx-input {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  background: #ffffff;
  color: var(--text-primary);
  border: 1px solid #cbd5e1;
  border-radius: var(--radius-sm);
  font-size: 0.9rem;
  font-weight: 600;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.rx-input:focus {
  outline: none;
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px rgba(29, 78, 216, 0.12);
}
.rx-input.high {
  background: var(--accent-danger-bg);
  border-color: var(--accent-danger-border);
  color: #b91c1c;
}
.rx-input.low {
  background: var(--accent-warning-bg);
  border-color: var(--accent-warning-border);
  color: #b45309;
}
.rx-value-readonly {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--text-primary);
}
.rx-value-readonly.high { color: #b91c1c; }
.rx-value-readonly.low { color: #b45309; }
.rx-range {
  font-size: 0.82rem;
  color: var(--text-muted);
}

/* Action bar */
.rx-actions {
  position: sticky;
  bottom: 16px;
  z-index: 20;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 12px 20px;
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12);
}
.rx-progress-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  font-size: 0.85rem;
  color: var(--text-secondary);
  white-space: nowrap;
}
.rx-progress {
  width: 120px;
  height: 6px;
  background: var(--bg-surface-active);
  border-radius: var(--radius-full);
  overflow: hidden;
}
.rx-progress span {
  display: block;
  height: 100%;
  background: var(--accent-primary);
  transition: width 0.2s ease;
}
.rx-progress.complete span {
  background: var(--accent-success);
}
.rx-actions-side {
  display: flex;
  align-items: center;
  gap: 10px;
}
.rx-locked-note {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #166534;
}
.rx-btn-icon {
  gap: 8px;
}

/* The entry table needs room: below 1200px the worklist sits above it. */
@media (max-width: 1199px) {
  .rx-layout {
    grid-template-columns: 1fr;
  }
  .rx-worklist {
    position: static;
    max-height: 320px;
  }
}
@media (max-width: 640px) {
  /* On phones the bar sits under the table instead of covering it. */
  .rx-actions {
    position: static;
    flex-wrap: wrap;
    margin-top: 12px;
    padding: 12px;
  }
  .rx-actions-side {
    width: 100%;
  }
  .rx-actions-side > * {
    flex: 1;
    justify-content: center;
  }
}
/* Phones: Result Entry rows become cards, so values can be typed without
   scrolling sideways. Parameter name on top, input full width, then details. */
@media (max-width: 640px) {
  .rx-table-scroll {
    overflow-x: visible;
  }
  .rx-table {
    min-width: 0;
    table-layout: auto;
  }
  .rx-table thead {
    display: none;
  }
  .rx-table,
  .rx-table tbody {
    display: block;
  }
  .rx-table tr {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 12px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border-light);
  }
  .rx-table td {
    display: block;
    height: auto;
    padding: 0;
    border: 0;
  }
  .rx-table td.rx-num,
  .rx-table td:empty {
    display: none;
  }
  .rx-table td.rx-param {
    grid-column: 1 / -1;
    font-weight: 600;
    color: var(--text-primary);
  }
  .rx-table td:nth-child(3) {
    grid-column: 1 / -1;
  }
  .rx-table td:nth-child(3) input {
    width: 100%;
    height: 44px;
    font-size: 1rem;
  }
  .rx-table td:nth-child(n + 4)::before {
    content: attr(data-label);
    display: block;
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--text-muted);
    margin-bottom: 2px;
  }
}
`;

function getInitials(name) {
  if (!name) return "PT";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}

// Overall result state of an order, derived from its test items
function orderResultState(order) {
  const items = order?.orderedTestItems || [];
  if (items.length === 0) return "pending";
  const statuses = items.map((i) => i.result?.status);
  if (statuses.every((s) => s === "FINALIZED")) return "finalized";
  if (statuses.some(Boolean)) return "progress";
  return "pending";
}

const ORDER_STATE_LABEL = {
  pending: "Pending",
  progress: "In progress",
  finalized: "Finalized",
};

const ORDER_STATE_CLASS = {
  pending: "status-badge-pending",
  progress: "status-badge-inprogress",
  finalized: "status-badge-finalized",
};

export default function Results() {
  const { user } = useAuth();
  const canFinalize = user?.role === "SUPERADMIN" || user?.role === "LAB_ADMIN";

  const [searchParams] = useSearchParams();
  const requestedOrderId = searchParams.get("orderId");

  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [selectedItemIndex, setSelectedItemIndex] = useState(0);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("open");

  const [paramValues, setParamValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Confirmation & Amendment Modals (Fixes A6)
  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);
  const [amendModalOpen, setAmendModalOpen] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState("");
  const [amendValues, setAmendValues] = useState({});

  const inputRefs = useRef([]);

  // silent = true refreshes data in place without the full page loading state
  const loadData = (silent = false) => {
    if (silent !== true) setLoading(true);
    ordersApi
      .listAll()
      .then((o) => {
        const orderList = o.data.orders || [];
        setOrders(orderList);

        if (orderList.length === 0) return;

        const requested =
          silent !== true && requestedOrderId
            ? orderList.find((x) => x.id === requestedOrderId)
            : null;

        if (requested) {
          setSelectedOrderId(requested.id);
          if (orderResultState(requested) === "finalized") setFilter("all");
        } else {
          const firstOpen = orderList.find(
            (x) => orderResultState(x) !== "finalized",
          );
          const fallbackId = (firstOpen || orderList[0]).id;
          setSelectedOrderId((prev) => prev || fallbackId);
        }
      })
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [requestedOrderId]);

  // Worklist counts and filtered list
  const counts = useMemo(() => {
    let open = 0;
    let finalized = 0;
    orders.forEach((o) => {
      if (orderResultState(o) === "finalized") finalized += 1;
      else open += 1;
    });
    return { open, finalized, all: orders.length };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const state = orderResultState(o);
      if (filter === "open" && state === "finalized") return false;
      if (filter === "finalized" && state !== "finalized") return false;
      if (!q) return true;
      const haystack = [
        patientName(o.patient),
        orderCode(o),
        o.patient?.cnic || "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, filter, search]);

  // Selected Order Object
  const selectedOrder = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  }, [orders, selectedOrderId]);

  // Order items for selected order
  const orderItems = useMemo(() => {
    return selectedOrder?.orderedTestItems || [];
  }, [selectedOrder]);

  // Selected Item
  const activeItem = useMemo(() => {
    return orderItems[selectedItemIndex] || orderItems[0] || null;
  }, [orderItems, selectedItemIndex]);

  const isFinalized = activeItem?.result?.status === "FINALIZED";

  // Parameters for the active item
  const parameters = useMemo(() => {
    if (!activeItem) return [];
    const dbParams = activeItem.testDefinition?.parameters;
    if (Array.isArray(dbParams) && dbParams.length > 0) {
      return dbParams.map((p) => ({
        id: p.id,
        name: p.name,
        unit: p.unit || "",
        referenceRange: p.referenceRange || "",
      }));
    }

    const code = (activeItem.testDefinition?.code || "").toUpperCase();
    const name = (activeItem.testDefinition?.name || "").toUpperCase();
    if (
      code.includes("PT") ||
      code.includes("INR") ||
      name.includes("PROTHROMBIN")
    )
      return DEFAULT_PARAMETERS.PT;
    if (code.includes("APTT") || name.includes("THROMBOPLASTIN"))
      return DEFAULT_PARAMETERS.APTT;
    if (code.includes("CBC") || name.includes("BLOOD") || name.includes("HEMO"))
      return DEFAULT_PARAMETERS.CBC;
    if (code.includes("LFT") || name.includes("LIVER"))
      return DEFAULT_PARAMETERS.LFT;
    if (
      code.includes("RFT") ||
      name.includes("RENAL") ||
      name.includes("KIDNEY")
    )
      return DEFAULT_PARAMETERS.RFT;

    return DEFAULT_PARAMETERS.CBC;
  }, [activeItem]);

  // Load existing results into form values when activeItem changes
  useEffect(() => {
    if (!activeItem) return;
    const existingResult = activeItem.result;
    if (existingResult?.value && typeof existingResult.value === "object") {
      setParamValues(existingResult.value);
    } else {
      setParamValues({});
    }
    setError("");
  }, [activeItem]);

  // Jump straight into the first field when an editable test is opened
  useEffect(() => {
    if (!activeItem?.id || isFinalized) return;
    const t = setTimeout(() => {
      if (inputRefs.current[0]) inputRefs.current[0].focus();
    }, 0);
    return () => clearTimeout(t);
  }, [activeItem?.id, isFinalized]);

  const handleParamChange = (name, value) => {
    setParamValues((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Amendment: values are edited inside the modal, separate from the locked view
  const originalValues = useMemo(() => {
    const v = activeItem?.result?.value;
    return v && typeof v === "object" ? v : {};
  }, [activeItem]);

  const openAmendModal = () => {
    const initial = {};
    parameters.forEach((p) => {
      initial[p.name] = (originalValues[p.name] ?? "").toString();
    });
    setAmendValues(initial);
    setAmendmentReason("");
    setError("");
    setAmendModalOpen(true);
  };

  const closeAmendModal = () => {
    setAmendModalOpen(false);
    setAmendmentReason("");
    setAmendValues({});
  };

  const handleAmendValueChange = (name, value) => {
    setAmendValues((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const amendChangedCount = parameters.filter(
    (p) =>
      (amendValues[p.name] ?? "").toString().trim() !==
      (originalValues[p.name] ?? "").toString().trim(),
  ).length;

  const amendHasEmpty = parameters.some(
    (p) => (amendValues[p.name] ?? "").toString().trim() === "",
  );

  const handleKeyDown = (e, index) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      const nextInput = inputRefs.current[index + 1];
      if (nextInput) nextInput.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prevInput = inputRefs.current[index - 1];
      if (prevInput) prevInput.focus();
    }
  };

  const selectOrder = (id) => {
    setSelectedOrderId(id);
    setSelectedItemIndex(0);
    setSuccessMsg("");
  };

  // Count filled vs empty
  const filledCount = parameters.filter(
    (p) => paramValues[p.name] !== undefined && paramValues[p.name] !== "",
  ).length;
  const emptyCount = Math.max(0, parameters.length - filledCount);
  const progressPct = parameters.length
    ? Math.round((filledCount / parameters.length) * 100)
    : 0;

  // Save Results (Draft/Completed) handler
  const handleSaveResults = async (targetStatus = "COMPLETED") => {
    if (!activeItem) return;

    setError("");
    setSuccessMsg("");
    setSaving(true);

    try {
      const cleanedValues = {};
      parameters.forEach((p) => {
        cleanedValues[p.name] = (paramValues[p.name] || "").toString().trim();
      });

      const existingResult = activeItem.result;
      if (existingResult?.id) {
        await resultsApi.update(existingResult.id, {
          value: cleanedValues,
          status: targetStatus,
        });
      } else {
        await resultsApi.create({
          orderedTestItemId: activeItem.id,
          value: cleanedValues,
          status: targetStatus,
        });
      }

      await ordersApi.update(selectedOrder.id, {
        status: "IN_PROGRESS",
      });

      setSuccessMsg(
        targetStatus === "FINALIZED"
          ? "Result finalized successfully!"
          : "Results saved successfully!",
      );
      if (targetStatus === "FINALIZED") {
        trackAnalyticsEvent("report_finalized");
      }
      setConfirmFinalizeOpen(false);
      loadData(true);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  // Amend Result handler (Fixes A6)
  const handleAmendSubmit = async (e) => {
    e.preventDefault();
    if (!activeItem?.result?.id || !amendmentReason.trim()) return;

    if (amendChangedCount === 0) {
      setError("Change at least one value before submitting an amendment.");
      return;
    }

    if (amendHasEmpty) {
      setError("All parameter values are required for an amendment.");
      return;
    }

    setError("");
    setSuccessMsg("");
    setSaving(true);

    try {
      const cleanedValues = {};
      parameters.forEach((p) => {
        cleanedValues[p.name] = (amendValues[p.name] || "").toString().trim();
      });

      await resultsApi.amend(activeItem.result.id, {
        value: cleanedValues,
        amendmentReason: amendmentReason.trim(),
        status: "FINALIZED",
      });

      setSuccessMsg("Result amended and updated successfully!");
      closeAmendModal();
      loadData(true);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  // Patient info for header
  const patient = selectedOrder?.patient;
  const pName = patient ? patientName(patient) : "Patient";
  const initials = getInitials(pName);
  const orderNumStr = orderCode(selectedOrder);
  const orderDate = selectedOrder?.createdAt
    ? new Date(selectedOrder.createdAt).toLocaleDateString()
    : "";

  const panelName =
    activeItem?.testDefinition?.name?.toUpperCase() || "HEMATOLOGY PANEL";

  const resultStatusLabel =
    {
      FINALIZED: "Finalized",
      COMPLETED: "Completed",
      IN_PROGRESS: "In progress",
    }[activeItem?.result?.status] || "Pending";

  const itemState = (item) => {
    const s = item.result?.status;
    if (s === "FINALIZED") return "final";
    if (s === "COMPLETED" || s === "IN_PROGRESS") return "draft";
    return "pending";
  };

  return (
    <div className="results-page">
      <style>{RESULT_ENTRY_STYLES}</style>

      <header className="page-header-simple">
        <div>
          <h1 className="page-title">Result Entry</h1>
          <p className="page-subtitle">
            Pick an order from the worklist. Use Enter or the arrow keys to move
            between fields.
          </p>
        </div>
      </header>

      <ErrorMessage error={error} />
      {successMsg && (
        <div className="alert-success-clean">
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <Loading text="Loading test orders for result entry…" />
      ) : selectedOrder ? (
        <div className="rx-layout">
          {/* Worklist */}
          <aside className="rx-worklist">
            <div className="rx-worklist-head">
              <label className="rx-search">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search patient, order or CNIC"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div className="rx-tabs" role="tablist">
                {[
                  { key: "open", label: "Open", count: counts.open },
                  {
                    key: "finalized",
                    label: "Finalized",
                    count: counts.finalized,
                  },
                  { key: "all", label: "All", count: counts.all },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === t.key}
                    className={`rx-tab ${filter === t.key ? "active" : ""}`}
                    onClick={() => setFilter(t.key)}
                  >
                    {t.label}
                    <span className="rx-tab-count">{t.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rx-list">
              {visibleOrders.length === 0 ? (
                <div className="rx-list-empty">No orders in this view.</div>
              ) : (
                visibleOrders.map((o) => {
                  const state = orderResultState(o);
                  const items = o.orderedTestItems || [];
                  const doneCount = items.filter(
                    (i) => i.result?.status === "FINALIZED",
                  ).length;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      className={`rx-order ${o.id === selectedOrder.id ? "active" : ""}`}
                      onClick={() => selectOrder(o.id)}
                    >
                      <div className="rx-order-top">
                        <span className="rx-order-name">
                          {patientName(o.patient)}
                        </span>
                        <span
                          className={`status-pill ${ORDER_STATE_CLASS[state]}`}
                        >
                          {ORDER_STATE_LABEL[state]}
                        </span>
                      </div>
                      <div className="rx-order-sub">
                        <span>{orderCode(o)}</span>
                        <span>
                          {doneCount}/{items.length || 1} tests done
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Entry panel */}
          <section className="rx-panel">
            {/* Patient and order header */}
            <div className="rx-card rx-head">
              <div className="patient-avatar-box">
                <span className="patient-avatar-circle-lg">{initials}</span>
                <div className="patient-info">
                  <span className="banner-name">{pName}</span>
                  <span className="banner-sub">
                    {patient?.cnic
                      ? `CNIC: ${patient.cnic}`
                      : "No CNIC on file"}
                  </span>
                </div>
              </div>

              <div className="rx-head-meta">
                <div className="meta-item">
                  <span className="meta-lbl">Order</span>
                  <span className="meta-val">{orderNumStr}</span>
                </div>
                {orderDate && (
                  <div className="meta-item">
                    <span className="meta-lbl">Date</span>
                    <span className="meta-val">{orderDate}</span>
                  </div>
                )}
                <div className="meta-item">
                  <span className="meta-lbl">Result status</span>
                  <span
                    className={`status-pill ${
                      isFinalized
                        ? "status-badge-finalized"
                        : activeItem?.result?.status
                          ? "status-badge-inprogress"
                          : "status-badge-pending"
                    }`}
                  >
                    {resultStatusLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Test tabs, only when the order has more than one test */}
            {orderItems.length > 1 && (
              <div className="rx-tests">
                {orderItems.map((item, idx) => {
                  const state = itemState(item);
                  const testName =
                    item.testDefinition?.name || `Test ${idx + 1}`;
                  const testCode = item.testDefinition?.code;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`rx-test ${activeItem?.id === item.id ? "active" : ""}`}
                      onClick={() => setSelectedItemIndex(idx)}
                    >
                      <span
                        className={`rx-test-state ${state === "final" ? "done" : state === "draft" ? "draft" : ""}`}
                      >
                        {state === "final" ? (
                          <Lock size={13} />
                        ) : state === "draft" ? (
                          <CheckCircle2 size={13} />
                        ) : (
                          <Circle size={13} />
                        )}
                      </span>
                      <span>{testName}</span>
                      {testCode && (
                        <span className="rx-test-code">{testCode}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Result entry form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isFinalized) handleSaveResults("COMPLETED");
              }}
              className="rx-panel"
            >
              <div className="rx-card" style={{ overflow: "hidden" }}>
                <div className="rx-table-title">
                  <span>{panelName}</span>
                  <span>
                    {parameters.length} parameter
                    {parameters.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="rx-table-scroll">
                  <table className="rx-table">
                    <thead>
                      <tr>
                        <th className="rx-col-num">#</th>
                        <th>Parameter</th>
                        <th className="rx-col-value">Observed value</th>
                        <th className="rx-col-unit">Unit</th>
                        <th className="rx-col-range">Reference range</th>
                        <th className="rx-col-flag">Flag</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parameters.map((param, index) => {
                        const val = paramValues[param.name] ?? "";
                        const flag = computeFlag(val, param.referenceRange);
                        const flagClass =
                          flag === "High"
                            ? "high"
                            : flag === "Low"
                              ? "low"
                              : "";

                        return (
                          <tr key={param.id || param.name || index}>
                            <td className="rx-num">{index + 1}</td>
                            <td className="rx-param">{param.name}</td>
                            <td>
                              {isFinalized ? (
                                <span
                                  className={`rx-value-readonly ${flagClass}`}
                                >
                                  {val !== "" ? val : "-"}
                                </span>
                              ) : (
                                <input
                                  ref={(el) => (inputRefs.current[index] = el)}
                                  type="text"
                                  className={`rx-input ${flagClass}`}
                                  placeholder="-"
                                  value={val}
                                  onChange={(e) =>
                                    handleParamChange(
                                      param.name,
                                      e.target.value,
                                    )
                                  }
                                  onKeyDown={(e) => handleKeyDown(e, index)}
                                />
                              )}
                            </td>
                            <td>{param.unit || "-"}</td>
                            <td className="rx-range">
                              {param.referenceRange || "-"}
                            </td>
                            <td>
                              {flag === "High" && (
                                <span className="flag-badge flag-high">
                                  High
                                </span>
                              )}
                              {flag === "Low" && (
                                <span className="flag-badge flag-low">Low</span>
                              )}
                              {flag === "Normal" && (
                                <span className="flag-badge flag-normal">
                                  Normal
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Action bar */}
              <div className="rx-actions">
                {isFinalized ? (
                  <>
                    <span className="rx-locked-note">
                      <Lock size={16} />
                      Finalized and locked. Values are read-only.
                    </span>
                    <div className="rx-actions-side">
                      {canFinalize && (
                        <button
                          type="button"
                          className="btn-cancel rx-btn-icon"
                          onClick={openAmendModal}
                        >
                          <Edit3 size={15} />
                          <span>Amend Result</span>
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rx-progress-wrap">
                      <span>
                        <strong>{filledCount}</strong> / {parameters.length}{" "}
                        entered
                      </span>
                      <div
                        className={`rx-progress ${emptyCount === 0 ? "complete" : ""}`}
                      >
                        <span style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>

                    <div className="rx-actions-side">
                      <button
                        type="submit"
                        className="btn-cancel rx-btn-icon"
                        disabled={saving}
                      >
                        <Save size={15} />
                        <span>{saving ? "Saving…" : "Save Draft"}</span>
                      </button>

                      {/* Finalize is hidden for LAB_TECH and needs every value filled (Fixes A6) */}
                      {canFinalize && (
                        <button
                          type="button"
                          className="btn-primary-action"
                          disabled={saving || emptyCount > 0}
                          onClick={() => setConfirmFinalizeOpen(true)}
                          title={
                            emptyCount > 0
                              ? "Enter all observation values before finalizing"
                              : "Finalize and verify this test result"
                          }
                        >
                          <FileCheck size={16} />
                          <span>Finalize Results</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </form>
          </section>

          {/* Confirm Finalize Modal */}
          {confirmFinalizeOpen && (
            <div
              className="modal-backdrop"
              onClick={() => setConfirmFinalizeOpen(false)}
              role="dialog"
              aria-modal="true"
            >
              <div
                className="modal-card-clean"
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: "460px" }}
              >
                <div className="modal-header-clean">
                  <h2>Confirm Finalization</h2>
                  <button
                    type="button"
                    className="modal-close-btn"
                    onClick={() => setConfirmFinalizeOpen(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div style={{ padding: "12px 0 20px" }}>
                  <p
                    style={{
                      margin: "0 0 10px",
                      color: "#334155",
                      fontSize: "0.92rem",
                      lineHeight: 1.5,
                    }}
                  >
                    Are you sure you want to finalize results for{" "}
                    <strong>{panelName}</strong>?
                  </p>
                  <p
                    style={{
                      margin: 0,
                      color: "#64748b",
                      fontSize: "0.85rem",
                      lineHeight: 1.5,
                    }}
                  >
                    Once finalized, these verified values will be locked and
                    available for clinical diagnostic reports. Any subsequent
                    correction will require an official audit amendment.
                  </p>
                </div>
                <div className="modal-actions-clean">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => setConfirmFinalizeOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-primary-action"
                    disabled={saving}
                    onClick={() => handleSaveResults("FINALIZED")}
                  >
                    {saving ? "Finalizing…" : "Confirm & Finalize"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Amend Result Modal (Fixes A6) */}
          {amendModalOpen && (
            <div
              className="modal-backdrop"
              onClick={closeAmendModal}
              role="dialog"
              aria-modal="true"
            >
              <div
                className="modal-card-clean"
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: "680px", width: "100%" }}
              >
                <div className="modal-header-clean">
                  <h2>Amend Finalized Result</h2>
                  <button
                    type="button"
                    className="modal-close-btn"
                    onClick={closeAmendModal}
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleAmendSubmit} className="modal-form-clean">
                  <p
                    style={{
                      color: "#475569",
                      fontSize: "0.88rem",
                      margin: "0 0 14px",
                      lineHeight: 1.5,
                    }}
                  >
                    Correct the values for <strong>{panelName}</strong>, then
                    provide an audit reason for amending this finalized medical
                    record.
                  </p>

                  <div
                    style={{
                      maxHeight: "320px",
                      overflowY: "auto",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      marginBottom: "16px",
                    }}
                  >
                    <table className="rx-table">
                      <thead>
                        <tr>
                          <th>Parameter</th>
                          <th style={{ width: "150px" }}>Value</th>
                          <th style={{ width: "90px" }}>Unit</th>
                          <th style={{ width: "110px" }}>Range</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parameters.map((param, index) => {
                          const val = amendValues[param.name] ?? "";
                          const flag = computeFlag(val, param.referenceRange);
                          const flagClass =
                            flag === "High"
                              ? "high"
                              : flag === "Low"
                                ? "low"
                                : "";
                          const changed =
                            val.toString().trim() !==
                            (originalValues[param.name] ?? "")
                              .toString()
                              .trim();

                          return (
                            <tr key={param.id || param.name || index}>
                              <td className="rx-param">
                                {param.name}
                                {changed && (
                                  <span
                                    style={{
                                      marginLeft: "8px",
                                      fontSize: "0.7rem",
                                      fontWeight: 600,
                                      color: "#1d4ed8",
                                    }}
                                  >
                                    changed
                                  </span>
                                )}
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className={`rx-input ${flagClass}`}
                                  placeholder="-"
                                  value={val}
                                  onChange={(e) =>
                                    handleAmendValueChange(
                                      param.name,
                                      e.target.value,
                                    )
                                  }
                                />
                              </td>
                              <td>{param.unit || "-"}</td>
                              <td className="rx-range">
                                {param.referenceRange || "-"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="form-group-clean">
                    <label>
                      Amendment Reason <span className="required-star">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Corrected typo in Platelet Count per pathologist review"
                      value={amendmentReason}
                      onChange={(e) => setAmendmentReason(e.target.value)}
                    />
                  </div>

                  <div className="modal-actions-clean">
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={closeAmendModal}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn-primary-action"
                      disabled={
                        saving ||
                        !amendmentReason.trim() ||
                        amendChangedCount === 0 ||
                        amendHasEmpty
                      }
                      title={
                        amendChangedCount === 0
                          ? "Change at least one value to amend"
                          : undefined
                      }
                    >
                      {saving ? "Saving Amendment…" : "Submit Amendment"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      ) : (
        <Empty>No orders available for result entry.</Empty>
      )}
    </div>
  );
}
