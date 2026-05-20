import React, { useState, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import QRScanner from '../common/QRScanner';
import '../../styles/ManageInventory.css';

const API = 'http://localhost:3001/api';

function getAuthHeaders() {
    const stored = localStorage.getItem('auth');
    if (stored) {
        try {
            const parsed = JSON.parse(stored);
            if (parsed?.token) {
                return {
                    Authorization: `Bearer ${parsed.token}`,
                    'Content-Type': 'application/json',
                };
            }
        } catch (_) { }
    }
    return { 'Content-Type': 'application/json' };
}

/* ─── Edit Modal ─────────────────────────────────────── */
function EditModal({ item, onClose, onSaved }) {
    const [form, setForm] = useState({
        ProductName: item.ProductName || item.ItemName || '',
        Room: item.Room || '',
        Building: item.Building || '',
        BrandName: item.BrandName || '',
        Stock: item.Stock ?? item.Quantity ?? 1,
        Status: item.Status || 'Available',
        Remarks: item.Remarks || '',
        uid: item.uid || item.UID || '',
        serialNumber: item.serialNumber || item.SerialCode || '',
        modelNumber: item.modelNumber || item.Model || '',
        price: item.price ?? item.Price ?? 0,
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        document.body.classList.add('modal-open');
        return () => document.body.classList.remove('modal-open');
    }, []);

    const id = item._id || item.ID;

    const handleChange = e => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async e => {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const res = await fetch(`${API}/products/${id}`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    name: form.ProductName,
                    room: form.Room,
                    building: form.Building,
                    brand: form.BrandName,
                    stock: Number(form.Stock),
                    status: form.Status,
                    remarks: form.Remarks,
                    serialNumber: form.serialNumber,
                    model: form.modelNumber,
                    price: Number(form.price),
                }),
            });
            const data = await res.json();
            if (data.success) {
                onSaved();
            } else {
                setError(data.error || 'Save failed');
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const modal = (
        <div className="mi-overlay" onClick={onClose}>
            <div className="mi-modal" onClick={e => e.stopPropagation()}>
                <div className="mi-modal-header">
                    <h3><i className="fas fa-edit" /> Edit Inventory Item</h3>
                    <button className="mi-close-btn" onClick={onClose}><i className="fas fa-times" /></button>
                </div>

                {error && <div className="mi-alert mi-alert-error"><i className="fas fa-exclamation-circle" /> {error}</div>}

                <form onSubmit={handleSave} className="mi-edit-form">
                    <div className="mi-form-grid">
                        <div className="mi-field">
                            <label>Product Name *</label>
                            <input name="ProductName" value={form.ProductName} onChange={handleChange} required />
                        </div>
                        <div className="mi-field">
                            <label>Room *</label>
                            <input name="Room" value={form.Room} onChange={handleChange} required />
                        </div>
                        <div className="mi-field">
                            <label>Building</label>
                            <input name="Building" value={form.Building} onChange={handleChange} />
                        </div>
                        <div className="mi-field">
                            <label>Brand</label>
                            <input name="BrandName" value={form.BrandName} onChange={handleChange} />
                        </div>
                        <div className="mi-field">
                            <label>Quantity</label>
                            <input type="number" name="Stock" value={form.Stock} onChange={handleChange} min="0" />
                        </div>
                        <div className="mi-field">
                            <label>Price (₹)</label>
                            <input type="number" name="price" value={form.price} onChange={handleChange} min="0" step="0.01" />
                        </div>
                        <div className="mi-field">
                            <label>Status</label>
                            <select name="Status" value={form.Status} onChange={handleChange}>
                                <option>Available</option>
                                <option>In Use</option>
                                <option>Moved to Office</option>
                                <option>Maintenance</option>
                                <option>Deprecated</option>
                                <option>Not Working</option>
                            </select>
                        </div>
                        <div className="mi-field">
                            <label>Model Number</label>
                            <input name="modelNumber" value={form.modelNumber} onChange={handleChange} />
                        </div>
                        <div className="mi-field">
                            <label>Serial Number</label>
                            <input name="serialNumber" value={form.serialNumber} onChange={handleChange} />
                        </div>
                        <div className="mi-field mi-field-full">
                            <label>Remarks</label>
                            <textarea name="Remarks" value={form.Remarks} onChange={handleChange} rows={2} />
                        </div>
                    </div>

                    <div className="mi-modal-actions">
                        <button type="submit" className="mi-btn-save" disabled={saving}>
                            {saving ? <><i className="fas fa-spinner fa-spin" /> Saving…</> : <><i className="fas fa-check" /> Save Changes</>}
                        </button>
                        <button type="button" className="mi-btn-cancel" onClick={onClose} disabled={saving}>
                            <i className="fas fa-times" /> Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    return ReactDOM.createPortal(modal, document.body);
}

/* ─── Delete Confirm Modal ───────────────────────────── */
function DeleteModal({ item, onClose, onDeleted }) {
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        document.body.classList.add('modal-open');
        return () => document.body.classList.remove('modal-open');
    }, []);

    const handleDelete = async () => {
        setDeleting(true);
        setError('');
        const id = item._id || item.ID;
        try {
            const res = await fetch(`${API}/products/${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders(),
            });
            const data = await res.json();
            if (data.success) {
                onDeleted();
            } else {
                setError(data.error || 'Delete failed');
                setDeleting(false);
            }
        } catch (err) {
            setError(err.message);
            setDeleting(false);
        }
    };

    const modal = (
        <div className="mi-overlay" onClick={onClose}>
            <div className="mi-modal mi-modal-sm" onClick={e => e.stopPropagation()}>
                <div className="mi-modal-header mi-modal-header-danger">
                    <h3><i className="fas fa-trash-alt" /> Remove Item</h3>
                    <button className="mi-close-btn" onClick={onClose}><i className="fas fa-times" /></button>
                </div>
                <div className="mi-delete-body">
                    <div className="mi-delete-icon"><i className="fas fa-exclamation-triangle" /></div>
                    <p>Are you sure you want to permanently remove:</p>
                    <strong>{item.ProductName || item.ItemName}</strong>
                    <p className="mi-delete-sub">Room: {item.Room} &nbsp;|&nbsp; UID: {item.uid || item.UID || item._id}</p>
                    {error && <div className="mi-alert mi-alert-error">{error}</div>}
                </div>
                <div className="mi-modal-actions">
                    <button className="mi-btn-delete" onClick={handleDelete} disabled={deleting}>
                        {deleting ? <><i className="fas fa-spinner fa-spin" /> Removing…</> : <><i className="fas fa-trash" /> Yes, Remove</>}
                    </button>
                    <button className="mi-btn-cancel" onClick={onClose} disabled={deleting}>
                        <i className="fas fa-times" /> Cancel
                    </button>
                </div>
            </div>
        </div>
    );

    return ReactDOM.createPortal(modal, document.body);
}

/* ─── Main ManageInventory Component ─────────────────── */
export default function ManageInventory() {
    const [items, setItems] = useState([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [limit] = useState(20);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Filters
    const [search, setSearch] = useState('');
    const [room, setRoom] = useState('');
    const [brand, setBrand] = useState('');
    const [category, setCategory] = useState('');
    const [status, setStatus] = useState('');

    // Filter options
    const [rooms, setRooms] = useState([]);
    const [brands, setBrands] = useState([]);
    const [categories, setCategories] = useState([]);

    // Modal state
    const [editItem, setEditItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);

    // QR scanner state
    const [showQRScanner, setShowQRScanner] = useState(false);

    // Toast
    const [toast, setToast] = useState('');

    const showToast = msg => {
        setToast(msg);
        setTimeout(() => setToast(''), 3000);
    };

    // Load filter options once
    useEffect(() => {
        const h = getAuthHeaders();
        Promise.all([
            fetch(`${API}/rooms`, { headers: h }).then(r => r.json()),
            fetch(`${API}/brands`, { headers: h }).then(r => r.json()),
            fetch(`${API}/categories`, { headers: h }).then(r => r.json()),
        ]).then(([r, b, c]) => {
            if (r.success) setRooms(r.data || []);
            if (b.success) setBrands(b.data || []);
            if (c.success) setCategories(c.data || []);
        }).catch(() => { });
    }, []);

    const loadItems = useCallback(async (p = 1) => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                page: p, limit,
                ...(search && { search }),
                ...(room && { room }),
                ...(brand && { brand }),
                ...(category && { category }),
                ...(status && { status }),
            });
            const res = await fetch(`${API}/products?${params}`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) {
                setItems(data.data || []);
                setTotal(data.totalCount || data.count || (data.data || []).length);
                setPage(p);
            } else {
                setError(data.error || 'Failed to load');
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [search, room, brand, category, status, limit]);

    useEffect(() => { loadItems(1); }, []);

    const handleSearch = e => {
        e.preventDefault();
        loadItems(1);
    };

    const handleReset = () => {
        setSearch(''); setRoom(''); setBrand(''); setCategory(''); setStatus('');
        setTimeout(() => loadItems(1), 50);
    };

    // Handle QR scan result — parse JSON payload embedded in QR
    const handleQRScan = (rawText) => {
        setShowQRScanner(false);
        try {
            const parsed = JSON.parse(rawText);
            // QR data format: { uid, name, room, building }
            if (parsed.uid) {
                setSearch(parsed.uid);
            } else if (parsed.name) {
                setSearch(parsed.name);
            }
            if (parsed.room) setRoom(parsed.room);
            showToast(`QR scanned: ${parsed.name || parsed.uid || 'item found'}`);
            setTimeout(() => loadItems(1), 100);
        } catch {
            // Plain text UID
            setSearch(rawText.trim());
            showToast('QR scanned — searching…');
            setTimeout(() => loadItems(1), 100);
        }
    };

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return (
        <div className="mi-container">
            {/* Toast */}
            {toast && <div className="mi-toast"><i className="fas fa-check-circle" /> {toast}</div>}

            <div className="mi-header">
                <h2><i className="fas fa-boxes" /> Manage Inventory</h2>
                <p>Search, update, or remove inventory items. Changes take effect immediately.</p>
            </div>

            {/* ── Filter Bar ── */}
            <form className="mi-filters" onSubmit={handleSearch}>
                <div className="mi-filter-grid">
                    <div className="mi-filter-field mi-filter-wide">
                        <label><i className="fas fa-search" /> Search</label>
                        <input
                            type="text"
                            placeholder="Item name, UID, serial…"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="mi-filter-field">
                        <label><i className="fas fa-door-open" /> Room</label>
                        <select value={room} onChange={e => setRoom(e.target.value)}>
                            <option value="">All Rooms</option>
                            {rooms.map(r => (
                                <option key={r._id} value={r.roomNumber}>{r.roomNumber} {r.roomName ? `(${r.roomName})` : ''}</option>
                            ))}
                        </select>
                    </div>
                    <div className="mi-filter-field">
                        <label><i className="fas fa-tag" /> Brand</label>
                        <select value={brand} onChange={e => setBrand(e.target.value)}>
                            <option value="">All Brands</option>
                            {brands.map(b => (
                                <option key={b._id} value={b.BrandName}>{b.BrandName}</option>
                            ))}
                        </select>
                    </div>
                    <div className="mi-filter-field">
                        <label><i className="fas fa-list" /> Category</label>
                        <select value={category} onChange={e => setCategory(e.target.value)}>
                            <option value="">All Categories</option>
                            {categories.map(c => (
                                <option key={c._id} value={c.CategoryName}>{c.CategoryName}</option>
                            ))}
                        </select>
                    </div>
                    <div className="mi-filter-field">
                        <label><i className="fas fa-info-circle" /> Status</label>
                        <select value={status} onChange={e => setStatus(e.target.value)}>
                            <option value="">All Statuses</option>
                            <option>Available</option>
                            <option>In Use</option>
                            <option>Moved to Office</option>
                            <option>Maintenance</option>
                            <option>Deprecated</option>
                            <option>Not Working</option>
                        </select>
                    </div>
                </div>
                <div className="mi-filter-actions">
                    <button type="submit" className="mi-btn-search">
                        <i className="fas fa-search" /> Search
                    </button>
                    <button type="button" className="mi-btn-reset" onClick={handleReset}>
                        <i className="fas fa-redo" /> Reset
                    </button>
                    <button
                        type="button"
                        className="mi-btn-qr"
                        onClick={() => setShowQRScanner(true)}
                        title="Scan QR code to find item"
                    >
                        <i className="fas fa-qrcode" /> Scan QR
                    </button>
                </div>
            </form>

            {/* ── Results Info ── */}
            <div className="mi-results-bar">
                <span>{loading ? 'Loading…' : `${total} item${total !== 1 ? 's' : ''} found`}</span>
                <span>Page {page} of {totalPages}</span>
            </div>

            {error && <div className="mi-alert mi-alert-error"><i className="fas fa-exclamation-circle" /> {error}</div>}

            {/* ── Table ── */}
            <div className="mi-table-wrapper">
                <table className="mi-table">
                    <thead>
                        <tr>
                            <th>UID</th>
                            <th>Item Name</th>
                            <th>Room</th>
                            <th>Brand</th>
                            <th>Qty</th>
                            <th>Status</th>
                            <th>Remarks</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {!loading && items.length === 0 && (
                            <tr><td colSpan={8} className="mi-empty">No items found. Try adjusting your filters.</td></tr>
                        )}
                        {items.map(item => (
                            <tr key={item._id || item.ID}>
                                <td className="mi-uid">{item.uid || item.UID || item._id}</td>
                                <td><strong>{item.ProductName || item.ItemName || 'Unnamed'}</strong></td>
                                <td>{item.Room || '—'}</td>
                                <td>{item.BrandName || 'NA'}</td>
                                <td>{item.Stock ?? item.Quantity ?? '—'}</td>
                                <td>
                                    <span className={`mi-status mi-status-${(item.Status || '').toLowerCase().replace(/\s+/g, '-')}`}>
                                        {item.Status || '—'}
                                    </span>
                                </td>
                                <td className="mi-remarks">{item.Remarks || '—'}</td>
                                <td className="mi-actions-cell">
                                    <button
                                        className="mi-btn-edit"
                                        onClick={() => setEditItem(item)}
                                        title="Edit item"
                                    >
                                        <i className="fas fa-edit" /> Edit
                                    </button>
                                    <button
                                        className="mi-btn-remove"
                                        onClick={() => setDeleteItem(item)}
                                        title="Remove item"
                                    >
                                        <i className="fas fa-trash" /> Remove
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* ── Pagination ── */}
            <div className="mi-pagination">
                <button
                    className="mi-page-btn"
                    disabled={page <= 1 || loading}
                    onClick={() => loadItems(page - 1)}
                >
                    <i className="fas fa-chevron-left" /> Prev
                </button>
                <span className="mi-page-info">Page {page} / {totalPages}</span>
                <button
                    className="mi-page-btn"
                    disabled={page >= totalPages || loading}
                    onClick={() => loadItems(page + 1)}
                >
                    Next <i className="fas fa-chevron-right" />
                </button>
            </div>

            {/* ── Modals ── */}
            {editItem && (
                <EditModal
                    item={editItem}
                    onClose={() => setEditItem(null)}
                    onSaved={() => {
                        setEditItem(null);
                        showToast('Item updated successfully!');
                        loadItems(page);
                    }}
                />
            )}

            {deleteItem && (
                <DeleteModal
                    item={deleteItem}
                    onClose={() => setDeleteItem(null)}
                    onDeleted={() => {
                        setDeleteItem(null);
                        showToast('Item removed from inventory.');
                        loadItems(page);
                    }}
                />
            )}

            {/* QR Scanner Modal */}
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
