// ============================================
// ADMIN/PROFILE MANAGEMENT ROUTES
// Handles user profile and asset reports
// ============================================
const express = require('express');
const { Admin, Product, MovementHistory, Room, PurchaseDetails, DisposalRecord } = require('../models');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Build a MongoDB product query based on scope:
 *   scope === 'all'           → no room filter (whole IMS)
 *   scope starts with 'bldg:'  → filter by building  e.g. 'bldg:SCIS'
 *   anything else             → treat as a single room number
 */
function buildRoomQuery(scope) {
  if (!scope || scope === 'all') return {};
  if (scope.startsWith('bldg:')) {
    const building = scope.slice(5);
    return { Building: building };
  }
  return { Room: scope };
}

function buildMovementQuery(scope) {
  if (!scope || scope === 'all') return {};
  if (scope.startsWith('bldg:')) {
    const building = scope.slice(5);
    // MovementHistory stores room numbers; get all rooms in building first
    // We'll handle this async in the route
    return { _building: building };
  }
  return { $or: [{ FromRoom: scope }, { ToRoom: scope }] };
}

function applyDateRange(query, field, startDate, endDate) {
  if (!startDate && !endDate) return;
  query[field] = {};
  if (startDate) query[field].$gte = new Date(startDate);
  if (endDate) query[field].$lte = new Date(new Date(endDate).getTime() + 86400000);
}

function scopeLabel(scope) {
  if (!scope || scope === 'all') return 'Whole IMS';
  if (scope.startsWith('bldg:')) return `Building: ${scope.slice(5)}`;
  return `Room: ${scope}`;
}

// ─── Profile ─────────────────────────────────────────────────────────────────

router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await Admin.findById(req.user.id).select('-Password');
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    return res.json({
      success: true,
      user: {
        _id: user._id,
        AdminName: user.AdminName,
        UserName: user.UserName,
        Email: user.Email,
        MobileNumber: user.MobileNumber,
        Role: user.Role,
        Rooms: user.Rooms,
        AdminRegdate: user.AdminRegdate,
      },
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch profile' });
  }
});

router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { AdminName, Email, MobileNumber } = req.body;
    if (!AdminName || !Email) {
      return res.status(400).json({ success: false, error: 'Name and email are required' });
    }

    const updated = await Admin.findByIdAndUpdate(
      req.user.id,
      { AdminName, Email, MobileNumber: MobileNumber || null },
      { new: true }
    ).select('-Password');

    if (!updated) return res.status(404).json({ success: false, error: 'User not found' });

    return res.json({ success: true, message: 'Profile updated successfully', user: updated });
  } catch (error) {
    console.error('Error updating profile:', error);
    return res.status(500).json({ success: false, error: 'Failed to update profile' });
  }
});

// ─── Rooms list ──────────────────────────────────────────────────────────────

router.get('/rooms', authenticateToken, async (req, res) => {
  try {
    // Try Room collection first
    let rooms = await Room.find({ status: { $ne: 0 } })
      .select('_id building roomNumber roomName')
      .sort({ building: 1, roomNumber: 1 })
      .lean();

    // If Room collection is empty, derive rooms from Product collection
    if (rooms.length === 0) {
      const products = await Product.find({}, 'Building Room').lean();
      const seen = new Set();
      rooms = [];
      for (const p of products) {
        const key = `${p.Building || ''}||${p.Room || ''}`;
        if (!seen.has(key) && p.Room) {
          seen.add(key);
          rooms.push({ building: p.Building || '', roomNumber: p.Room, roomName: p.Room });
        }
      }
      rooms.sort((a, b) =>
        `${a.building}${a.roomNumber}`.localeCompare(`${b.building}${b.roomNumber}`)
      );
    }

    return res.json({ success: true, rooms, count: rooms.length });
  } catch (error) {
    console.error('Error fetching rooms:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch rooms' });
  }
});

// ─── Report: GFR-22 — Register of Fixed Assets ───────────────────────────────
// Triggered when: admin adds a new fixed asset (computer, AC, projector, table, etc.)
// Fields match GFR-22 form: Date | Particulars of Asset | Supplier Name | Bill No & Date | Cost | Location | Remarks

router.post('/reports/fixed-assets', authenticateToken, async (req, res) => {
  try {
    const { room: scope, startDate, endDate } = req.body;
    if (!scope) return res.status(400).json({ success: false, error: 'Scope (room/building/all) is required' });

    const query = buildRoomQuery(scope);
    // Use CreationDate (actual Date field) for filtering — Purchase_order_date is a string
    applyDateRange(query, 'CreationDate', startDate, endDate);

    const items = await Product.find(query)
      .select('uid SerialNumber ProductName BrandName ModelNumber Room Building condition Price Purchase_order_date Bill_number_date Supplier Budget_details Remarks CreationDate')
      .sort({ SerialNumber: 1, CreationDate: 1 })
      .lean();

    // Enrich with PurchaseDetails where available
    const itemIds = items.map((i) => i._id);
    const purchaseMap = {};
    if (itemIds.length > 0) {
      const purchases = await PurchaseDetails.find({ inventoryItemId: { $in: itemIds } })
        .select('inventoryItemId purchaseDate vendor invoiceNumber amount')
        .lean();
      purchases.forEach((p) => { purchaseMap[String(p.inventoryItemId)] = p; });
    }

    // Helper: treat 'NA', '--', '', null, undefined as missing
    const val = (v) => (!v || v === 'NA' || v === '--' || v === 'N/A') ? null : String(v).trim();

    const summary = {
      'Total Fixed Assets': items.length,
      'New/Good Condition': items.filter((i) => i.condition === 'good' || i.condition === 'new').length,
      'Fair/Poor Condition': items.filter((i) => i.condition === 'poor' || i.condition === 'fair').length,
      'Total Value': `Rs. ${items.reduce((s, i) => s + (i.Price || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    };

    return res.json({
      success: true,
      formTitle: 'GFR-22 — Register of Fixed Assets',
      formRule: 'See Rule 211(ii)(a)',
      room: scopeLabel(scope),
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Records',
      items: items.map((i, idx) => {
        const pd = purchaseMap[String(i._id)];
        // Build particulars: Name + Brand (if not NA) + Model (if not NA)
        const parts = [
          i.ProductName,
          val(i.BrandName),
          val(i.ModelNumber),
        ].filter(Boolean);

        // Date: prefer PurchaseDetails.purchaseDate, then Purchase_order_date string, then CreationDate
        let dateStr = '-';
        if (pd?.purchaseDate) {
          dateStr = new Date(pd.purchaseDate).toLocaleDateString('en-IN');
        } else if (val(i.Purchase_order_date)) {
          dateStr = i.Purchase_order_date;
        } else if (i.CreationDate) {
          dateStr = new Date(i.CreationDate).toLocaleDateString('en-IN');
        }

        return {
          sNo: i.SerialNumber || (idx + 1),
          date: dateStr,
          particularsOfAsset: parts.join(' — ') || '-',
          supplierName: pd?.vendor || val(i.Supplier) || '-',
          billNoAndDate: pd?.invoiceNumber || val(i.Bill_number_date) || '-',
          costOfAsset: pd?.amount || i.Price || 0,
          locationOfAsset: [val(i.Building), val(i.Room)].filter(Boolean).join('/') || '-',
          remarks: val(i.Remarks) || i.condition || '-',
        };
      }),
      summary,
    });
  } catch (error) {
    console.error('Error generating GFR-22 report:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

// ─── Report: GFR-23 — Consumables Stock Register ─────────────────────────────
// Triggered from: Stock Management module (stationery, chemicals, wires, spare parts)
// Fields: Date | Particulars | Supplier Invoice No & Date | Receipt | Issue Voucher No | Issue | Balance | Unit Price

router.post('/reports/obsolete-declaration', authenticateToken, async (req, res) => {
  try {
    const { room: scope, startDate, endDate } = req.body;
    if (!scope) return res.status(400).json({ success: false, error: 'Scope is required' });

    const query = buildRoomQuery(scope);
    applyDateRange(query, 'CreationDate', startDate, endDate);

    // Fetch all items in scope, populate category name
    const allItems = await Product.find(query)
      .populate('CatID', 'CatName')
      .select('SerialNumber ProductName BrandName Stock minimumStock Price Supplier Bill_number_date Purchase_order_date Room Building CatID CreationDate')
      .sort({ SerialNumber: 1 })
      .lean();

    const val = (v) => (!v || v === 'NA' || v === '--' || v === 'N/A') ? null : String(v).trim();

    // Consumables: items with Stock > 1 OR category/name matches consumable keywords
    const consumableKeywords = ['stationery', 'consumable', 'chemical', 'spare', 'wire', 'cable', 'toner', 'paper', 'ink', 'battery', 'pen', 'pencil', 'eraser', 'staple'];
    const items = allItems.filter((i) => {
      const catName = (i.CatID?.CatName || '').toLowerCase();
      const productName = (i.ProductName || '').toLowerCase();
      const isConsumable = consumableKeywords.some((k) => catName.includes(k) || productName.includes(k));
      const isBulk = (i.Stock || 0) > 1;
      return isConsumable || isBulk;
    });

    const summary = {
      'Total Consumable Items': items.length,
      'Total Stock Units': items.reduce((s, i) => s + (i.Stock || 0), 0),
      'Low Stock Items': items.filter((i) => (i.Stock || 0) <= (i.minimumStock || 5)).length,
      'Total Value': `Rs. ${items.reduce((s, i) => s + ((i.Price || 0) * (i.Stock || 0)), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    };

    return res.json({
      success: true,
      formTitle: 'GFR-23 — Stock Register of Consumables',
      formRule: 'See Rule 211(ii)(b)',
      room: scopeLabel(scope),
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Records',
      items: items.map((i, idx) => ({
        sNo: i.SerialNumber || (idx + 1),
        date: val(i.Purchase_order_date) || (i.CreationDate ? new Date(i.CreationDate).toLocaleDateString('en-IN') : '-'),
        particulars: i.ProductName || '-',
        supplierInvoiceNoAndDate: val(i.Bill_number_date) || '-',
        receipt: i.Stock || 0,
        issueVoucherNo: '-',
        issue: 0,
        balance: i.Stock || 0,
        unitPrice: i.Price || 0,
      })),
      summary,
    });
  } catch (error) {
    console.error('Error generating GFR-23 report:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

// ─── Report: Proforma-3 — Declaration of Assets as Obsolete / Unserviceable ──
// Used when: asset is still in inventory but no longer functional
// NOT the same as Proforma-1/2 (those are for formal condemnation/disposal)
// Proforma-3 is the FIRST step — declaring an asset unserviceable before formal disposal
// Fields: S.No | Asset ID | Name of Asset | Invoice No & Date | Value | Status | Surrender Date

router.post('/reports/proforma3', authenticateToken, async (req, res) => {
  try {
    const { room: scope, startDate, endDate } = req.body;
    if (!scope) return res.status(400).json({ success: false, error: 'Scope is required' });

    const val = (v) => (!v || v === 'NA' || v === '--' || v === 'N/A') ? null : String(v).trim();

    // Proforma-3 selects assets that are:
    // 1. condition = 'poor' OR 'fair'  (physically degraded)
    // 2. OR Status contains keywords: not working, damaged, obsolete, unserviceable, broken, faulty
    const obsoleteStatusKeywords = ['not working', 'damaged', 'obsolete', 'unserviceable', 'broken', 'faulty', 'condemned', 'defective', 'out of order'];

    const query = buildRoomQuery(scope);
    applyDateRange(query, 'updatedAt', startDate, endDate);

    const allItems = await Product.find(query)
      .select('uid SerialNumber ProductName BrandName ModelNumber condition Status Price Bill_number_date Purchase_order_date Room Building Remarks updatedAt CreationDate')
      .sort({ SerialNumber: 1 })
      .lean();

    const items = allItems.filter((i) => {
      const isPoorCondition = i.condition === 'poor' || i.condition === 'fair';
      const statusLower = (i.Status || '').toLowerCase();
      const isObsoleteStatus = obsoleteStatusKeywords.some((k) => statusLower.includes(k));
      return isPoorCondition || isObsoleteStatus;
    });

    const summary = {
      'Total Obsolete/Unserviceable Assets': items.length,
      'Poor Condition': items.filter((i) => i.condition === 'poor').length,
      'Fair Condition': items.filter((i) => i.condition === 'fair').length,
      'Not Working / Damaged': items.filter((i) => {
        const s = (i.Status || '').toLowerCase();
        return s.includes('not working') || s.includes('damaged') || s.includes('broken');
      }).length,
      'Total Value': `Rs. ${items.reduce((s, i) => s + (i.Price || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    };

    return res.json({
      success: true,
      formTitle: 'Proforma-3 — Declaration of Assets as Obsolete / Unserviceable',
      formNote: 'Assets declared unserviceable — pending formal condemnation (Proforma-1) or e-waste disposal (Proforma-2)',
      room: scopeLabel(scope),
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Records',
      items: items.map((i, idx) => ({
        sNo: i.SerialNumber || (idx + 1),
        assetId: i.uid || '-',
        assetName: [i.ProductName, val(i.BrandName), val(i.ModelNumber)].filter(Boolean).join(' — '),
        invoiceNoDate: val(i.Bill_number_date) || '-',
        valueOfAsset: i.Price || 0,
        statusOfAsset: i.Status && i.Status !== '--' ? i.Status : (i.condition || '-'),
        // Surrender date: only if status explicitly mentions surrender/estate
        surrenderDate: (i.Status || '').toLowerCase().includes('surrender') || (i.Status || '').toLowerCase().includes('estate')
          ? (i.updatedAt ? new Date(i.updatedAt).toLocaleDateString('en-IN') : '-')
          : '-',
      })),
      summary,
    });
  } catch (error) {
    console.error('Error generating Proforma-3 report:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

// ─── Report: Proforma-1 — Condemned General Assets (Disposal/Scrap) ──────────
// Triggered from: Disposal module when furniture/equipment/plant/machinery is condemned
// Fields: S.No | Full Description | Nature of Material | Stock Register Ref | Purchase Date | Cost | Expected Life | Date of Condemnation | Residual Value | Budget Source

router.post('/reports/consumables-stock', authenticateToken, async (req, res) => {
  try {
    const { room: scope, startDate, endDate } = req.body;
    if (!scope) return res.status(400).json({ success: false, error: 'Scope is required' });

    // Proforma-1: assets condemned as general scrap (non-electronic)
    // Pull from DisposalRecord where disposalType = 'general'
    // Also include products with condition='poor' that haven't been formally disposed yet
    const disposalQuery = { disposalType: 'general' };
    if (startDate || endDate) {
      disposalQuery.dateOfCondemnation = {};
      if (startDate) disposalQuery.dateOfCondemnation.$gte = new Date(startDate);
      if (endDate) disposalQuery.dateOfCondemnation.$lte = new Date(new Date(endDate).getTime() + 86400000);
    }
    if (scope !== 'all' && !scope.startsWith('bldg:')) {
      disposalQuery.roomNumber = scope;
    } else if (scope.startsWith('bldg:')) {
      disposalQuery.building = scope.slice(5);
    }

    const disposalRecords = await DisposalRecord.find(disposalQuery)
      .populate('initiatedBy', 'AdminName')
      .populate('approvedBy', 'AdminName')
      .lean();

    // Also pull products with poor condition as candidates (not yet formally disposed)
    const productQuery = { ...buildRoomQuery(scope), condition: 'poor' };
    const poorProducts = await Product.find(productQuery)
      .select('uid ProductName BrandName ModelNumber condition Price Purchase_order_date Room Building Remarks')
      .lean();

    const summary = {
      'Formally Condemned': disposalRecords.length,
      'Pending Condemnation (Poor Condition)': poorProducts.length,
      'Total Scrap Value': `Rs. ${disposalRecords.reduce((s, r) => s + (r.residualValueAfterDepreciation || 0), 0).toFixed(2)}`,
    };

    // Merge: formal records first, then poor-condition candidates
    const formalItems = disposalRecords.map((r, idx) => ({
      sNo: idx + 1,
      fullDescription: `${r.assetName}${r.assetDescription ? ' — ' + r.assetDescription : ''}`,
      natureOfMaterial: r.materialNature || 'other',
      stockRegisterRef: r.stockRegisterRef || '-',
      stockRegisterPage: r.stockRegisterPage || '-',
      purchaseDate: r.purchaseDate ? new Date(r.purchaseDate).toLocaleDateString('en-IN') : '-',
      purchaseCost: r.purchaseCost || 0,
      expectedAverageLife: r.expectedAverageLife || '-',
      dateOfCondemnation: r.dateOfCondemnation ? new Date(r.dateOfCondemnation).toLocaleDateString('en-IN') : '-',
      residualValue: r.residualValueAfterDepreciation || 0,
      budgetSource: r.budgetSource || '-',
      status: r.status,
      source: 'formal',
    }));

    const candidateItems = poorProducts.map((p, idx) => ({
      sNo: formalItems.length + idx + 1,
      fullDescription: `${p.ProductName}${p.BrandName !== 'NA' ? ' (' + p.BrandName + ')' : ''}`,
      natureOfMaterial: 'other',
      stockRegisterRef: p.uid || '-',
      stockRegisterPage: '-',
      purchaseDate: p.Purchase_order_date || '-',
      purchaseCost: p.Price || 0,
      expectedAverageLife: '-',
      dateOfCondemnation: '-',
      residualValue: 0,
      budgetSource: '-',
      status: 'candidate',
      source: 'candidate',
    }));

    return res.json({
      success: true,
      formTitle: 'Proforma-1 — Condemned General Assets (Disposal as Scrap)',
      formNote: 'General/Fixed Assets: Furniture, Equipment, Plant, Machinery, Fixtures',
      room: scopeLabel(scope),
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Records',
      items: [...formalItems, ...candidateItems],
      summary,
    });
  } catch (error) {
    console.error('Error generating Proforma-1 report:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

// ─── Report: Proforma-2 — E-Waste Disposal ───────────────────────────────────
// Triggered from: E-Waste module when electronics (computers, monitors, routers, CPUs) are disposed
// Fields: S.No | Full Description | Stock Register Ref | Purchase Date | Cost | Expected Life | Date of Condemnation | Residual Value | Budget Source

router.post('/reports/stock-register', authenticateToken, async (req, res) => {
  try {
    const { room: scope, startDate, endDate } = req.body;
    if (!scope) return res.status(400).json({ success: false, error: 'Scope is required' });

    // Proforma-2: electronic assets condemned for e-waste disposal
    const disposalQuery = { disposalType: 'ewaste' };
    if (startDate || endDate) {
      disposalQuery.dateOfCondemnation = {};
      if (startDate) disposalQuery.dateOfCondemnation.$gte = new Date(startDate);
      if (endDate) disposalQuery.dateOfCondemnation.$lte = new Date(new Date(endDate).getTime() + 86400000);
    }
    if (scope !== 'all' && !scope.startsWith('bldg:')) {
      disposalQuery.roomNumber = scope;
    } else if (scope.startsWith('bldg:')) {
      disposalQuery.building = scope.slice(5);
    }

    const disposalRecords = await DisposalRecord.find(disposalQuery)
      .populate('initiatedBy', 'AdminName')
      .populate('approvedBy', 'AdminName')
      .lean();

    // Also pull electronic products with poor condition as e-waste candidates
    const ewasteKeywords = ['computer', 'laptop', 'monitor', 'cpu', 'router', 'switch', 'printer', 'scanner', 'projector', 'ups', 'server', 'keyboard', 'mouse'];
    const productQuery = { ...buildRoomQuery(scope), condition: { $in: ['poor', 'fair'] } };
    const electronicProducts = await Product.find(productQuery)
      .select('uid ProductName BrandName ModelNumber condition Price Purchase_order_date Room Building')
      .lean();

    const ewasteProducts = electronicProducts.filter((p) => {
      const name = (p.ProductName || '').toLowerCase();
      return ewasteKeywords.some((k) => name.includes(k));
    });

    const summary = {
      'Formally Condemned (E-Waste)': disposalRecords.length,
      'E-Waste Candidates': ewasteProducts.length,
      'Total Scrap Value': `Rs. ${disposalRecords.reduce((s, r) => s + (r.residualValueAfterDepreciation || 0), 0).toFixed(2)}`,
    };

    const formalItems = disposalRecords.map((r, idx) => ({
      sNo: idx + 1,
      fullDescription: `${r.assetName}${r.modelNumber ? ' — ' + r.modelNumber : ''}${r.serialNumber ? ' (S/N: ' + r.serialNumber + ')' : ''}`,
      stockRegisterRef: r.stockRegisterRef || '-',
      stockRegisterPage: r.stockRegisterPage || '-',
      purchaseDate: r.purchaseDate ? new Date(r.purchaseDate).toLocaleDateString('en-IN') : '-',
      purchaseCost: r.purchaseCost || 0,
      expectedAverageLife: r.expectedAverageLife || '-',
      dateOfCondemnation: r.dateOfCondemnation ? new Date(r.dateOfCondemnation).toLocaleDateString('en-IN') : '-',
      residualValue: r.residualValueAfterDepreciation || 0,
      budgetSource: r.budgetSource || '-',
      status: r.status,
      source: 'formal',
    }));

    const candidateItems = ewasteProducts.map((p, idx) => ({
      sNo: formalItems.length + idx + 1,
      fullDescription: `${p.ProductName}${p.BrandName !== 'NA' ? ' — ' + p.BrandName : ''}${p.ModelNumber !== 'NA' ? ' (' + p.ModelNumber + ')' : ''}`,
      stockRegisterRef: p.uid || '-',
      stockRegisterPage: '-',
      purchaseDate: p.Purchase_order_date || '-',
      purchaseCost: p.Price || 0,
      expectedAverageLife: '-',
      dateOfCondemnation: '-',
      residualValue: 0,
      budgetSource: '-',
      status: 'candidate',
      source: 'candidate',
    }));

    return res.json({
      success: true,
      formTitle: 'Proforma-2 — Condemned Items of E-Waste for Disposal as Scrap',
      formNote: 'Electrical & Electronics (E-Waste): Computers, Monitors, Routers, CPUs, etc.',
      room: scopeLabel(scope),
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Records',
      items: [...formalItems, ...candidateItems],
      summary,
    });
  } catch (error) {
    console.error('Error generating Proforma-2 report:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

// ─── Report: Movement / Transfer Register ────────────────────────────────────
// Data source 1: MovementHistory collection (formal transfers recorded via transfer module)
// Data source 2: Product.Status field (legacy — movements recorded as free text in status)
//   e.g. "moved to OCR Lab", "02/03 moved to CMSD", "Project (moved to OCR Lab)"
// Both sources are merged and shown together.

router.post('/reports/movement-history', authenticateToken, async (req, res) => {
  try {
    const { room: scope, startDate, endDate } = req.body;
    if (!scope) return res.status(400).json({ success: false, error: 'Scope is required' });

    const val = (v) => (!v || v === 'NA' || v === '--' || v === 'N/A') ? null : String(v).trim();

    // ── Source 1: MovementHistory collection (formal records) ──────────────
    let roomIds = null;
    if (scope !== 'all') {
      if (scope.startsWith('bldg:')) {
        const building = scope.slice(5);
        const roomDocs = await Room.find({ building }).select('_id').lean();
        roomIds = roomDocs.map((r) => r._id);
      } else {
        const roomDoc = await Room.findOne({ roomNumber: scope }).select('_id').lean();
        roomIds = roomDoc ? [roomDoc._id] : [];
      }
    }

    let formalMovements = [];
    if (roomIds === null || roomIds.length > 0) {
      const movQuery = roomIds
        ? { $or: [{ fromRoomId: { $in: roomIds } }, { toRoomId: { $in: roomIds } }] }
        : {};
      applyDateRange(movQuery, 'movedAt', startDate, endDate);

      formalMovements = await MovementHistory.find(movQuery)
        .populate('inventoryItemId', 'ProductName BrandName uid SerialNumber')
        .populate('fromRoomId', 'roomNumber building')
        .populate('toRoomId', 'roomNumber building')
        .populate('initiatedBy', 'AdminName UserName')
        .populate('approvedBy', 'AdminName UserName')
        .lean();
    }

    // ── Source 2: Products whose Status mentions movement (legacy data) ────
    // Movement keywords found in actual data: "moved to", "shifted to", "transferred to",
    // "handed over", "sent to", "taken to"
    const productQuery = {
      ...buildRoomQuery(scope),
      Status: { $regex: /moved\s+to|shifted\s+to|transferred\s+to|handed\s+over|sent\s+to|taken\s+to/i },
    };
    applyDateRange(productQuery, 'updatedAt', startDate, endDate);

    const movedProducts = await Product.find(productQuery)
      .select('uid SerialNumber ProductName BrandName Status Room Building updatedAt CreationDate')
      .sort({ SerialNumber: 1 })
      .lean();

    // ── Build unified items list ───────────────────────────────────────────
    const formalItems = formalMovements.map((m, idx) => {
      const asset = m.inventoryItemId;
      const fromRoom = m.fromRoomId;
      const toRoom = m.toRoomId;
      return {
        sNo: idx + 1,
        date: m.movedAt ? new Date(m.movedAt).toLocaleDateString('en-IN') : '-',
        assetName: asset
          ? [asset.ProductName, val(asset.BrandName)].filter(Boolean).join(' — ')
          : '-',
        assetUid: asset?.uid || '-',
        fromLocation: fromRoom
          ? [fromRoom.building, fromRoom.roomNumber].filter(Boolean).join('/')
          : '-',
        toLocation: toRoom
          ? [toRoom.building, toRoom.roomNumber].filter(Boolean).join('/')
          : '-',
        reason: m.reason || '-',
        initiatedBy: m.initiatedBy?.AdminName || m.initiatedBy?.UserName || '-',
        approvedBy: m.approvedBy?.AdminName || m.approvedBy?.UserName || 'Pending',
        approvedAt: m.approvedAt ? new Date(m.approvedAt).toLocaleDateString('en-IN') : '-',
        surrenderDate: (m.notes || '').toLowerCase().includes('surrender') || (m.notes || '').toLowerCase().includes('estate')
          ? new Date(m.movedAt).toLocaleDateString('en-IN')
          : '-',
        notes: m.notes || '-',
        source: 'formal',
      };
    });

    // Parse "to location" from the Status string for legacy products
    // e.g. "moved to OCR Lab" → toLocation = "OCR Lab"
    const toLocationRegex = /(?:moved|shifted|transferred|handed over|sent|taken)\s+to\s+(.+)/i;

    const legacyItems = movedProducts.map((p, idx) => {
      const statusStr = p.Status || '';
      const match = statusStr.match(toLocationRegex);
      const toLocation = match ? match[1].replace(/[()]/g, '').trim() : statusStr;
      const fromLocation = [val(p.Building), val(p.Room)].filter(Boolean).join('/') || '-';

      return {
        sNo: formalItems.length + idx + 1,
        date: p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('en-IN') : '-',
        assetName: [p.ProductName, val(p.BrandName)].filter(Boolean).join(' — ') || '-',
        assetUid: p.uid || '-',
        fromLocation,
        toLocation: toLocation || '-',
        reason: 'relocation',
        initiatedBy: '-',
        approvedBy: '-',
        approvedAt: '-',
        surrenderDate: statusStr.toLowerCase().includes('estate') || statusStr.toLowerCase().includes('gad')
          ? new Date(p.updatedAt).toLocaleDateString('en-IN')
          : '-',
        notes: statusStr,
        source: 'legacy',
      };
    });

    const allItems = [...formalItems, ...legacyItems];

    const summary = {
      'Total Movements': allItems.length,
      'Formal Transfer Records': formalItems.length,
      'Legacy Status Records': legacyItems.length,
      'Unique Destinations': [...new Set(allItems.map((i) => i.toLocation).filter((t) => t !== '-'))].length,
    };

    return res.json({
      success: true,
      formTitle: 'Asset Movement / Transfer Register',
      formNote: 'Includes formal transfer records and legacy movement data from asset status field',
      room: scopeLabel(scope),
      period: startDate && endDate ? `${startDate} to ${endDate}` : 'All Records',
      items: allItems,
      summary,
    });
  } catch (error) {
    console.error('Error generating movement history report:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

// ─── Disposal Records — CRUD ──────────────────────────────────────────────────

// List all disposal records (admin only)
router.get('/disposal-records', authenticateToken, async (req, res) => {
  try {
    const { type, status, scope } = req.query;
    const query = {};
    if (type) query.disposalType = type;
    if (status) query.status = status;
    if (scope && scope !== 'all') {
      if (scope.startsWith('bldg:')) query.building = scope.slice(5);
      else query.roomNumber = scope;
    }

    const records = await DisposalRecord.find(query)
      .populate('inventoryItemId', 'ProductName uid')
      .populate('initiatedBy', 'AdminName UserName')
      .populate('approvedBy', 'AdminName UserName')
      .sort({ dateOfCondemnation: -1 })
      .lean();

    return res.json({ success: true, records, count: records.length });
  } catch (error) {
    console.error('Error fetching disposal records:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch disposal records' });
  }
});

// Create a new disposal record (mark asset as condemned)
router.post('/disposal-records', authenticateToken, async (req, res) => {
  try {
    const {
      inventoryItemId, disposalType, materialNature, stockRegisterRef, stockRegisterPage,
      purchaseDate, purchaseCost, expectedAverageLife, dateOfCondemnation,
      residualValueAfterDepreciation, budgetSource, notes,
    } = req.body;

    if (!inventoryItemId || !disposalType) {
      return res.status(400).json({ success: false, error: 'inventoryItemId and disposalType are required' });
    }

    // Fetch asset snapshot
    const asset = await Product.findById(inventoryItemId)
      .populate('currentRoomId', 'roomNumber building')
      .lean();
    if (!asset) return res.status(404).json({ success: false, error: 'Asset not found' });

    const record = await DisposalRecord.create({
      inventoryItemId,
      assetName: asset.ProductName,
      assetDescription: asset.description || '',
      modelNumber: asset.ModelNumber !== 'NA' ? asset.ModelNumber : '',
      serialNumber: String(asset.SerialNumber || ''),
      assetUid: asset.uid || '',
      materialNature: materialNature || 'other',
      disposalType,
      stockRegisterRef: stockRegisterRef || asset.uid || '',
      stockRegisterPage: stockRegisterPage || '',
      purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
      purchaseCost: purchaseCost || asset.Price || 0,
      expectedAverageLife: expectedAverageLife || '',
      dateOfCondemnation: dateOfCondemnation ? new Date(dateOfCondemnation) : new Date(),
      residualValueAfterDepreciation: residualValueAfterDepreciation || 0,
      budgetSource: budgetSource || asset.Budget_details || '',
      roomId: asset.currentRoomId?._id || null,
      roomNumber: asset.currentRoomId?.roomNumber || asset.Room || '',
      building: asset.currentRoomId?.building || asset.Building || '',
      initiatedBy: req.user.id,
      notes: notes || '',
    });

    // Update asset status to reflect condemnation
    await Product.findByIdAndUpdate(inventoryItemId, {
      Status: disposalType === 'ewaste' ? 'E-Waste Condemned' : 'Condemned',
      condition: 'poor',
    });

    return res.status(201).json({ success: true, record, message: 'Disposal record created successfully' });
  } catch (error) {
    console.error('Error creating disposal record:', error);
    return res.status(500).json({ success: false, error: 'Failed to create disposal record' });
  }
});

// Approve a disposal record
router.patch('/disposal-records/:id/approve', authenticateToken, async (req, res) => {
  try {
    const record = await DisposalRecord.findByIdAndUpdate(
      req.params.id,
      { approvedBy: req.user.id, approvedAt: new Date(), status: 'approved' },
      { new: true }
    ).lean();

    if (!record) return res.status(404).json({ success: false, error: 'Record not found' });
    return res.json({ success: true, record, message: 'Disposal record approved' });
  } catch (error) {
    console.error('Error approving disposal record:', error);
    return res.status(500).json({ success: false, error: 'Failed to approve record' });
  }
});

module.exports = router;
