import React, { useMemo, useState, useEffect } from "react";
import { useInventory } from "../../context/InventoryContext";
import StatsCard from "../common/StatsCard";
import InventoryTable from "./InventoryTable";
import AdminInventoryList from "./AdminInventoryList";
import UserManagement from "./UserManagement";
import AddItemForm from "./AddItemForm";
import RoomSetup from "./RoomSetup";
import ReviewCenter from "./ReviewCenter";
import MonthlyCompliancePanel from "./MonthlyCompliancePanel";
import AssetReports from "../common/AssetReports";

const API = "http://localhost:3001/api";

export default function AdminDashboard() {
  const { products, admins, stats, loading, error, refreshInventory } = useInventory();
  const [activeTab, setActiveTab] = useState("dashboard");

  // Fetch real stats directly from the API (not from paginated products)
  const [apiStats, setApiStats] = useState(null);
  const [catCount, setCatCount] = useState(null);
  const [brandCount, setBrandCount] = useState(null);
  const [roomCount, setRoomCount] = useState(null);
  const [dashboardPanels, setDashboardPanels] = useState({ topRooms: [], recentAdditions: [] });

  const fetchDashboardStats = async () => {
    try {
      const [statRes, catRes, brandRes, roomRes, dashRes] = await Promise.all([
        fetch(`${API}/statistics`),
        fetch(`${API}/categories`),
        fetch(`${API}/brands`),
        fetch(`${API}/rooms`),
        fetch(`${API}/dashboard`),
      ]);
      const [statData, catData, brandData, roomData, dashData] = await Promise.all([
        statRes.json(), catRes.json(), brandRes.json(), roomRes.json(), dashRes.json(),
      ]);
      if (statData.success) setApiStats(statData.data);
      if (catData.success) setCatCount(catData.count ?? catData.data?.length);
      if (brandData.success) setBrandCount(brandData.count ?? brandData.data?.length);
      if (roomData.success) setRoomCount(roomData.count ?? roomData.data?.length);
      if (dashData.success) setDashboardPanels({ topRooms: dashData.topRooms, recentAdditions: dashData.recentAdditions });
    } catch (e) {
      console.error("Failed to fetch dashboard stats:", e);
    }
  };

  useEffect(() => { fetchDashboardStats(); }, []);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading inventory data...</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="error-container">
        <h2>Error Loading Data</h2>
        <p style={{ color: "red" }}>{error}</p>
        <button onClick={refreshInventory} className="btn-primary">Retry</button>
      </div>
    );
  }
  if (!stats) return <div>No data available. Please try refreshing.</div>;

  // Use API stats (full DB) when available, fall back to computed stats
  const s = apiStats || {};
  const totalItems    = s.totalItems    ?? stats.totalItems;
  const available     = s.available     ?? stats.available;
  const notWorking    = s.notWorking    ?? stats.notWorking;
  const moved         = s.moved         ?? stats.moved;
  const damaged       = s.damaged       ?? stats.damaged;
  const maintenance   = s.maintenance   ?? (notWorking + moved + damaged);
  const departments   = s.totalDepartments ?? Array.from(stats.buildingCount.entries()).length;

  const topRooms = Array.from(stats.roomCount.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const buildingArray = Array.from(stats.buildingCount.entries());
  const categoryArray = Array.from(stats.categoryCount.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const roomOwners = admins.filter(a => String(a.Role || a.role || "").toUpperCase() !== "ADMIN");

  const equipmentPie = [
    { label: "Working",     value: available,   color: "#28a745" },
    { label: "Not Working", value: notWorking,  color: "#dc3545" },
    { label: "Moved",       value: moved,       color: "#ffc107" },
    { label: "Other",       value: Math.max(0, totalItems - available - notWorking - moved), color: "#6c757d" },
  ];

  return (
    <div>
      <div className="admin-console-hero">
        <h2><i className="fas fa-shield-halved" /> System Admin Control Center</h2>
        <p>Secure oversight for assets, users, issue resolution, and request approvals.</p>
      </div>

      <nav className="nav-tabs">
        {[
          { id: "dashboard",  icon: "fa-tachometer-alt",  label: "Dashboard" },
          { id: "inventory",  icon: "fa-clipboard-list",  label: "Inventory" },
          { id: "addItem",    icon: "fa-plus-circle",     label: "Add Item" },
          { id: "roomSetup",  icon: "fa-door-open",       label: "Room Setup" },
          { id: "admin",      icon: "fa-users",           label: "Users" },
          { id: "reports",    icon: "fa-chart-bar",       label: "Reports" },
          { id: "statistics", icon: "fa-chart-line",      label: "Statistics" },
          { id: "reviews",    icon: "fa-clipboard-check", label: "Reviews" },
          { id: "compliance", icon: "fa-user-clock",      label: "Compliance" },
        ].map(t => (
          <button key={t.id} className={`nav-tab ${activeTab === t.id ? "active" : ""}`} onClick={() => setActiveTab(t.id)}>
            <i className={`fas ${t.icon}`} /> {t.label}
          </button>
        ))}
      </nav>

      {/* ══ DASHBOARD TAB ══════════════════════════════════════ */}
      {activeTab === "dashboard" && (
        <section>
          <h2><i className="fas fa-tachometer-alt" /> Dashboard Overview</h2>

          {/* Row 1 — Primary inventory stats (4 cards, reference style) */}
          <p className="dash-section-label">Inventory Overview</p>
          <div className="ims-stats-grid">
            <StatsCard title="Total Items"   value={totalItems}  icon="fa-boxes"        subtitle="Assets tracked"      accent="#2a9d8f" />
            <StatsCard title="Working"       value={available}   icon="fa-check-circle" subtitle="In working condition" accent="#1e8a7e" />
            <StatsCard title="Maintenance"   value={maintenance} icon="fa-tools"        subtitle="Under maintenance"   accent="#1a7a6e" />
            <StatsCard title="Departments"   value={departments} icon="fa-building"     subtitle="Tracked"             accent="#166b5f" />
          </div>

          {/* Row 2 — Secondary stats */}
          <p className="dash-section-label" style={{ marginTop: 20 }}>System Details</p>
          <div className="ims-stats-grid">
            <StatsCard title="Rooms"        value={roomCount ?? stats.uniqueRooms} icon="fa-door-open"   subtitle="Unique rooms"       accent="#2a9d8f" />
            <StatsCard title="Room Owners"  value={roomOwners.length}              icon="fa-users"       subtitle="Registered users"   accent="#1e8a7e" />
            <StatsCard title="Categories"   value={catCount ?? "…"}                icon="fa-tags"        subtitle="Item categories"    accent="#1a7a6e" />
            <StatsCard title="Brands"       value={brandCount ?? "…"}              icon="fa-trademark"   subtitle="Registered brands"  accent="#166b5f" />
          </div>

          {/* Quick stats panels */}
          <div className="dash-quick-grid" style={{ marginTop: 24 }}>
            <div className="quick-stat">
              <h4><i className="fas fa-building" /> Top Rooms by Items</h4>
              <ul>
                {dashboardPanels.topRooms.length > 0
                  ? dashboardPanels.topRooms.map(({ room, count }) => (
                      <li key={room}><strong>{room}:</strong> {count} items</li>
                    ))
                  : <li>Loading…</li>
                }
              </ul>
            </div>
            <div className="quick-stat">
              <h4><i className="fas fa-history" /> Recent Additions</h4>
              <ul>
                {dashboardPanels.recentAdditions.length > 0
                  ? dashboardPanels.recentAdditions.map((p, i) => (
                      <li key={i}><strong>{p.name}</strong> in {p.room}</li>
                    ))
                  : <li>Loading…</li>
                }
              </ul>
            </div>
            <div className="quick-stat">
              <h4><i className="fas fa-tools" /> Equipment Status</h4>
              <ul>
                <li><strong>Working:</strong> {available.toLocaleString()} items</li>
                <li><strong>Not Working:</strong> {notWorking.toLocaleString()} items</li>
                <li><strong>Moved:</strong> {moved.toLocaleString()} items</li>
                <li><strong>Damaged:</strong> {damaged.toLocaleString()} items</li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* ══ OTHER TABS ══════════════════════════════════════════ */}
      {activeTab === "inventory"  && <section><AdminInventoryList /></section>}
      {activeTab === "addItem"    && <section><AddItemForm onItemAdded={refreshInventory} /></section>}
      {activeTab === "admin"      && (
        <section>
          <h2><i className="fas fa-users" /> Users &amp; Room Owners ({admins.length} users)</h2>
          <UserManagement admins={admins} onRefresh={refreshInventory} />
        </section>
      )}
      {activeTab === "statistics" && (
        <section>
          <h2><i className="fas fa-chart-bar" /> Detailed Statistics</h2>
          <div className="charts-container">
            <div className="chart">
              <h3><i className="fas fa-building" /> Distribution by Building</h3>
              {buildingArray.map(([building, count]) => (
                <div className="chart-row" key={building}>
                  <span className="chart-label">{building || "Unknown"}</span>
                  <div className="chart-bar-container">
                    <div className="chart-bar" style={{ width: `${(count / stats.totalItems) * 100}%` }} />
                    <span className="chart-value">{count}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="chart">
              <h3><i className="fas fa-list" /> Top Categories</h3>
              {categoryArray.map(([category, count]) => (
                <div className="chart-row" key={category || "unknown"}>
                  <span className="chart-label">{category || "Unknown"}</span>
                  <div className="chart-bar-container">
                    <div className="chart-bar" style={{ width: `${(count / stats.totalItems) * 100}%` }} />
                    <span className="chart-value">{count} ({Math.round((count / stats.totalItems) * 100)}%)</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="chart">
              <h3><i className="fas fa-chart-pie" /> Equipment Status</h3>
              <div className="pie-chart">
                {equipmentPie.map((seg) => (
                  <div className="pie-segment" key={seg.label}>
                    <div className="pie-color" style={{ backgroundColor: seg.color }} />
                    <span>{seg.label}</span>
                    <strong>{seg.value.toLocaleString()} ({totalItems ? Math.round((seg.value / totalItems) * 100) : 0}%)</strong>
                  </div>
                ))}
              </div>
            </div>
            <div className="chart">
              <h3><i className="fas fa-chart-line" /> Key Metrics</h3>
              <div className="metrics-grid">
                <div className="metric"><h4>Total Brands</h4><p>{brandCount ?? "…"}</p></div>
                <div className="metric"><h4>Total Categories</h4><p>{catCount ?? "…"}</p></div>
                <div className="metric"><h4>Unique Rooms</h4><p>{roomCount ?? stats.uniqueRooms}</p></div>
                <div className="metric"><h4>Room Owners</h4><p>{roomOwners.length}</p></div>
              </div>
            </div>
          </div>
        </section>
      )}
      {activeTab === "roomSetup"  && <section><h2><i className="fas fa-door-open" /> Room Setup</h2><RoomSetup onRoomsCreated={refreshInventory} /></section>}
      {activeTab === "reviews"    && <ReviewCenter />}
      {activeTab === "compliance" && <MonthlyCompliancePanel />}
      {activeTab === "reports"    && <section><AssetReports /></section>}
    </div>
  );
}