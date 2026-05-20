import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import toast from "react-hot-toast";
import "../../styles/AssetReports.css";

const API_BASE_URL = "http://localhost:3001/api";

// ─── Each tab = one official university form ──────────────────────────────────
const REPORT_TABS = [
  {
    id: "fixed-assets",
    label: "GFR-22",
    sublabel: "Fixed Asset Register",
    icon: "fa-file-invoice",
    color: "#2a9d8f",
    description: "Register of Fixed Assets — all purchased assets (computers, AC, projectors, tables, printers)",
    formRef: "See Rule 211(ii)(a)",
    trigger: "Triggered by: Add Asset action",
    selectionRule: "Selects: ALL assets in the chosen scope, sorted by serial number",
  },
  {
    id: "obsolete-declaration",
    label: "GFR-23",
    sublabel: "Consumables Register",
    icon: "fa-boxes",
    color: "#e76f51",
    description: "Stock Register of Consumables — stationery, chemicals, wires, spare parts, toner, paper",
    formRef: "See Rule 211(ii)(b)",
    trigger: "Triggered by: Stock Management module",
    selectionRule: "Selects: Items with Stock > 1 OR name/category matches consumable keywords",
  },
  {
    id: "proforma3",
    label: "Proforma-3",
    sublabel: "Obsolete / Unserviceable",
    icon: "fa-exclamation-triangle",
    color: "#e9c46a",
    description: "Declaration of Assets as Obsolete / Unserviceable — assets still in inventory but no longer functional",
    formRef: "UoH Estate Office",
    trigger: "Triggered by: Assets marked as poor/fair condition or Not Working status",
    selectionRule: "Selects: Assets with condition = poor/fair OR Status contains 'not working / damaged / obsolete'",
  },
  {
    id: "consumables-stock",
    label: "Proforma-1",
    sublabel: "Condemned Assets",
    icon: "fa-trash-alt",
    color: "#c9a227",
    description: "Condemned General Assets for disposal as scrap — furniture, equipment, plant, machinery, fixtures",
    formRef: "UoH Circular UH/Estate/Scrap/2021/193",
    trigger: "Triggered by: Disposal / Scrap module (formal condemnation)",
    selectionRule: "Selects: Formal DisposalRecords (type=general) + poor-condition assets as candidates",
  },
  {
    id: "stock-register",
    label: "Proforma-2",
    sublabel: "E-Waste Disposal",
    icon: "fa-laptop-medical",
    color: "#264653",
    description: "Condemned E-Waste items — computers, monitors, routers, CPUs, electronics",
    formRef: "UoH Circular UH/Estate/Scrap/2021/193",
    trigger: "Triggered by: E-Waste module (formal condemnation)",
    selectionRule: "Selects: Formal DisposalRecords (type=ewaste) + electronic assets with poor/fair condition",
  },
  {
    id: "movement-history",
    label: "Movement",
    sublabel: "Transfer Register",
    icon: "fa-exchange-alt",
    color: "#457b9d",
    description: "Asset movement, handover, room transfer, department transfer, surrender to Estate/GAD",
    formRef: "Asset Transfer Module",
    trigger: "Triggered by: Asset Transfer / Movement module",
    selectionRule: "Selects: Formal MovementHistory records + assets whose Status field mentions 'moved to / shifted to / transferred to'",
  },
];

// ─── Column definitions — exactly matching each physical form ─────────────────
const TABLE_COLUMNS = {
  "fixed-assets": [
    { key: "sNo",                label: "S.No" },
    { key: "date",               label: "Date" },
    { key: "particularsOfAsset", label: "Particulars of Asset" },
    { key: "supplierName",       label: "Supplier Name & Address" },
    { key: "billNoAndDate",      label: "Bill No. & Date" },
    { key: "costOfAsset",        label: "Cost (Rs.)", currency: true },
    { key: "locationOfAsset",    label: "Location of Asset" },
    { key: "remarks",            label: "Remarks" },
  ],
  "obsolete-declaration": [
    { key: "sNo",                      label: "S.No" },
    { key: "date",                     label: "Date" },
    { key: "particulars",              label: "Particulars" },
    { key: "supplierInvoiceNoAndDate", label: "Supplier Invoice No. & Date" },
    { key: "receipt",                  label: "Receipt" },
    { key: "issueVoucherNo",           label: "Issue Voucher No." },
    { key: "issue",                    label: "Issue" },
    { key: "balance",                  label: "Balance" },
    { key: "unitPrice",                label: "Unit Price (Rs.)", currency: true },
  ],
  // Proforma-3: Declaration of Assets as Obsolete / Unserviceable
  // Selects assets still in inventory but declared non-functional
  "proforma3": [
    { key: "sNo",            label: "S.No" },
    { key: "assetId",        label: "Asset ID / UID" },
    { key: "assetName",      label: "Name of the Asset" },
    { key: "invoiceNoDate",  label: "Invoice No. & Date" },
    { key: "valueOfAsset",   label: "Value of Asset (Rs.)", currency: true },
    { key: "statusOfAsset",  label: "Status of Asset" },
    { key: "surrenderDate",  label: "If not in use — Date of Surrender to Estate/GAD" },
  ],
  "consumables-stock": [
    { key: "sNo",                 label: "S.No" },
    { key: "fullDescription",     label: "Full Description (Specification, Model etc.)" },
    { key: "natureOfMaterial",    label: "Nature of Material (Steel/Wood/Plastic)" },
    { key: "stockRegisterRef",    label: "Stock Register Ref S.No" },
    { key: "stockRegisterPage",   label: "Page No." },
    { key: "purchaseDate",        label: "Purchased On (Date)" },
    { key: "purchaseCost",        label: "Cost (Rs.)", currency: true },
    { key: "expectedAverageLife", label: "Expected Average Life" },
    { key: "dateOfCondemnation",  label: "Date of Condemnation" },
    { key: "residualValue",       label: "Residual Value after Depreciation", currency: true },
    { key: "budgetSource",        label: "Sourced from Budget/Project/Exam Funds" },
    { key: "status",              label: "Status", badge: true },
  ],
  "stock-register": [
    { key: "sNo",                 label: "S.No" },
    { key: "fullDescription",     label: "Full Description (Specification, Model, S/N)" },
    { key: "stockRegisterRef",    label: "Stock Register Ref S.No" },
    { key: "stockRegisterPage",   label: "Page No." },
    { key: "purchaseDate",        label: "Purchased On (Date)" },
    { key: "purchaseCost",        label: "Cost (Rs.)", currency: true },
    { key: "expectedAverageLife", label: "Expected Average Life" },
    { key: "dateOfCondemnation",  label: "Date of Condemnation" },
    { key: "residualValue",       label: "Residual Value after Depreciation", currency: true },
    { key: "budgetSource",        label: "Sourced from Budget/Project/Exam Funds" },
    { key: "status",              label: "Status", badge: true },
  ],
  "movement-history": [
    { key: "sNo",          label: "S.No" },
    { key: "date",         label: "Date of Movement" },
    { key: "assetName",    label: "Asset Name" },
    { key: "assetUid",     label: "Asset ID / UID" },
    { key: "fromLocation", label: "From Location" },
    { key: "toLocation",   label: "To Location" },
    { key: "reason",       label: "Reason" },
    { key: "initiatedBy",  label: "Initiated By" },
    { key: "approvedBy",   label: "Approved By" },
    { key: "approvedAt",   label: "Approved On" },
    { key: "surrenderDate",label: "Surrender to Estate/GAD" },
    { key: "notes",        label: "Notes / Status" },
    { key: "source",       label: "Record Type", badge: true },
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getAuthHeaders() {
  const authData = localStorage.getItem("auth");
  if (authData) {
    try {
      const parsed = JSON.parse(authData);
      if (parsed?.token) {
        return { Authorization: `Bearer ${parsed.token}`, "Content-Type": "application/json" };
      }
    } catch (_) {}
  }
  return { "Content-Type": "application/json" };
}

function fmtCurrency(val) {
  if (val === undefined || val === null || val === "-") return "-";
  const n = Number(val);
  if (isNaN(n)) return String(val);
  return `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function StatusBadge({ value, source }) {
  if (source === "candidate") return <span className="ar-badge ar-badge--warn">Candidate</span>;
  const map = {
    pending:  ["ar-badge--warn",    "Pending"],
    approved: ["ar-badge--success", "Approved"],
    disposed: ["ar-badge--neutral", "Disposed"],
    formal:   ["ar-badge--success", "Formal Transfer"],
    legacy:   ["ar-badge--info",    "Status Record"],
  };
  const [cls, label] = map[value] || ["ar-badge--neutral", value || "-"];
  return <span className={`ar-badge ${cls}`}>{label}</span>;
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AssetReports() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.username?.toLowerCase() === "admin";

  const [activeReport, setActiveReport] = useState("fixed-assets");
  const [rooms, setRooms] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [selectedScope, setSelectedScope] = useState("");
  const [dateRange, setDateRange] = useState({
    startDate: "",
    endDate: new Date().toISOString().split("T")[0],
  });
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);

  const activeTab = REPORT_TABS.find((t) => t.id === activeReport);
  const columns = TABLE_COLUMNS[activeReport] || [];

  useEffect(() => { fetchRooms(); }, [user]); // eslint-disable-line

  async function fetchRooms() {
    try {
      if (isAdmin) {
        const res = await fetch(`${API_BASE_URL}/admin/rooms`, { headers: getAuthHeaders() });
        if (!res.ok) { toast.error("Failed to load rooms"); return; }
        const data = await res.json();
        let roomList = data.rooms || [];
        if (roomList.length === 0) {
          const pr = await fetch(`${API_BASE_URL}/public/products`, { headers: getAuthHeaders() });
          if (pr.ok) {
            const pd = await pr.json();
            const seen = new Set();
            roomList = [];
            for (const p of (pd.data || [])) {
              const key = `${p.Building || ""}||${p.Room || ""}`;
              if (!seen.has(key) && p.Room) {
                seen.add(key);
                roomList.push({ building: p.Building || "", roomNumber: p.Room });
              }
            }
            roomList.sort((a, b) =>
              `${a.building}${a.roomNumber}`.localeCompare(`${b.building}${b.roomNumber}`)
            );
          }
        }
        setRooms(roomList);
        setBuildings([...new Set(roomList.map((r) => r.building).filter(Boolean))].sort());
        setSelectedScope("all");
      } else {
        const userRooms = (user?.rooms || "").split(",").map((r) => r.trim()).filter(Boolean);
        const objs = userRooms.map((r) => ({ _id: r, roomNumber: r, building: "" }));
        setRooms(objs);
        if (objs.length > 0) setSelectedScope(objs[0].roomNumber);
        else toast.error("No rooms assigned to your account");
      }
    } catch (e) {
      toast.error("Error loading rooms: " + e.message);
    }
  }

  async function handleGenerateReport() {
    if (!selectedScope) { toast.error("Please select a scope"); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/reports/${activeReport}`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ room: selectedScope, startDate: dateRange.startDate, endDate: dateRange.endDate }),
      });
      if (res.ok) {
        setReportData(await res.json());
        toast.success("Report generated");
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to generate report");
      }
    } catch (e) {
      toast.error("Error: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleExportHTML() {
    if (!reportData) { toast.error("No report data"); return; }
    const title = reportData.formTitle || activeTab?.label || "Report";
    const colDefs = columns;
    const bodyRows = (reportData.items || []).map((item) =>
      colDefs.map((c) => {
        const v = item[c.key];
        if (c.currency) return fmtCurrency(v);
        if (c.badge) return v || "-";
        return v !== undefined && v !== null ? String(v) : "-";
      })
    );
    const html = [
      `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><title>${title}</title>`,
      `<style>`,
      `body{font-family:Arial,sans-serif;margin:30px;font-size:12px}`,
      `.uh{text-align:center;border-bottom:2px solid #333;padding-bottom:12px;margin-bottom:20px}`,
      `.uh h1{font-size:16px;margin:4px 0}.uh h2{font-size:14px;margin:4px 0;color:#444}`,
      `.meta{margin-bottom:16px;color:#555}`,
      `table{width:100%;border-collapse:collapse;margin-top:10px}`,
      `th{background:#2a9d8f;color:#fff;padding:8px 6px;text-align:left;font-size:11px}`,
      `td{padding:7px 6px;border-bottom:1px solid #ddd;vertical-align:top}`,
      `tr:nth-child(even) td{background:#f5faf9}`,
      `.summ{margin-top:20px;padding:12px;background:#f0f0f0;border-radius:4px}`,
      `.note{margin-top:30px;font-size:11px;color:#666;border-top:1px solid #ccc;padding-top:10px}`,
      `.sig{margin-top:40px;display:flex;justify-content:space-between}.sig div{text-align:center}`,
      `</style></head><body>`,
      `<div class="uh"><h1>UNIVERSITY OF HYDERABAD</h1><h2>${title}</h2>`,
      activeTab?.formRef ? `<p style="font-size:11px;color:#666">${activeTab.formRef}</p>` : "",
      `</div>`,
      `<div class="meta">`,
      `<p><strong>Department/Section:</strong> ${reportData.room}</p>`,
      `<p><strong>Period:</strong> ${reportData.period || "All Records"}</p>`,
      `<p><strong>Generated:</strong> ${new Date().toLocaleString("en-IN")}</p>`,
      reportData.formNote ? `<p><em>${reportData.formNote}</em></p>` : "",
      `</div>`,
      `<table><thead><tr>`,
      colDefs.map((c) => `<th>${c.label}</th>`).join(""),
      `</tr></thead><tbody>`,
      bodyRows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join(""),
      `</tbody></table>`,
      reportData.summary
        ? `<div class="summ"><strong>Summary:</strong> ${Object.entries(reportData.summary).map(([k, v]) => `<span style="margin-right:16px"><strong>${k}:</strong> ${v}</span>`).join("")}</div>`
        : "",
      `<div class="note">Computer-generated document — University of Hyderabad Inventory Management System.</div>`,
      `<div class="sig">`,
      `<div><br/><br/>________________________<br/>Stamp &amp; Signature of Dean/Head/Officer<br/>Date:</div>`,
      `<div><br/><br/>________________________<br/>Deputy Registrar (Estate)<br/>Date:</div>`,
      `</div></body></html>`,
    ].join("");

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]/gi, "_")}-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported as printable HTML (open & Ctrl+P to print)");
  }

  function handleExportCSV() {
    if (!reportData) { toast.error("No report data"); return; }
    const title = reportData.formTitle || activeTab?.label || "Report";
    const colDefs = columns;
    const csvRows = [
      [title],
      [`Department/Section: ${reportData.room}`],
      [`Period: ${reportData.period || "All Records"}`],
      [`Generated: ${new Date().toLocaleString("en-IN")}`],
      [],
      colDefs.map((c) => c.label),
      ...(reportData.items || []).map((item) =>
        colDefs.map((c) => {
          const v = item[c.key];
          return v !== undefined && v !== null ? String(v) : "-";
        })
      ),
    ];
    if (reportData.summary) {
      csvRows.push([], ["Summary"]);
      Object.entries(reportData.summary).forEach(([k, v]) => csvRows.push([k, String(v)]));
    }
    const csv = csvRows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]/gi, "_")}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported as CSV");
  }

  function handleExportJSON() {
    if (!reportData) { toast.error("No report data"); return; }
    const title = reportData.formTitle || activeTab?.label || "Report";
    const blob = new Blob(
      [JSON.stringify({ title, ...reportData, generatedAt: new Date().toISOString() }, null, 2)],
      { type: "application/json;charset=utf-8;" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]/gi, "_")}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported as JSON");
  }

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="asset-reports-container">

      {/* Header */}
      <div className="reports-header">
        <h2><i className="fas fa-file-alt" /> Asset Reports &amp; Registers</h2>
        <p>University of Hyderabad — Official audit forms generated from live inventory data</p>
      </div>

      {/* Tab navigation */}
      <div className="reports-nav">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            className={`report-tab ${activeReport === tab.id ? "active" : ""}`}
            style={activeReport === tab.id ? { borderBottomColor: tab.color, color: tab.color } : {}}
            onClick={() => { setActiveReport(tab.id); setReportData(null); }}
          >
            <i className={`fas ${tab.icon}`} />
            <span className="tab-label">{tab.label}</span>
            <span className="tab-sublabel">{tab.sublabel}</span>
          </button>
        ))}
      </div>

      {/* Active tab info banner */}
      {activeTab && (
        <div className="ar-tab-info" style={{ borderLeftColor: activeTab.color }}>
          <div className="ar-tab-info__left">
            <i className={`fas ${activeTab.icon}`} style={{ color: activeTab.color }} />
            <div>
              <strong>{activeTab.label} — {activeTab.sublabel}</strong>
              <p>{activeTab.description}</p>
              <p className="ar-selection-rule">
                <i className="fas fa-filter" /> {activeTab.selectionRule}
              </p>
            </div>
          </div>
          <div className="ar-tab-info__right">
            <span className="ar-badge ar-badge--info">{activeTab.formRef}</span>
            <span className="ar-trigger">{activeTab.trigger}</span>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="report-controls">
        <div className="control-group">
          <label>Select Scope</label>
          <select value={selectedScope} onChange={(e) => setSelectedScope(e.target.value)} className="select-input">
            <option value="">-- Select scope --</option>
            {isAdmin && (
              <>
                <option value="all">🏛 Whole IMS (All Buildings)</option>
                {buildings.length > 0 && (
                  <optgroup label="── By Building ──">
                    {buildings.map((b) => (
                      <option key={`bldg:${b}`} value={`bldg:${b}`}>🏢 {b} (all rooms)</option>
                    ))}
                  </optgroup>
                )}
                {buildings.length > 0
                  ? buildings.map((b) => {
                      const bRooms = rooms.filter((r) => r.building === b);
                      if (!bRooms.length) return null;
                      return (
                        <optgroup key={b} label={`📂 ${b} — Individual Rooms`}>
                          {bRooms.map((room) => (
                            <option key={room._id || room.roomNumber} value={room.roomNumber}>
                              {room.roomNumber}{room.roomName && room.roomName !== room.roomNumber ? ` — ${room.roomName}` : ""}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })
                  : rooms.map((room) => (
                      <option key={room._id || room.roomNumber} value={room.roomNumber}>{room.roomNumber}</option>
                    ))
                }
              </>
            )}
            {!isAdmin && rooms.map((room) => (
              <option key={room._id || room.roomNumber} value={room.roomNumber}>{room.roomNumber}</option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label>From Date</label>
          <input type="date" value={dateRange.startDate}
            onChange={(e) => setDateRange((p) => ({ ...p, startDate: e.target.value }))}
            className="date-input" />
        </div>

        <div className="control-group">
          <label>To Date</label>
          <input type="date" value={dateRange.endDate}
            onChange={(e) => setDateRange((p) => ({ ...p, endDate: e.target.value }))}
            className="date-input" />
        </div>

        <button onClick={handleGenerateReport} disabled={loading || !selectedScope} className="btn-generate">
          {loading
            ? <><i className="fas fa-spinner fa-spin" /> Generating...</>
            : <><i className="fas fa-sync-alt" /> Generate Report</>}
        </button>
      </div>

      {/* Report output */}
      {reportData && (
        <div className="report-output">
          <div className="output-header">
            <div className="output-title">
              <h3>{reportData.formTitle || activeTab?.label}</h3>
              {reportData.formNote && <p className="output-note">{reportData.formNote}</p>}
            </div>
            <div className="output-actions">
              <button onClick={handleExportHTML} className="btn-export">
                <i className="fas fa-print" /> Print / HTML
              </button>
              <button onClick={handleExportCSV} className="btn-export">
                <i className="fas fa-file-excel" /> Export CSV
              </button>
              <button onClick={handleExportJSON} className="btn-export">
                <i className="fas fa-file-code" /> Export JSON
              </button>
            </div>
          </div>

          <div className="report-info">
            <p><strong>Department/Section:</strong> {reportData.room}</p>
            {reportData.period && <p><strong>Period:</strong> {reportData.period}</p>}
            <p><strong>Generated:</strong> {new Date().toLocaleString("en-IN")}</p>
            {activeTab?.formRef && <p><strong>Form Reference:</strong> {activeTab.formRef}</p>}
          </div>

          {reportData.items && reportData.items.length > 0 ? (
            <div className="report-table-container">
              <table className="report-table">
                <thead>
                  <tr>
                    {columns.map((col) => <th key={col.key}>{col.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {reportData.items.map((item, idx) => (
                    <tr key={idx}>
                      {columns.map((col) => {
                        const val = item[col.key];
                        if (col.badge) {
                          return (
                            <td key={col.key}>
                              <StatusBadge value={val} source={item.source} />
                            </td>
                          );
                        }
                        if (col.currency) {
                          return <td key={col.key}>{fmtCurrency(val)}</td>;
                        }
                        return <td key={col.key}>{val !== undefined && val !== null ? String(val) : "-"}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="no-data">
              <i className="fas fa-inbox" />
              <p>No records found for this report</p>
              {(activeReport === "consumables-stock" || activeReport === "stock-register") && (
                <p className="no-data-hint">
                  Disposal records are created when you mark an asset as condemned from the inventory.
                </p>
              )}
              {activeReport === "movement-history" && (
                <p className="no-data-hint">
                  Movement records come from two sources: formal asset transfers, and assets whose Status field contains movement text (e.g. "moved to OCR Lab"). Try selecting "Whole IMS" scope to see all records.
                </p>
              )}
            </div>
          )}

          {reportData.summary && (
            <div className="report-summary">
              <h4>Summary</h4>
              <div className="summary-items">
                {Object.entries(reportData.summary).map(([key, value]) => (
                  <div key={key} className="summary-item">
                    <span className="summary-label">{key}</span>
                    <span className="summary-value">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
