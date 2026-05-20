import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import QRCode from 'qrcode';
import '../../styles/AdminForms.css';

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
    } catch (_) {}
  }
  return { 'Content-Type': 'application/json' };
}

const EMPTY_FORM = {
  assetType: '',
  building: '',
  room: '',
  uid: '',
  productName: '',
  catID: '',
  subCategoryName: '',
  brandID: '',
  brandName: 'NA',
  modelNumber: '',
  quantity: 1,
  price: '',
  purchaseOrderDate: '',
  billNumberDate: '',
  supplier: '',
  budgetDetails: '',
  remarks: '',
  status: 'Available',
  enteredBy: '',
};

export default function AddItemForm({ onItemAdded }) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // QR code modal state
  const [barcodeModal, setBarcodeModal] = useState(null); // { uid, productName, room, building }
  const qrCanvasRef = useRef(null);

  useEffect(() => {
    if (barcodeModal && qrCanvasRef.current) {
      // Embed structured data in the QR so scanners get full item info
      const qrData = JSON.stringify({
        uid: barcodeModal.uid,
        name: barcodeModal.productName,
        room: barcodeModal.room,
        building: barcodeModal.building,
      });
      QRCode.toCanvas(qrCanvasRef.current, qrData, {
        width: 220,
        margin: 2,
        color: { dark: '#1a1a2e', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      }).catch(err => console.error('QR generation error:', err));
    }
  }, [barcodeModal]);

  // "Other" mode state
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [catSaving, setCatSaving] = useState(false);
  const [catMsg, setCatMsg] = useState({ type: '', text: '' });

  const [showNewBrand, setShowNewBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [brandSaving, setBrandSaving] = useState(false);
  const [brandMsg, setBrandMsg] = useState({ type: '', text: '' });

  useEffect(() => { fetchClassifications(); }, []);

  useEffect(() => {
    if (formData.building) {
      fetchRoomsByBuilding(formData.building);
    } else {
      setRooms([]);
      setFormData(prev => ({ ...prev, room: '' }));
    }
  }, [formData.building]);

  useEffect(() => {
    if (formData.room && formData.productName) generateNextUid();
  }, [formData.room, formData.productName]);

  const fetchClassifications = async () => {
    try {
      const [buildRes, catRes, brandRes] = await Promise.all([
        fetch('http://localhost:3001/api/buildings'),
        fetch('http://localhost:3001/api/categories'),
        fetch('http://localhost:3001/api/brands'),
      ]);
      const [buildData, catData, brandData] = await Promise.all([
        buildRes.json(), catRes.json(), brandRes.json(),
      ]);
      if (buildData.success) setBuildings(buildData.data);
      if (catData.success) setCategories(catData.data);
      if (brandData.success) setBrands(brandData.data);
    } catch (err) {
      console.error('Error fetching classifications:', err);
    }
  };

  const fetchRoomsByBuilding = async (building) => {
    try {
      const res = await fetch(`http://localhost:3001/api/rooms/by-building/${encodeURIComponent(building)}`);
      const data = await res.json();
      if (data.success && data.data?.length > 0) {
        setRooms(data.data);
      } else {
        const prodRes = await fetch(`http://localhost:3001/api/rooms?building=${encodeURIComponent(building)}`);
        const prodData = await prodRes.json();
        if (prodData.success) {
          const roomList = prodData.data || [];
          setRooms(roomList.map(r => typeof r === 'string' ? { roomNumber: r, roomName: '' } : r));
        }
      }
    } catch (err) {
      console.error('Error fetching rooms:', err);
    }
  };

  const generateNextUid = async () => {
    if (!formData.room || !formData.productName) return;
    try {
      const res = await fetch(`http://localhost:3001/api/products/last-uid/${encodeURIComponent(formData.room)}`);
      const data = await res.json();
      if (data.success) {
        const nameCode = formData.productName.replace(/\s+/g, '').substring(0, 4).toUpperCase();
        setFormData(prev => ({ ...prev, uid: `UH/SCIS/${formData.room}/${nameCode}/${data.nextNumber}` }));
      }
    } catch (err) {
      console.error('Error generating UID:', err);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'catID') {
      if (value === '__other__') {
        setShowNewCategory(true);
        setFormData(prev => ({ ...prev, catID: '' }));
      } else {
        setShowNewCategory(false);
        setFormData(prev => ({ ...prev, catID: value }));
      }
    } else if (name === 'brandID') {
      if (value === '__other__') {
        setShowNewBrand(true);
        setFormData(prev => ({ ...prev, brandID: '', brandName: 'NA' }));
      } else {
        setShowNewBrand(false);
        const selected = brands.find(b => b._id === value);
        setFormData(prev => ({
          ...prev,
          brandID: value,
          brandName: selected ? selected.BrandName : 'NA',
        }));
      }
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  // Save new category to DB and select it
  const handleSaveNewCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) { setCatMsg({ type: 'error', text: 'Please enter a category name.' }); return; }
    setCatSaving(true);
    setCatMsg({ type: '', text: '' });
    try {
      const res = await fetch('http://localhost:3001/api/categories', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ CategoryName: name }),
      });
      const data = await res.json();
      if (data.success) {
        const newCat = data.data;
        setCategories(prev => [...prev, newCat].sort((a, b) => a.CategoryName.localeCompare(b.CategoryName)));
        setFormData(prev => ({ ...prev, catID: newCat._id }));
        setShowNewCategory(false);
        setNewCategoryName('');
        setCatMsg({ type: 'success', text: `Category "${name}" added and selected.` });
        setTimeout(() => setCatMsg({ type: '', text: '' }), 3000);
      } else {
        // Already exists — find it and select it
        if (data.error?.toLowerCase().includes('already')) {
          const existing = categories.find(c => c.CategoryName.toLowerCase() === name.toLowerCase());
          if (existing) {
            setFormData(prev => ({ ...prev, catID: existing._id }));
            setShowNewCategory(false);
            setNewCategoryName('');
            setCatMsg({ type: 'error', text: `"${name}" already exists in the database — it has been selected for you.` });
            setTimeout(() => setCatMsg({ type: '', text: '' }), 4000);
          } else {
            setCatMsg({ type: 'error', text: data.error });
          }
        } else {
          setCatMsg({ type: 'error', text: data.error || 'Failed to add category.' });
        }
      }
    } catch (err) {
      setCatMsg({ type: 'error', text: 'Network error: ' + err.message });
    } finally {
      setCatSaving(false);
    }
  };

  // Save new brand to DB and select it
  const handleSaveNewBrand = async () => {
    const name = newBrandName.trim();
    if (!name) { setBrandMsg({ type: 'error', text: 'Please enter a brand name.' }); return; }
    setBrandSaving(true);
    setBrandMsg({ type: '', text: '' });
    try {
      const res = await fetch('http://localhost:3001/api/brands', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ BrandName: name }),
      });
      const data = await res.json();
      if (data.success) {
        const newBrand = data.data;
        setBrands(prev => [...prev, newBrand].sort((a, b) => a.BrandName.localeCompare(b.BrandName)));
        setFormData(prev => ({ ...prev, brandID: newBrand._id, brandName: newBrand.BrandName }));
        setShowNewBrand(false);
        setNewBrandName('');
        setBrandMsg({ type: 'success', text: `Brand "${name}" added and selected.` });
        setTimeout(() => setBrandMsg({ type: '', text: '' }), 3000);
      } else {
        if (data.error?.toLowerCase().includes('already')) {
          const existing = brands.find(b => b.BrandName.toLowerCase() === name.toLowerCase());
          if (existing) {
            setFormData(prev => ({ ...prev, brandID: existing._id, brandName: existing.BrandName }));
            setShowNewBrand(false);
            setNewBrandName('');
            setBrandMsg({ type: 'error', text: `"${name}" already exists in the database — it has been selected for you.` });
            setTimeout(() => setBrandMsg({ type: '', text: '' }), 4000);
          } else {
            setBrandMsg({ type: 'error', text: data.error });
          }
        } else {
          setBrandMsg({ type: 'error', text: data.error || 'Failed to add brand.' });
        }
      }
    } catch (err) {
      setBrandMsg({ type: 'error', text: 'Network error: ' + err.message });
    } finally {
      setBrandSaving(false);
    }
  };

  const handleReset = () => {
    setFormData(EMPTY_FORM);
    setRooms([]);
    // Note: do NOT clear error/success here — they are cleared at the start of handleSubmit
    // and should persist after a successful add so the user sees the message
    setShowNewCategory(false);
    setNewCategoryName('');
    setCatMsg({ type: '', text: '' });
    setShowNewBrand(false);
    setNewBrandName('');
    setBrandMsg({ type: '', text: '' });
  };

  // Explicit full reset including messages (used by the Reset button)
  const handleFullReset = () => {
    handleReset();
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    if (!formData.building || !formData.room || !formData.productName || !formData.catID) {
      setError('Please fill in all required fields: Building, Room, Product Name, Category');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('http://localhost:3001/api/products', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          building: formData.building,
          room: formData.room,
          uid: formData.uid,
          name: formData.productName,
          category: formData.catID,
          subcategory: formData.subCategoryName || null,
          brand: formData.brandName,
          model: formData.modelNumber || 'NA',
          stock: parseInt(formData.quantity) || 1,
          price: parseFloat(formData.price) || 0,
          purchaseOrderDate: formData.purchaseOrderDate || 'NA',
          billNumberDate: formData.billNumberDate || 'NA',
          supplier: formData.supplier || 'NA',
          budgetDetails: formData.budgetDetails || 'NA',
          remarks: formData.remarks || '--',
          status: formData.status,
          enteredBy: formData.enteredBy,
        }),
      });

      const data = await res.json();
      if (data.success) {
        // Capture uid BEFORE reset clears formData
        const savedUid = formData.uid && formData.uid.trim() ? formData.uid.trim() : (data.uid || 'ITEM-' + Date.now());
        const savedName = formData.productName;
        const savedRoom = formData.room;
        const savedBuilding = formData.building;

        setSuccess('Item added successfully!');
        handleReset();
        if (onItemAdded) onItemAdded();

        // Show barcode modal after reset (uses captured values, not formData)
        setBarcodeModal({
          uid: savedUid,
          productName: savedName,
          room: savedRoom,
          building: savedBuilding,
        });
      } else {
        setError(data.error || data.message || 'Failed to add item');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-item-form-container">
      <div className="form-header">
        <h3><i className="fas fa-plus-circle" /> Add New Inventory Item</h3>
        <p>Fill in all details to register a new asset in the inventory</p>
      </div>

      <form onSubmit={handleSubmit} className="add-item-form">
        <div className="form-section">
          <label htmlFor="assetType">Asset Type <span className="req">*</span></label>
          <select id="assetType" name="assetType" value={formData.assetType} onChange={handleChange} required>
            <option value="">Select Asset Type</option>
            <option value="consumable">Consumable</option>
            <option value="fixed_bulk">Fixed Bulk</option>
            <option value="fixed_trackable">Fixed Trackable</option>
          </select>
        </div>

        {/* ── Section 1: Location ─────────────────── */}
        <div className="form-section">
          <h4><i className="fas fa-map-marker-alt" /> Location</h4>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="building">Building <span className="req">*</span></label>
              <select id="building" name="building" value={formData.building} onChange={handleChange} required>
                <option value="">-- Select Building --</option>
                {buildings.map((b, i) => <option key={i} value={b}>{b}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="room">Room Number <span className="req">*</span></label>
              {rooms.length > 0 ? (
                <select id="room" name="room" value={formData.room} onChange={handleChange} required disabled={!formData.building}>
                  <option value="">-- Select Room --</option>
                  {rooms.map((r, i) => (
                    <option key={i} value={r.roomNumber || r}>
                      {r.roomNumber || r}{r.roomName ? ` (${r.roomName})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input type="text" id="room" name="room" value={formData.room} onChange={handleChange}
                  placeholder="e.g. S-101" required disabled={!formData.building} />
              )}
            </div>
          </div>
        </div>

        {/* UID Field (always visible after Room selection) */}
        <div className="form-section">
          <div className="form-group">
            <label htmlFor="uid">Asset UID</label>
            <input
              type="text"
              id="uid"
              name="uid"
              value={formData.uid}
              readOnly
              style={{ backgroundColor: '#f5f5f5', color: '#333' }}
            />
          </div>
        </div>
        {/* DYNAMIC FIELDS BASED ON ASSET TYPE */}
        {formData.assetType === 'consumable' && (
          <div className="form-section">
            <div className="form-group">
              <label htmlFor="category">Category</label>
              <input type="text" id="category" name="category" value={formData.category} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="quantity">Quantity</label>
              <input type="number" id="quantity" name="quantity" value={formData.quantity} onChange={handleChange} min="1" />
            </div>
            <div className="form-group">
              <label htmlFor="supplier">Supplier</label>
              <input type="text" id="supplier" name="supplier" value={formData.supplier} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="cost">Unit Price</label>
              <input type="number" id="cost" name="cost" value={formData.cost} onChange={handleChange} min="0" />
            </div>
            <div className="form-group">
              <label htmlFor="description">Description</label>
              <input type="text" id="description" name="description" value={formData.description} onChange={handleChange} />
            </div>
          </div>
        )}
        {formData.assetType === 'fixed_bulk' && (
          <div className="form-section">
            <div className="form-group">
              <label htmlFor="quantity">Quantity</label>
              <input type="number" id="quantity" name="quantity" value={formData.quantity} onChange={handleChange} min="1" />
            </div>
            <div className="form-group">
              <label htmlFor="room">Room/Location</label>
              <input type="text" id="room" name="room" value={formData.room} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="description">Material Type</label>
              <input type="text" id="description" name="description" value={formData.description} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="purchaseDate">Purchase Date</label>
              <input type="date" id="purchaseDate" name="purchaseDate" value={formData.purchaseDate} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="supplier">Supplier</label>
              <input type="text" id="supplier" name="supplier" value={formData.supplier} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="cost">Cost</label>
              <input type="number" id="cost" name="cost" value={formData.cost} onChange={handleChange} min="0" />
            </div>
          </div>
        )}
        {formData.assetType === 'fixed_trackable' && (
          <div className="form-section">
            <div className="form-group">
              <label htmlFor="category">Category</label>
              <input type="text" id="category" name="category" value={formData.category} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="brand">Brand</label>
              <input type="text" id="brand" name="brand" value={formData.brand} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="model">Model</label>
              <input type="text" id="model" name="model" value={formData.model} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="serialNo">Serial Number</label>
              <input type="text" id="serialNo" name="serialNo" value={formData.serialNo} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="invoiceNo">Invoice Number</label>
              <input type="text" id="invoiceNo" name="invoiceNo" value={formData.invoiceNo} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="warranty">Warranty</label>
              <input type="text" id="warranty" name="warranty" value={formData.warranty} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="purchaseDate">Purchase Date</label>
              <input type="date" id="purchaseDate" name="purchaseDate" value={formData.purchaseDate} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label htmlFor="cost">Cost</label>
              <input type="number" id="cost" name="cost" value={formData.cost} onChange={handleChange} min="0" />
            </div>
            <div className="form-group">
              <label htmlFor="condition">Condition/Status</label>
              <input type="text" id="condition" name="condition" value={formData.condition} onChange={handleChange} />
            </div>
          </div>
        )}

        {/* ── Section 4: Stock & Pricing ──────────── */}
        <div className="form-section">
          <h4><i className="fas fa-warehouse" /> Stock &amp; Pricing</h4>
          <div className="form-row-3">
            <div className="form-group">
              <label htmlFor="quantity">Stock (units)</label>
              <input type="number" id="quantity" name="quantity" value={formData.quantity}
                onChange={handleChange} min="0" />
            </div>
            <div className="form-group">
              <label htmlFor="price">Price (per unit) ₹</label>
              <input type="number" id="price" name="price" value={formData.price}
                onChange={handleChange} min="0" step="0.01" placeholder="0.00" />
            </div>
            <div className="form-group">
              <label htmlFor="status">Status</label>
              <select id="status" name="status" value={formData.status} onChange={handleChange}>
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Moved to Office">Moved to Office</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Not Working">Not Working</option>
                <option value="Damaged">Damaged</option>
                <option value="Deprecated">Deprecated</option>
              </select>
            </div>
          </div>
        </div>

        {/* ── Section 5: Purchase Info ─────────────── */}
        <div className="form-section">
          <h4><i className="fas fa-file-invoice" /> Purchase Information</h4>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="purchaseOrderDate">Purchase Order Date</label>
              <input type="text" id="purchaseOrderDate" name="purchaseOrderDate" value={formData.purchaseOrderDate}
                onChange={handleChange} placeholder="e.g. 15/03/2022 or NA" />
            </div>
            <div className="form-group">
              <label htmlFor="billNumberDate">Bill Number and Date</label>
              <input type="text" id="billNumberDate" name="billNumberDate" value={formData.billNumberDate}
                onChange={handleChange} placeholder="e.g. INV-001 / 15-03-2022 or NA" />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="supplier">Supplier Details</label>
              <input type="text" id="supplier" name="supplier" value={formData.supplier}
                onChange={handleChange} placeholder="Enter supplier name / details" />
            </div>
            <div className="form-group">
              <label htmlFor="budgetDetails">Budget Details</label>
              <input type="text" id="budgetDetails" name="budgetDetails" value={formData.budgetDetails}
                onChange={handleChange} placeholder="e.g. Plan / Non-Plan / Project" />
            </div>
          </div>
        </div>

        {/* ── Section 6: Additional Info ───────────── */}
        <div className="form-section">
          <h4><i className="fas fa-info-circle" /> Additional Information</h4>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="remarks">Remarks</label>
              <input type="text" id="remarks" name="remarks" value={formData.remarks}
                onChange={handleChange} placeholder="Enter remarks (if any)" />
            </div>
            <div className="form-group">
              <label htmlFor="enteredBy">Data Entered By</label>
              <input type="text" id="enteredBy" name="enteredBy" value={formData.enteredBy}
                onChange={handleChange} placeholder="Your name" />
            </div>
          </div>
        </div>

        {error && <div className="alert alert-error"><i className="fas fa-exclamation-circle" /> {error}</div>}
        {success && <div className="alert alert-success"><i className="fas fa-check-circle" /> {success}</div>}

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <><i className="fas fa-spinner fa-spin" /> Adding...</> : <><i className="fas fa-save" /> Add Item</>}
          </button>
          <button type="button" className="btn-secondary" onClick={handleFullReset} disabled={loading}>
            <i className="fas fa-redo" /> Reset
          </button>
        </div>

      </form>

      {/* ── QR Code Modal ─────────────────────────── */}
      {barcodeModal && ReactDOM.createPortal(
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}
          onClick={() => setBarcodeModal(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, padding: '32px 28px', maxWidth: 380, width: '92%', boxShadow: '0 24px 64px rgba(0,0,0,0.35)', textAlign: 'center' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#e8f8f5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px', fontSize: '1.5rem', color: '#2a9d8f' }}>
                <i className="fas fa-check-circle" />
              </div>
              <h3 style={{ margin: 0, color: '#1a1a2e', fontSize: '1.15rem', fontWeight: 700 }}>Item Added Successfully</h3>
              <p style={{ margin: '6px 0 0', color: '#666', fontSize: '0.85rem' }}>
                Scan the QR code to identify this asset
              </p>
            </div>

            {/* QR Code */}
            <div style={{ background: '#f8fffe', border: '2px solid #e0f5f2', borderRadius: 12, padding: '18px 12px 12px', marginBottom: 18, display: 'inline-block', width: '100%' }}>
              <canvas ref={qrCanvasRef} style={{ display: 'block', margin: '0 auto', borderRadius: 6 }} />
              <p style={{ margin: '10px 0 0', fontSize: '0.72rem', color: '#888', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                {barcodeModal.uid}
              </p>
            </div>

            {/* Item details */}
            <div style={{ background: '#f5f5f5', borderRadius: 8, padding: '10px 14px', marginBottom: 18, textAlign: 'left', fontSize: '0.82rem', color: '#444' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ color: '#888' }}>Item</span>
                <strong style={{ color: '#1a1a2e', maxWidth: '60%', textAlign: 'right' }}>{barcodeModal.productName}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ color: '#888' }}>Building</span>
                <strong style={{ color: '#1a1a2e' }}>{barcodeModal.building}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#888' }}>Room</span>
                <strong style={{ color: '#1a1a2e' }}>{barcodeModal.room}</strong>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                style={{ padding: '9px 18px', background: '#2a9d8f', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}
                onClick={() => {
                  const canvas = qrCanvasRef.current;
                  if (!canvas) return;
                  const a = document.createElement('a');
                  a.download = `QR-${barcodeModal.uid.replace(/\//g, '-')}.png`;
                  a.href = canvas.toDataURL('image/png');
                  a.click();
                }}
              >
                <i className="fas fa-download" /> Download PNG
              </button>
              <button
                style={{ padding: '9px 18px', background: '#f0f0f0', color: '#333', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}
                onClick={() => {
                  const canvas = qrCanvasRef.current;
                  if (!canvas) return;
                  const win = window.open('', '_blank');
                  win.document.write(`
                    <html><head><title>QR - ${barcodeModal.productName}</title>
                    <style>body{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;font-family:sans-serif;background:#fff;}
                    h3{margin:0 0 4px;font-size:1rem;color:#1a1a2e;} p{margin:0 0 12px;font-size:0.8rem;color:#666;}
                    img{border:1px solid #eee;border-radius:8px;}</style></head>
                    <body>
                      <h3>${barcodeModal.productName}</h3>
                      <p>${barcodeModal.building} / ${barcodeModal.room}</p>
                      <img src="${canvas.toDataURL('image/png')}" />
                      <p style="margin-top:10px;font-size:0.7rem;color:#aaa;font-family:monospace">${barcodeModal.uid}</p>
                      <script>window.onload=()=>window.print()<\/script>
                    </body></html>
                  `);
                  win.document.close();
                }}
              >
                <i className="fas fa-print" /> Print
              </button>
              <button
                style={{ padding: '9px 18px', background: '#f0f0f0', color: '#666', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem' }}
                onClick={() => setBarcodeModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}