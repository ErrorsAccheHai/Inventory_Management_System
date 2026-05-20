import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import ReactDOM from "react-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/common/Navbar";
import { aggregateProducts } from "../utils/inventoryData";
import MonthlyStockReview from "../components/user/MonthlyStockReview";
import AssetReports from "../components/common/AssetReports";
import QRScanner from "../components/common/QRScanner";
import "../styles/UserDashboard.css";

const API_BASE_URL = "http://localhost:3001/api";

function getAuthHeaders() {
  const authData = localStorage.getItem("auth");
  if (authData) {
    try {
      const parsed = JSON.parse(authData);
      if (parsed?.token) {
        return {
          Authorization: `Bearer ${parsed.token}`,
          "Content-Type": "application/json",
        };
      }
    } catch (_) {
      // no-op
    }
  }
  return { "Content-Type": "application/json" };
}

export default function UserDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("inventory");
  const [products, setProducts] = useState([]);
  const [myIssues, setMyIssues] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);

  // Issue/Request form states
  const [issueTitle, setIssueTitle] = useState("");
  const [issueDesc, setIssueDesc] = useState("");
  const [issueCategory, setIssueCategory] = useState("hardware");
  const [issueSeverity, setIssueSeverity] = useState("medium");
  const [issueItemId, setIssueItemId] = useState("");
  const [issueItemName, setIssueItemName] = useState("");
  const [issueUid, setIssueUid] = useState("");
  const [issueUidLookup, setIssueUidLookup] = useState({ loading: false, found: null, error: "" });
  const [showIssueQRScanner, setShowIssueQRScanner] = useState(false);
  const [requestName, setRequestName] = useState("");
  const [requestCategory, setRequestCategory] = useState("hardware");
  const [requestJustification, setRequestJustification] = useState("");
  const [message, setMessage] = useState("");

  const userRooms = user?.rooms ? user.rooms.split(",").map(r => r.trim()) : [];

  // Fetch products for user's rooms
  useEffect(() => {
    if (activeTab === "inventory" || activeTab === "monthlyReview") {
      fetchProducts();
    }
  }, [activeTab, searchTerm]);

  // Fetch user's issues
  useEffect(() => {
    if (activeTab === "issues") {
      fetchMyIssues();
    }
  }, [activeTab]);

  // Fetch user's requests
  useEffect(() => {
    if (activeTab === "requests") {
      fetchMyRequests();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "notifications") {
      fetchMyNotifications();
    }
  }, [activeTab]);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      
      // Build API URL with JWT token
      let url = `${API_BASE_URL}/products`;
      
      console.log('🔍 Fetching products for user:', user?.name);
      console.log('📍 User rooms:', userRooms);
      console.log('🌐 API URL:', url);
      
      // Get JWT token from localStorage (stored in auth object)
      let token = null;
      const authData = localStorage.getItem('auth');
      if (authData) {
        try {
          const parsed = JSON.parse(authData);
          token = parsed.token;
        } catch (e) {
          console.error('Error parsing auth data:', e);
        }
      }
      
      console.log('🔑 Token found:', token ? 'Yes' : 'No');
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      
      console.log('📦 API Response:', {
        success: data.success,
        count: data.count,
        productsReceived: data.data?.length || 0
      });
      
      if (data.success) {
        console.log('📋 Products from API:', data.data);
        setProducts(data.data);
        console.log('✅ Products set in state:', data.data.length);
      } else {
        console.error("❌ Failed to fetch products:", data.error);
        setProducts([]);
      }
    } catch (error) {
      console.error("❌ Error fetching products:", error);
      toast.error('Failed to load inventory items');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [user?.name, userRooms]);

  const fetchMyIssues = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/issues/mine`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      
      if (data.success) {
        setMyIssues(data.data || []);
      }
    } catch (error) {
      console.error("Error fetching issues:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMyRequests = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/requests/mine`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      
      if (data.success) {
        setMyRequests(data.data || []);
      }
    } catch (error) {
      console.error("Error fetching requests:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMyNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/notifications/mine`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();

      if (data.success) {
        setNotifications(data.data || []);
      }
    } catch (error) {
      console.error("Error fetching notifications:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshActiveTabData = useCallback(() => {
    if (activeTab === "inventory" || activeTab === "monthlyReview") {
      fetchProducts();
      return;
    }
    if (activeTab === "issues") {
      fetchMyIssues();
      return;
    }
    if (activeTab === "requests") {
      fetchMyRequests();
      return;
    }
    if (activeTab === "notifications") {
      fetchMyNotifications();
    }
  }, [activeTab, fetchMyIssues, fetchMyNotifications, fetchMyRequests, fetchProducts]);

  // Auto-refresh active tab data in near real-time
  useEffect(() => {
    if (!user) return;

    const intervalId = window.setInterval(() => {
      refreshActiveTabData();
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [refreshActiveTabData, user]);

  // Refresh immediately when user returns to this tab/window
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshActiveTabData();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [refreshActiveTabData]);

  const handleReportIssue = async (e) => {
    e.preventDefault();
    if (!issueTitle.trim()) {
      setMessage("Issue title is required");
      return;
    }
    if (!issueCategory) {
      setMessage("Please select issue category/class");
      return;
    }
    // Block if UID was entered but failed room validation
    if (issueUid && issueUidLookup.error) {
      setMessage(issueUidLookup.error);
      return;
    }
    // Block if UID was entered but item not found/verified
    if (issueUid && !issueUidLookup.found) {
      setMessage("Please enter a valid Asset UID that belongs to your assigned rooms.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/issues`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          title: issueTitle,
          description: issueDesc,
          category: issueCategory,
          severity: issueSeverity,
          ...(issueItemId && { itemId: issueItemId }),
          ...(issueUid && { uid: issueUid }),
          status: "open",
        }),
      });

      const data = await response.json();
      
      if (data.success) {
        setMessage("Issue reported successfully!");
        setIssueTitle("");
        setIssueDesc("");
        setIssueCategory("hardware");
        setIssueSeverity("medium");
        setIssueItemId("");
        setIssueItemName("");
        setIssueUid("");
        setIssueUidLookup({ loading: false, found: null, error: "" });
        setTimeout(() => {
          setMessage("");
          fetchMyIssues();
        }, 2000);
      } else {
        setMessage(data.error || "Failed to report issue");
      }
    } catch (error) {
      setMessage("Error reporting issue");
    }
  };

  // Look up item by UID — also validates it belongs to user's assigned rooms
  const lookupByUid = useCallback(async (uid) => {
    if (!uid.trim()) {
      setIssueUidLookup({ loading: false, found: null, error: "" });
      setIssueItemId("");
      setIssueItemName("");
      return;
    }
    setIssueUidLookup({ loading: true, found: null, error: "" });
    try {
      const res = await fetch(
        `${API_BASE_URL}/products?search=${encodeURIComponent(uid.trim())}`,
        { headers: getAuthHeaders() }
      );
      const data = await res.json();
      if (data.success && data.data?.length > 0) {
        // Find exact UID match first, fall back to first result
        const exact = data.data.find(p => (p.uid || "").toLowerCase() === uid.trim().toLowerCase());
        const item = exact || data.data[0];

        // ── Room ownership check ──────────────────────────
        const itemRoom = (item.Room || "").trim().toLowerCase();
        const assignedRooms = userRooms.map(r => r.trim().toLowerCase());

        if (assignedRooms.length > 0 && !assignedRooms.includes(itemRoom)) {
          setIssueItemId("");
          setIssueItemName("");
          setIssueUidLookup({
            loading: false,
            found: null,
            error: `This item is in Room ${item.Room || "unknown"}, which is not assigned to you. You can only report issues for items in your assigned rooms (${userRooms.join(", ")}).`,
          });
          return;
        }
        // ─────────────────────────────────────────────────

        setIssueItemId(item._id || item.ID || "");
        setIssueItemName(item.ProductName || item.ItemName || "");
        setIssueUidLookup({ loading: false, found: item, error: "" });
        // Auto-fill title if empty
        setIssueTitle(prev => prev || `Issue with ${item.ProductName || item.ItemName}`);
      } else {
        setIssueItemId("");
        setIssueItemName("");
        setIssueUidLookup({ loading: false, found: null, error: "No item found with this UID" });
      }
    } catch {
      setIssueUidLookup({ loading: false, found: null, error: "Lookup failed" });
    }
  }, [userRooms]);

  // Debounced UID input handler
  const uidDebounceRef = useRef(null);
  const handleUidInput = (val) => {
    setIssueUid(val);
    clearTimeout(uidDebounceRef.current);
    uidDebounceRef.current = setTimeout(() => lookupByUid(val), 600);
  };

  // Handle QR scan for issue reporting
  const handleIssueQRScan = async (rawText) => {
    setShowIssueQRScanner(false);
    try {
      const parsed = JSON.parse(rawText);
      // QR data: { uid, name, room, building }
      if (parsed.uid) {
        setIssueUid(parsed.uid);
        // Trigger lookup
        lookupByUid(parsed.uid);
        toast.success(`QR scanned: ${parsed.name || parsed.uid}`);
      } else if (parsed.name) {
        setIssueItemName(parsed.name);
        setIssueTitle(`Issue with ${parsed.name}`);
        toast.success("QR scanned — item details pre-filled");
      }
    } catch {
      // Plain text — treat as UID
      setIssueUid(rawText.trim());
      lookupByUid(rawText.trim());
      toast.success("QR scanned");
    }
  };

  const handleRequestItem = async (e) => {
    e.preventDefault();
    if (!requestName.trim()) {
      setMessage("Item name is required");
      return;
    }

    if (!requestCategory) {
      setMessage("Please select request category/class");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/requests`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          itemName: requestName,
          category: requestCategory,
          justification: requestJustification,
          status: "pending",
        }),
      });

      const data = await response.json();
      
      if (data.success) {
        setMessage("Item request submitted successfully!");
        setRequestName("");
        setRequestCategory("hardware");
        setRequestJustification("");
        setTimeout(() => {
          setMessage("");
          fetchMyRequests();
        }, 2000);
      } else {
        setMessage(data.error || "Failed to submit request");
      }
    } catch (error) {
      setMessage("Error submitting request");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const filteredProducts = products.filter(p => {
    const itemName = p.ItemName || p.ProductName || '';
    const location = p.Location || `${p.Building}/${p.Room}` || '';
    const searchLower = searchTerm.toLowerCase();
    return itemName.toLowerCase().includes(searchLower) || 
           location.toLowerCase().includes(searchLower);
  });

  // Aggregate similar products together
  const aggregatedProducts = useMemo(() => {
    const result = aggregateProducts(filteredProducts);
    console.log('🔄 Aggregated products for display:', result.length);
    return result;
  }, [filteredProducts]);

  // Calculate statistics
  const stats = {
    total: products.length,
    working: products.filter(p => {
      const condition = (p.condition || '').toLowerCase();
      const status = (p.Status || '').toLowerCase();
      return condition === 'good' || condition === 'working' || status === 'active';
    }).length,
    notWorking: products.filter(p => {
      const condition = (p.condition || '').toLowerCase();
      const status = (p.Status || '').toLowerCase();
      return condition === 'not working' || condition === 'damaged' || status === 'inactive' || status === 'damaged' || status.includes('not working');
    }).length,
    needRepair: products.filter(p => {
      const condition = (p.condition || '').toLowerCase();
      const status = (p.Status || '').toLowerCase();
      return condition === 'needs repair' || condition === 'need repair' || condition === 'repair' || condition === 'poor' || status.includes('needs_repair') || status.includes('needs-repair');
    }).length,
  };

  // Modal state for listing items by status
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalItems, setModalItems] = useState([]);

  const showItems = (type) => {
    let items = [];
    if (type === 'working') {
      items = products.filter(p => {
        const condition = (p.condition || '').toLowerCase();
        const status = (p.Status || '').toLowerCase();
        return condition === 'good' || condition === 'working' || status === 'active';
      });
      setModalTitle('Working items');
    } else if (type === 'notWorking') {
      items = products.filter(p => {
        const condition = (p.condition || '').toLowerCase();
        const status = (p.Status || '').toLowerCase();
        return condition === 'not working' || condition === 'damaged' || status === 'inactive' || status === 'damaged' || status.includes('not working');
      });
      setModalTitle('Not working items');
    } else if (type === 'needRepair') {
      items = products.filter(p => {
        const condition = (p.condition || '').toLowerCase();
        const status = (p.Status || '').toLowerCase();
        return condition === 'needs repair' || condition === 'need repair' || condition === 'repair' || condition === 'poor' || status.includes('needs_repair') || status.includes('needs-repair');
      });
      setModalTitle('Items needing repair');
    } else {
      items = products;
      setModalTitle('All items');
    }

    setModalItems(items);
    setModalOpen(true);
    document.body.classList.add('modal-open');
  };

  const closeModal = () => {
    setModalOpen(false);
    document.body.classList.remove('modal-open');
  };

  return (
    <div className="user-dashboard">
      <Navbar />

      <div className="user-container">
        <div className="dashboard-header">
          <h1>Welcome, {user?.name || "User"}</h1>
          <p className="rooms-info">
            <i className="fas fa-door-open"></i>
            Assigned Rooms: <strong>{userRooms.join(", ") || "N/A"}</strong>
          </p>
        </div>

        {/* Statistics Cards */}
        <div className="stats-grid">
          <div className="stat-card total">
            <div className="stat-icon">
              <i className="fas fa-boxes"></i>
            </div>
            <div className="stat-info">
              <h3 onClick={() => showItems('all')} style={{ cursor: 'pointer' }}>{stats.total}</h3>
              <p style={{ cursor: 'pointer' }} onClick={() => showItems('all')}>Total Items</p>
            </div>
          </div>
          
          <div className="stat-card working">
            <div className="stat-icon">
              <i className="fas fa-check-circle"></i>
            </div>
            <div className="stat-info">
              <h3 onClick={() => showItems('working')} style={{ cursor: 'pointer' }}>{stats.working}</h3>
              <p style={{ cursor: 'pointer' }} onClick={() => showItems('working')}>Working</p>
            </div>
          </div>
          
          <div className="stat-card not-working">
            <div className="stat-icon">
              <i className="fas fa-times-circle"></i>
            </div>
            <div className="stat-info">
              <h3 onClick={() => showItems('notWorking')} style={{ cursor: 'pointer' }}>{stats.notWorking}</h3>
              <p style={{ cursor: 'pointer' }} onClick={() => showItems('notWorking')}>Not Working</p>
            </div>
          </div>
          
          <div className="stat-card need-repair">
            <div className="stat-icon">
              <i className="fas fa-tools"></i>
            </div>
            <div className="stat-info">
              <h3 onClick={() => showItems('needRepair')} style={{ cursor: 'pointer' }}>{stats.needRepair}</h3>
              <p style={{ cursor: 'pointer' }} onClick={() => showItems('needRepair')}>Need Repair</p>
            </div>
          </div>
        </div>

        {/* Modal: item list — rendered via portal so it sits outside #root and above the blur */}
        {modalOpen && ReactDOM.createPortal(
          <div
            className="modal-overlay"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.55)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 9999,
            }}
            onClick={closeModal}
          >
            <div
              className="modal-card"
              style={{
                width: '82%',
                maxWidth: 920,
                maxHeight: '80vh',
                display: 'flex',
                flexDirection: 'column',
                background: 'var(--panel-bg)',
                borderRadius: 10,
                boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                overflow: 'hidden',
              }}
              onClick={e => e.stopPropagation()}
            >
              {/* Fixed modal header */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '16px 20px',
                borderBottom: '1px solid var(--card-border)',
                flexShrink: 0,
                background: 'var(--panel-bg)',
              }}>
                <h3 style={{ margin: 0, color: 'var(--text-color)' }}>
                  {modalTitle} ({modalItems.length})
                </h3>
                <button
                  style={{
                    padding: '6px 16px',
                    borderRadius: 6,
                    border: '1px solid var(--card-border)',
                    background: 'var(--panel-bg)',
                    color: 'var(--text-color)',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                  onClick={closeModal}
                >
                  Close
                </button>
              </div>
              {/* Scrollable table area only */}
              <div style={{ overflowY: 'auto', flex: 1 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ background: '#e07b39', color: '#fff', position: 'sticky', top: 0 }}>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>UID</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Item Name</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Location</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Condition / Status</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalItems.map((p, idx) => (
                      <tr
                        key={p._id || p.ID || idx}
                        style={{ borderBottom: '1px solid var(--card-border)', background: idx % 2 === 0 ? 'var(--panel-bg)' : 'rgba(0,0,0,0.03)' }}
                      >
                        <td style={{ padding: '9px 12px' }}>{p.uid || p._id || p.ID}</td>
                        <td style={{ padding: '9px 12px' }}>{p.ProductName || p.ItemName || 'Unnamed'}</td>
                        <td style={{ padding: '9px 12px' }}>{(p.Building || 'NA') + '/' + (p.Room || 'NA')}</td>
                        <td style={{ padding: '9px 12px' }}>{p.condition || p.Status || '--'}</td>
                        <td style={{ padding: '9px 12px', fontSize: '0.85em' }}>{p.Remarks || '--'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>,
          document.body
        )}

        {message && (
          <div className={`alert ${message.includes("success") ? "alert-success" : "alert-error"}`}>
            {message}
          </div>
        )}

        <div className="dashboard-tabs">
          <button
            className={`tab-btn ${activeTab === "inventory" ? "active" : ""}`}
            onClick={() => setActiveTab("inventory")}
          >
            <i className="fas fa-boxes"></i> Inventory
          </button>
          <button
            className={`tab-btn ${activeTab === "issues" ? "active" : ""}`}
            onClick={() => setActiveTab("issues")}
          >
            <i className="fas fa-exclamation-circle"></i> Report Issue
          </button>
          <button
            className={`tab-btn ${activeTab === "requests" ? "active" : ""}`}
            onClick={() => setActiveTab("requests")}
          >
            <i className="fas fa-plus-circle"></i> Request Item
          </button>
          <button
            className={`tab-btn ${activeTab === "monthlyReview" ? "active" : ""}`}
            onClick={() => setActiveTab("monthlyReview")}
          >
            <i className="fas fa-calendar-check"></i> Monthly Review
          </button>
          <button
            className={`tab-btn ${activeTab === "reports" ? "active" : ""}`}
            onClick={() => setActiveTab("reports")}
          >
            <i className="fas fa-chart-bar"></i> Reports
          </button>
          <button
            className={`tab-btn ${activeTab === "notifications" ? "active" : ""}`}
            onClick={() => setActiveTab("notifications")}
          >
            <i className="fas fa-bell"></i> Notifications
          </button>
        </div>

        <div className="tab-content">
          {/* Inventory Tab */}
          {activeTab === "inventory" && (
            <div className="inventory-section">
              <h2>Room Inventory</h2>
              <div className="search-bar">
                <input
                  type="text"
                  placeholder="Search items by name or location..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {loading ? (
                <div className="loading">Loading items...</div>
              ) : aggregatedProducts.length > 0 ? (
                <div className="products-grid">
                  {aggregatedProducts.map((product, index) => {
                    const condition = (product.condition || 'good').toLowerCase();
                    const conditionClass = 
                      condition.includes('good') || condition.includes('working') ? 'good' :
                      condition.includes('not working') || condition.includes('damaged') ? 'damaged' :
                      condition.includes('repair') ? 'repair' : 'unknown';
                    const quantity = product.Quantity || product.Stock || 0;
                    
                    return (
                      <div 
                        key={`${product.ProductName}-${product.Room}-${index}`} 
                        className="product-card"
                      >
                        <div className="product-header">
                          <h3>
                            {product.ItemName || product.ProductName || 'Unnamed Item'}
                          </h3>
                          <span className={`status-badge ${conditionClass}`}>
                            {product.condition || product.Status || "Good"}
                          </span>
                        </div>
                        <div className="product-details">
                          <p><strong>Location:</strong> {product.Location || `${product.Building}/${product.Room}`}</p>
                          <p><strong>Model:</strong> {product.Model || 'N/A'}</p>
                          <p><strong>Category:</strong> {product.Category || product.CategoryName || 'N/A'}</p>
                          <p><strong>Brand:</strong> {product.Brand || product.BrandName || 'N/A'}</p>
                          <p><strong>Total Quantity:</strong> {quantity}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="no-items">
                  <i className="fas fa-inbox"></i>
                  <p>No items found in your assigned rooms</p>
                </div>
              )}
            </div>
          )}

          {/* Report Issue Tab */}
          {activeTab === "issues" && (
            <div className="ri-page">

              {/* ── Page header ── */}
              <div className="ri-hero">
                <div className="ri-hero-left">
                  <div className="ri-hero-icon"><i className="fas fa-exclamation-triangle" /></div>
                  <div>
                    <h2 className="ri-hero-title">Report an Issue</h2>
                    <p className="ri-hero-sub">Submit a maintenance or technical issue for your assigned rooms</p>
                  </div>
                </div>
                <button className="ri-qr-btn" onClick={() => setShowIssueQRScanner(true)}>
                  <i className="fas fa-qrcode" /> Scan QR Code
                </button>
              </div>

              <div className="ri-layout">

                {/* ── LEFT: Form ── */}
                <div className="ri-form-card">
                  <div className="ri-form-header">
                    <i className="fas fa-pen-to-square" />
                    <span>Issue Details</span>
                  </div>

                  {/* Scanned item badge */}
                  {issueItemName && (
                    <div className="ri-scanned-badge">
                      <i className="fas fa-box-open" />
                      <span>Linked item: <strong>{issueItemName}</strong></span>
                      <button onClick={() => { setIssueItemId(""); setIssueItemName(""); setIssueUid(""); setIssueUidLookup({ loading: false, found: null, error: "" }); }}>
                        <i className="fas fa-times" />
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleReportIssue} className="ri-form">

                    {/* Asset UID */}
                    <div className="ri-field">
                      <label><i className="fas fa-barcode" /> Asset UID <span className="ri-hint">scan QR or type manually</span></label>
                      <div className="ri-input-wrap">
                        <input
                          type="text"
                          value={issueUid}
                          onChange={(e) => handleUidInput(e.target.value)}
                          placeholder="e.g. UH/SCIS/S-101/MONI/1"
                        />
                        {issueUid && (
                          <button type="button" className="ri-clear-btn" onClick={() => { setIssueUid(""); setIssueItemId(""); setIssueItemName(""); setIssueUidLookup({ loading: false, found: null, error: "" }); }}>
                            <i className="fas fa-times-circle" />
                          </button>
                        )}
                      </div>
                      {issueUidLookup.loading && <div className="ri-uid-status ri-uid-loading"><i className="fas fa-spinner fa-spin" /> Looking up asset…</div>}
                      {issueUidLookup.found && (
                        <div className="ri-uid-status ri-uid-found">
                          <i className="fas fa-check-circle" />
                          <div>
                            <strong>{issueUidLookup.found.ProductName || issueUidLookup.found.ItemName}</strong>
                            <span>
                              {issueUidLookup.found.Building ? ` ${issueUidLookup.found.Building} /` : ""}
                              {issueUidLookup.found.Room ? ` Room ${issueUidLookup.found.Room}` : ""}
                              {issueUidLookup.found.BrandName && issueUidLookup.found.BrandName !== "NA" ? ` · ${issueUidLookup.found.BrandName}` : ""}
                            </span>
                          </div>
                        </div>
                      )}
                      {issueUidLookup.error && <div className="ri-uid-status ri-uid-error"><i className="fas fa-exclamation-circle" /> {issueUidLookup.error}</div>}
                    </div>

                    {/* Issue Title */}
                    <div className="ri-field">
                      <label><i className="fas fa-heading" /> Issue Title <span className="ri-required">*</span></label>
                      <input
                        type="text"
                        value={issueTitle}
                        onChange={(e) => setIssueTitle(e.target.value)}
                        placeholder="Brief description of the issue"
                      />
                    </div>

                    {/* Category + Severity row */}
                    <div className="ri-field-row">
                      <div className="ri-field">
                        <label><i className="fas fa-tag" /> Category</label>
                        <select value={issueCategory} onChange={(e) => setIssueCategory(e.target.value)}>
                          <option value="hardware">Hardware</option>
                          <option value="software">Software</option>
                          <option value="electronics">Electronics</option>
                        </select>
                      </div>
                      <div className="ri-field">
                        <label><i className="fas fa-signal" /> Severity</label>
                        <select value={issueSeverity} onChange={(e) => setIssueSeverity(e.target.value)}>
                          <option value="low">🟢 Low</option>
                          <option value="medium">🟡 Medium</option>
                          <option value="high">🟠 High</option>
                          <option value="critical">🔴 Critical</option>
                        </select>
                      </div>
                    </div>

                    {/* Description */}
                    <div className="ri-field">
                      <label><i className="fas fa-align-left" /> Description</label>
                      <textarea
                        value={issueDesc}
                        onChange={(e) => setIssueDesc(e.target.value)}
                        placeholder="Describe the issue in detail — what happened, when, and any error messages…"
                        rows={4}
                      />
                    </div>

                    <button type="submit" className="ri-submit-btn">
                      <i className="fas fa-paper-plane" /> Submit Issue Report
                    </button>
                  </form>
                </div>

                {/* ── RIGHT: Issue cards ── */}
                <div className="ri-list-panel">
                  <div className="ri-list-header">
                    <h3><i className="fas fa-list-check" /> Your Issue Reports</h3>
                    <span className="ri-count">{myIssues.length}</span>
                  </div>

                  {loading ? (
                    <div className="ri-loading"><i className="fas fa-spinner fa-spin" /> Loading…</div>
                  ) : myIssues.length === 0 ? (
                    <div className="ri-empty">
                      <i className="fas fa-clipboard-check" />
                      <p>No issues reported yet</p>
                      <span>Issues you submit will appear here</span>
                    </div>
                  ) : (
                    <div className="ri-cards">
                      {myIssues.map((issue, idx) => {
                        const severityColor = { critical: "#ef4444", high: "#f97316", medium: "#eab308", low: "#22c55e" }[issue.severity] || "#6b7280";
                        const statusColor  = { open: "#3b82f6", acknowledged: "#8b5cf6", in_progress: "#f59e0b", resolved: "#10b981", closed: "#6b7280" }[issue.status] || "#6b7280";
                        const cardAccents  = ["#7c3aed","#2563eb","#0891b2","#059669","#d97706","#dc2626"];
                        const accent = cardAccents[idx % cardAccents.length];
                        return (
                          <div key={issue.id || issue._id} className="ri-card" style={{ "--ri-accent": accent }}>
                            <div className="ri-card-top">
                              <div className="ri-card-avatar" style={{ background: accent }}>
                                <i className="fas fa-exclamation" />
                              </div>
                              <div className="ri-card-title-wrap">
                                <h4 className="ri-card-title">{issue.title}</h4>
                                {(issue.uid || issue.itemId) && (
                                  <span className="ri-card-uid"><i className="fas fa-barcode" /> {issue.uid || issue.itemId}</span>
                                )}
                              </div>
                              <span className="ri-card-status" style={{ background: statusColor + "22", color: statusColor, border: `1px solid ${statusColor}44` }}>
                                {issue.reviewDecision && issue.reviewDecision !== "pending" ? issue.reviewDecision : issue.status}
                              </span>
                            </div>

                            {issue.description && (
                              <p className="ri-card-desc">{issue.description}</p>
                            )}

                            <div className="ri-card-meta">
                              <span className="ri-meta-chip" style={{ background: "#1e293b", color: "#94a3b8" }}>
                                <i className="fas fa-tag" /> {issue.category || "N/A"}
                              </span>
                              {issue.severity && (
                                <span className="ri-meta-chip" style={{ background: severityColor + "22", color: severityColor }}>
                                  <i className="fas fa-signal" /> {issue.severity}
                                </span>
                              )}
                              <span className="ri-meta-chip" style={{ background: "#1e293b", color: "#94a3b8" }}>
                                <i className="fas fa-calendar" /> {new Date(issue.created_at).toLocaleDateString()}
                              </span>
                            </div>

                            {issue.reviewRemarks && (
                              <div className="ri-card-remark">
                                <i className="fas fa-comment-dots" /> <strong>Admin:</strong> {issue.reviewRemarks}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* Request Item Tab */}
          {activeTab === "requests" && (
            <div className="requests-section">
              <div className="form-and-list">
                <div className="form-container">
                  <h2>Request New Item</h2>
                  <form onSubmit={handleRequestItem}>
                    <div className="form-group">
                      <label>Item Name</label>
                      <input
                        type="text"
                        value={requestName}
                        onChange={(e) => setRequestName(e.target.value)}
                        placeholder="Name of the item you need"
                      />
                    </div>
                    <div className="form-group">
                      <label>Category</label>
                      <select
                        value={requestCategory}
                        onChange={(e) => setRequestCategory(e.target.value)}
                      >
                        <option value="hardware">Hardware</option>
                        <option value="software">Software</option>
                        <option value="electronics">Electronics</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Justification</label>
                      <textarea
                        value={requestJustification}
                        onChange={(e) => setRequestJustification(e.target.value)}
                        placeholder="Why do you need this item?"
                        rows="4"
                      />
                    </div>
                    <button type="submit" className="btn-submit">
                      Submit Item Request
                    </button>
                  </form>
                </div>

                <div className="requests-list">
                  <h2>Your Item Requests</h2>
                  {loading ? (
                    <div className="loading">Loading requests...</div>
                  ) : myRequests.length > 0 ? (
                    <div className="requests-grid">
                      {myRequests.map((req) => (
                        <div key={req.id} className="request-card">
                          <div className="request-header">
                            <h3>{req.itemName}</h3>
                            <span className={`status-badge ${req.status}`}>
                              {req.reviewDecision || req.status}
                            </span>
                          </div>
                          <p><strong>Category:</strong> {req.category}</p>
                          <p className="request-justif">{req.justification}</p>
                          <p><strong>Current Status:</strong> {req.reviewDecision || 'pending'}</p>
                          {(req.reviewRemarks || req.reviewNotes) && (
                            <p><strong>Admin Remarks:</strong> {req.reviewRemarks || req.reviewNotes}</p>
                          )}
                          <p className="request-date">
                            <i className="fas fa-calendar"></i>
                            {new Date(req.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="no-items">
                      <p>No item requests yet</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Monthly Stock Review Tab */}
          {activeTab === "monthlyReview" && (
            <MonthlyStockReview products={products} />
          )}

          {activeTab === "notifications" && (
            <div className="requests-section">
              <h2><i className="fas fa-bell" /> Notifications & Reminders</h2>
              {loading ? (
                <div className="loading">Loading notifications...</div>
              ) : notifications.length > 0 ? (
                <div className="requests-grid">
                  {notifications.map((n) => (
                    <div key={n.id || n._id} className="request-card">
                      <div className="request-header">
                        <h3>{n.title}</h3>
                        <span className={`status-badge ${n.read ? "approved" : "pending"}`}>
                          {n.read ? "Read" : "Unread"}
                        </span>
                      </div>
                      <p>{n.message}</p>
                      <p><strong>Type:</strong> {n.type}</p>
                      <p className="request-date">
                        <i className="fas fa-calendar"></i>
                        {n.createdAt ? new Date(n.createdAt).toLocaleString() : "N/A"}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-items"><p>No notifications yet.</p></div>
              )}
            </div>
          )}

          {activeTab === "reports" && (
            <div className="reports-section">
              <AssetReports />
            </div>
          )}
        </div>
      </div>

      {/* QR Scanner for issue reporting */}
      {showIssueQRScanner && (
        <QRScanner
          title="Scan Item QR Code"
          onScan={handleIssueQRScan}
          onClose={() => setShowIssueQRScanner(false)}
        />
      )}
    </div>
  );
}
