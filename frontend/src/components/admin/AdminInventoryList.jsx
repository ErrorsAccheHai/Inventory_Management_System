import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import { useEffect as useEff } from 'react';
import { fetchProductsPage } from '../../utils/inventoryData';
import { useAuth } from '../../context/AuthContext';
import QRScanner from '../common/QRScanner';
import '../../styles/ManageInventory.css';

const API = 'http://localhost:3001/api';

function getAuthHeaders() {
  const stored = localStorage.getItem('auth');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed?.token) return { Authorization: `Bearer ${parsed.token}`, 'Content-Type': 'application/json' };
    } catch (_) { }
  }
  return { 'Content-Type': 'application/json' };
}

export default function AdminInventoryList() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.username?.toLowerCase() === 'admin';

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  // Filter state
  const [roomFilter, setRoomFilter] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [allRooms, setAllRooms] = useState([]);      // full list, never changes
  const [filteredRooms, setFilteredRooms] = useState([]); // shown in dropdown
  const [buildings, setBuildings] = useState([]);

  // Inline edit/delete modals
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionErr, setActionErr] = useState('');
  const [toast, setToast] = useState('');

  // QR scanner
  const [showQRScanner, setShowQRScanner] = useState(false);

  const showToast = msg => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // Load rooms and buildings once on mount
  useEffect(() => {
    const h = getAuthHeaders();
    Promise.all([
      fetch(`${API}/rooms`, { headers: h }).then(r => r.json()),
      fetch(`${API}/buildings`, { headers: h }).then(r => r.json()),
    ]).then(([roomData, buildData]) => {
      if (roomData.success) {
        setAllRooms(roomData.data || []);
        setFilteredRooms(roomData.data || []); // show all initially
      }
      if (buildData.success) setBuildings(buildData.data || []);
    }).catch(() => {});
  }, []);

  // When building filter changes → filter the room list and clear room selection
  useEffect(() => {
    if (!buildingFilter) {
      setFilteredRooms(allRooms);
    } else {
      setFilteredRooms(
        allRooms.filter(r =>
          (r.building || r.Building || '').toLowerCase() === buildingFilter.toLowerCase()
        )
      );
    }
    setRoomFilter('');
  }, [buildingFilter, allRooms]);

  // Load products whenever page, limit, search, filters, or refreshKey changes
  useEffect(() => {
    const loadPage = async () => {
      try {
        setLoading(true);
        setError(null);

        // Build query params
        const params = new URLSearchParams({ page, limit });
        if (search)        params.set('search', search);
        if (roomFilter)    params.set('room', roomFilter);
        if (buildingFilter) params.set('building', buildingFilter);

        const res = await fetch(`${API}/products?${params}`, { headers: getAuthHeaders() });
        const json = await res.json();

        setData(json.data || []);
        setTotal(json.totalCount || json.count || 0);
        setTotalPages(json.totalPages || Math.ceil((json.totalCount || 0) / limit));
      } catch (err) {
        setError(err.message || 'Failed to load');
      } finally {
        setLoading(false);
      }
    };
    loadPage();
  }, [page, limit, search, roomFilter, buildingFilter, refreshKey]);

  // Handle search input — reset to page 1
  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleRoomFilter = (e) => {
    setRoomFilter(e.target.value);
    setPage(1);
  };

  const handleBuildingFilter = (e) => {
    setBuildingFilter(e.target.value);
    setPage(1);
  };

  const handleReset = () => {
    setSearch('');
    setRoomFilter('');
    setBuildingFilter('');
    setPage(1);
  };

  // QR scan handler — parse JSON payload { uid, name, room, building }
  const handleQRScan = (rawText) => {
    setShowQRScanner(false);
    try {
      const parsed = JSON.parse(rawText);
      if (parsed.uid)      setSearch(parsed.uid);
      else if (parsed.name) setSearch(parsed.name);
      if (parsed.room)     setRoomFilter(parsed.room);
      if (parsed.building) setBuildingFilter(parsed.building);
      setPage(1);
      showToast(`QR scanned: ${parsed.name || parsed.uid || 'item found'}`);
    } catch {
      // Plain text UID
      setSearch(rawText.trim());
      setPage(1);
      showToast('QR scanned — searching…');
    }
  };

  /* ── Quick Edit handler ── */
  const handleQuickEditSave = async (itemId, updatedFields) => {
    setSaving(true);
    setActionErr('');
    try {
      const res = await fetch(`${API}/products/${itemId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updatedFields),
      });
      const json = await res.json();
      if (json.success) {
        setEditItem(null);
        showToast('Item updated successfully!');
        setRefreshKey(k => k + 1);
      } else {
        setActionErr(json.error || 'Update failed');
      }
    } catch (err) {
      setActionErr(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ── Delete handler ── */
  const handleDelete = async (itemId) => {
    setSaving(true);
    setActionErr('');
    try {
      const res = await fetch(`${API}/products/${itemId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (json.success) {
        setDeleteItem(null);
        showToast('Item removed from inventory.');
        setRefreshKey(k => k + 1);
      } else {
        setActionErr(json.error || 'Delete failed');
        setSaving(false);
      }
    } catch (err) {
      setActionErr(err.message);
      setSaving(false);
    }
  };

  const hasActiveFilters = search || roomFilter || buildingFilter;

  return (
    <div>
      {/* Toast notification */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 28, right: 28, background: '#2a9d8f', color: '#fff',
          padding: '12px 22px', borderRadius: 10, fontWeight: 700, zIndex: 99999,
          display: 'flex', alignItems: 'center', gap: 8,
          boxShadow: '0 8px 24px rgba(42,157,143,0.35)',
        }}>
          <i className="fas fa-check-circle" /> {toast}
        </div>
      )}

      {/* ── Header ── */}
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <i className="fas fa-clipboard-list" style={{ color: '#2a9d8f' }} /> Inventory
        </h3>
        <p style={{ margin: 0, color: 'var(--muted-color)', fontSize: '0.88rem' }}>
          Search by name, building or room — or scan a QR code to jump straight to an item.
        </p>
      </div>

      {/* ── Filter / Search bar ── */}
      <div style={{
        background: 'var(--panel-bg)',
        border: '1px solid var(--card-border)',
        borderRadius: 12,
        padding: '16px 18px',
        marginBottom: 16,
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr 1fr',
          gap: 12,
          marginBottom: 12,
        }}
          className="ail-filter-grid"
        >
          {/* Search */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted-color)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              <i className="fas fa-search" /> Search
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Item name, UID, serial…"
                value={search}
                onChange={handleSearch}
                style={{
                  width: '100%',
                  padding: '9px 36px 9px 12px',
                  border: '1px solid var(--card-border)',
                  borderRadius: 8,
                  background: 'var(--bg-color, #f7f9fb)',
                  color: 'var(--text-color)',
                  fontSize: '0.9rem',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
              {search && (
                <button
                  onClick={() => { setSearch(''); setPage(1); }}
                  style={{ position: 'absolute', right: 10, background: 'none', border: 'none', color: 'var(--muted-color)', cursor: 'pointer', fontSize: '1rem' }}
                  title="Clear"
                >
                  <i className="fas fa-times-circle" />
                </button>
              )}
            </div>
          </div>

          {/* Building filter */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted-color)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              <i className="fas fa-building" /> Building
            </label>
            <select
              value={buildingFilter}
              onChange={handleBuildingFilter}
              style={{
                padding: '9px 12px',
                border: '1px solid var(--card-border)',
                borderRadius: 8,
                background: 'var(--bg-color, #f7f9fb)',
                color: 'var(--text-color)',
                fontSize: '0.9rem',
                fontFamily: 'inherit',
              }}
            >
              <option value="">All Buildings</option>
              {buildings.map((b, i) => (
                <option key={i} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Room filter */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted-color)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              <i className="fas fa-door-open" /> Room
            </label>
            <select
              value={roomFilter}
              onChange={handleRoomFilter}
              style={{
                padding: '9px 12px',
                border: '1px solid var(--card-border)',
                borderRadius: 8,
                background: 'var(--bg-color, #f7f9fb)',
                color: 'var(--text-color)',
                fontSize: '0.9rem',
                fontFamily: 'inherit',
              }}
            >
              <option value="">All Rooms</option>
              {filteredRooms.map(r => (
                <option key={r._id || r} value={r.roomNumber || r}>
                  {r.roomNumber || r}{r.roomName ? ` — ${r.roomName}` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action buttons row */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* QR Scan button — prominent */}
          <button
            onClick={() => setShowQRScanner(true)}
            style={{
              padding: '9px 18px',
              background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              transition: 'transform 0.2s, box-shadow 0.2s',
            }}
            title="Scan item QR code to find it instantly"
          >
            <i className="fas fa-qrcode" /> Scan QR Code
          </button>

          {hasActiveFilters && (
            <button
              onClick={handleReset}
              style={{
                padding: '9px 16px',
                background: 'transparent',
                color: 'var(--muted-color)',
                border: '1px solid var(--card-border)',
                borderRadius: 8,
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <i className="fas fa-redo" /> Clear Filters
            </button>
          )}

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: '0.85rem', color: 'var(--muted-color)' }}>Per page:</label>
            <select
              value={limit}
              onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
              style={{
                padding: '6px 10px',
                border: '1px solid var(--card-border)',
                borderRadius: 6,
                background: 'var(--bg-color, #f7f9fb)',
                color: 'var(--text-color)',
                fontSize: '0.88rem',
              }}
            >
              {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Results info */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--muted-color)', marginBottom: 10, padding: '0 2px' }}>
        <span>
          {loading ? 'Loading…' : (
            hasActiveFilters
              ? <><strong>{total}</strong> item{total !== 1 ? 's' : ''} found</>
              : <>{total} items total</>
          )}
        </span>
        <span>Page {page} of {totalPages}</span>
      </div>

      {error && (
        <div style={{ background: '#ffebee', color: '#c62828', borderLeft: '4px solid #c62828', borderRadius: 6, padding: '10px 14px', marginBottom: 12, fontSize: '0.88rem' }}>
          <i className="fas fa-exclamation-circle" /> {error}
        </div>
      )}

      {/* ── Table ── */}
      <div style={{ overflowX: 'auto', borderRadius: 10, border: '1px solid var(--card-border)' }}>
        <table className="data-table" style={{ width: '100%' }}>
          <thead>
            <tr>
              <th>UID</th>
              <th>Item Name</th>
              <th>Building</th>
              <th>Room</th>
              <th>Brand</th>
              <th>Qty</th>
              <th>Status</th>
              <th>Remarks</th>
              {isAdmin && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {!loading && data.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 9 : 8} style={{ textAlign: 'center', padding: 40, color: 'var(--muted-color)', fontStyle: 'italic' }}>
                  No items found. Try adjusting your filters or scan a QR code.
                </td>
              </tr>
            )}
            {data.map((p) => (
              <tr key={p._id || p.ID}>
                <td style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: 'var(--muted-color)' }}>
                  {p.uid || p._id || p.ID}
                </td>
                <td><strong>{p.ProductName || p.ItemName || 'Unnamed'}</strong></td>
                <td>{p.Building || '—'}</td>
                <td>{p.Room || 'N/A'}</td>
                <td>{p.BrandName || 'NA'}</td>
                <td>{p.Stock != null ? p.Stock : (p.Quantity != null ? p.Quantity : '--')}</td>
                <td>
                  <span className={`mi-status mi-status-${(p.Status || '').toLowerCase().replace(/\s+/g, '-')}`}>
                    {p.Status || p.condition || '--'}
                  </span>
                </td>
                <td style={{ fontSize: '0.85em', color: 'var(--muted-color)' }}>{p.Remarks || '--'}</td>
                {isAdmin && (
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button
                      className="mi-btn-edit"
                      onClick={() => { setActionErr(''); setEditItem(p); }}
                      title="Edit item"
                      style={{ marginRight: 6 }}
                    >
                      <i className="fas fa-edit" /> Edit
                    </button>
                    <button
                      className="mi-btn-remove"
                      onClick={() => { setActionErr(''); setDeleteItem(p); }}
                      title="Remove item"
                    >
                      <i className="fas fa-trash" /> Remove
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ── */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, marginTop: 16 }}>
        <button
          className="btn-secondary"
          onClick={() => setPage(p => p - 1)}
          disabled={page <= 1}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <i className="fas fa-chevron-left" /> Prev
        </button>
        <span style={{ fontSize: '0.9rem', color: 'var(--muted-color)', fontWeight: 600 }}>
          Page {page} / {totalPages}
        </span>
        <button
          className="btn-secondary"
          onClick={() => setPage(p => p + 1)}
          disabled={page >= totalPages}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          Next <i className="fas fa-chevron-right" />
        </button>
      </div>

      {/* ── Quick Edit Modal ── */}
      {editItem && (
        <QuickEditModal
          item={editItem}
          saving={saving}
          error={actionErr}
          onClose={() => setEditItem(null)}
          onSave={handleQuickEditSave}
        />
      )}

      {/* ── Delete Confirm Modal ── */}
      {deleteItem && (
        <QuickDeleteModal
          item={deleteItem}
          saving={saving}
          error={actionErr}
          onClose={() => setDeleteItem(null)}
          onDelete={handleDelete}
        />
      )}

      {/* ── QR Scanner Modal ── */}
      {showQRScanner && (
        <QRScanner
          title="Scan Item QR Code"
          onScan={handleQRScan}
          onClose={() => setShowQRScanner(false)}
        />
      )}
    </div>
  );
}

/* ── Quick Edit Modal ── */
function QuickEditModal({ item, saving, error, onClose, onSave }) {
  const [form, setForm] = useState({
    name: item.ProductName || item.ItemName || '',
    room: item.Room || '',
    building: item.Building || '',
    brand: item.BrandName || '',
    stock: item.Stock ?? item.Quantity ?? 1,
    status: item.Status || 'Available',
    remarks: item.Remarks || '',
    price: item.price ?? item.Price ?? 0,
  });

  useEff(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  const id = item._id || item.ID;
  const handle = e => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  return ReactDOM.createPortal(
    <div className="mi-overlay" onClick={onClose}>
      <div className="mi-modal" onClick={e => e.stopPropagation()}>
        <div className="mi-modal-header">
          <h3><i className="fas fa-edit" /> Edit — {item.ProductName || item.ItemName}</h3>
          <button className="mi-close-btn" onClick={onClose}><i className="fas fa-times" /></button>
        </div>
        {error && <div className="mi-alert mi-alert-error"><i className="fas fa-exclamation-circle" /> {error}</div>}
        <form onSubmit={e => { e.preventDefault(); onSave(id, form); }} style={{ padding: '20px 22px', overflowY: 'auto' }}>
          <div className="mi-form-grid">
            <div className="mi-field"><label>Product Name *</label><input name="name" value={form.name} onChange={handle} required /></div>
            <div className="mi-field"><label>Building</label><input name="building" value={form.building} onChange={handle} /></div>
            <div className="mi-field"><label>Room *</label><input name="room" value={form.room} onChange={handle} required /></div>
            <div className="mi-field"><label>Brand</label><input name="brand" value={form.brand} onChange={handle} /></div>
            <div className="mi-field"><label>Quantity</label><input name="stock" value={form.stock} onChange={handle} type="number" min="0" /></div>
            <div className="mi-field"><label>Price (₹)</label><input name="price" value={form.price} onChange={handle} type="number" min="0" step="0.01" /></div>
            <div className="mi-field">
              <label>Status</label>
              <select name="status" value={form.status} onChange={handle}>
                <option>Available</option><option>In Use</option><option>Moved to Office</option>
                <option>Maintenance</option><option>Deprecated</option><option>Not Working</option>
              </select>
            </div>
            <div className="mi-field mi-field-full">
              <label>Remarks</label>
              <textarea name="remarks" value={form.remarks} onChange={handle} rows={2} />
            </div>
          </div>
          <div className="mi-modal-actions">
            <button type="submit" className="mi-btn-save" disabled={saving}>
              {saving ? <><i className="fas fa-spinner fa-spin" /> Saving…</> : <><i className="fas fa-check" /> Save Changes</>}
            </button>
            <button type="button" className="mi-btn-cancel" onClick={onClose} disabled={saving}><i className="fas fa-times" /> Cancel</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function QuickDeleteModal({ item, saving, error, onClose, onDelete }) {
  useEff(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  const id = item._id || item.ID;
  return ReactDOM.createPortal(
    <div className="mi-overlay" onClick={onClose}>
      <div className="mi-modal mi-modal-sm" onClick={e => e.stopPropagation()}>
        <div className="mi-modal-header mi-modal-header-danger">
          <h3><i className="fas fa-trash-alt" /> Remove Item</h3>
          <button className="mi-close-btn" onClick={onClose}><i className="fas fa-times" /></button>
        </div>
        <div className="mi-delete-body">
          <div className="mi-delete-icon"><i className="fas fa-exclamation-triangle" /></div>
          <p>Permanently remove:</p>
          <strong>{item.ProductName || item.ItemName}</strong>
          <p className="mi-delete-sub">Room: {item.Room} | UID: {item.uid || item._id}</p>
          {error && <div className="mi-alert mi-alert-error">{error}</div>}
        </div>
        <div className="mi-modal-actions">
          <button className="mi-btn-delete" onClick={() => onDelete(id)} disabled={saving}>
            {saving ? <><i className="fas fa-spinner fa-spin" /> Removing…</> : <><i className="fas fa-trash" /> Yes, Remove</>}
          </button>
          <button className="mi-btn-cancel" onClick={onClose} disabled={saving}><i className="fas fa-times" /> Cancel</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
