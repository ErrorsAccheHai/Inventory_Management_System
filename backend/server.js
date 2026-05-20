const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
// OLD: const pool = require('./db'); // MySQL connection pool
const db = require('./db'); // MongoDB connection
const { Admin, Product, Category, Brand, IssueReport, ItemRequest, Room, MonthlyStockReview, Notification } = require('./models');
const AssetLog = require('./models/AssetLog');

// Import auth middleware
const { authenticateToken, requireAdmin, requireAuth } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const requestManagementRoutes = require('./routes/requestManagement');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Auth routes
app.use('/api/auth', authRoutes);
app.use('/api/requests', requestManagementRoutes);

const normalizeRoomList = (roomsText = '') =>
  String(roomsText)
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);

const isSystemAdmin = (user) => String(user?.username || '').trim().toLowerCase() === 'admin';

const MAIN_ADMIN_USERNAMES = new Set(['admin', 'main_admin']);
const ISSUE_CATEGORIES = ['hardware', 'software', 'electronics'];
const CATEGORY_TO_ADMIN_USERNAME = {
  hardware: 'hardware_admin',
  software: 'software_admin',
  electronics: 'electronics_admin',
};

const getCategoryForDepartmentAdmin = (username = '') => {
  const normalizedUsername = String(username).trim().toLowerCase();
  if (normalizedUsername === 'hardware_admin') return 'hardware';
  if (normalizedUsername === 'software_admin') return 'software';
  if (normalizedUsername === 'electronics_admin') return 'electronics';
  return null;
};

const isMainAdminUser = (user) => MAIN_ADMIN_USERNAMES.has(String(user?.username || '').trim().toLowerCase());

const normalizeIssueCategory = (category) => String(category || '').trim().toLowerCase();

const getCategoryAssignee = async (category) => {
  const assigneeUsername = CATEGORY_TO_ADMIN_USERNAME[category];
  if (!assigneeUsername) return null;

  const assignee = await Admin.findOne({ UserName: assigneeUsername }).select('_id UserName').lean();
  if (!assignee) return null;

  return {
    id: assignee._id,
    username: assignee.UserName,
  };
};

const parseMonthOrDefault = (month) => {
  if (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return month;
  return new Date().toISOString().slice(0, 7);
};

const isValidEmail = (value = '') => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());

const trySendReminderEmail = async ({ toEmail, toName, month, message }) => {
  try {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const from = process.env.SMTP_FROM || user;

    const normalizedToEmail = String(toEmail || '').trim().toLowerCase();

    if (!normalizedToEmail) {
      return { sent: false, to: null, reason: 'Recipient email missing' };
    }

    if (!isValidEmail(normalizedToEmail)) {
      return { sent: false, to: normalizedToEmail, reason: 'Recipient email is invalid' };
    }

    if (!host || !user || !pass) {
      return { sent: false, to: normalizedToEmail, reason: 'SMTP not configured' };
    }

    // Optional dependency: if nodemailer is not installed, fail gracefully
    // eslint-disable-next-line global-require, import/no-extraneous-dependencies
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: normalizedToEmail,
      subject: `Monthly Stock Review Reminder - ${month}`,
      text: `Dear ${toName || 'User'},\n\n${message}\n\nPlease update your monthly stock review for ${month}.\n\nRegards,\nSCIS Inventory Admin`,
    });

    return { sent: true, to: normalizedToEmail };
  } catch (error) {
    return { sent: false, to: String(toEmail || '').trim().toLowerCase() || null, reason: error.message };
  }
};

// Multer configuration for CSV file upload
const upload = multer({
  dest: 'uploads/',
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'API is running', timestamp: new Date(), database: 'MongoDB' });
});

// ============================================
// AUTH ROUTES
// Now handled by ./routes/auth.js
// ============================================

// Legacy login endpoint (DEPRECATED - use /api/auth/login instead)
// Kept for backward compatibility, but should be removed in production
/*
app.post('/api/login', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ success: false, error: 'Username is required' });
    }

    const connection = await pool.getConnection();
    const [rows] = await connection.query(
      'SELECT ID, AdminName, UserName, Rooms FROM tbladmin WHERE UserName = ? LIMIT 1',
      [username]
    );
    connection.release();

    if (!rows.length) {
      return res.status(401).json({ success: false, error: 'User not found' });
    }

    const userRow = rows[0];
    const role = deriveRole(userRow);

    return res.json({
      success: true,
      user: {
        id: userRow.ID,
        username: userRow.UserName,
        name: userRow.AdminName,
        role,
        rooms: userRow.Rooms || '',
      },
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ success: false, error: 'Login failed', message: error.message });
  }
});
*/

// Legacy login endpoint (DEPRECATED - use /api/auth/login instead)
// Kept for backward compatibility, redirects to new auth endpoint
app.post('/api/login', (req, res) => {
  // This endpoint is deprecated. Please use /api/auth/login
  return res.status(301).json({
    success: false,
    error: 'This endpoint is deprecated. Please use /api/auth/login with username and password.',
    redirectTo: '/api/auth/login'
  });
});

// ============================================
// PRODUCTS ROUTES
// ============================================

// GET all products - OLD MySQL version (commented out):
/*
app.get('/api/products', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.query(`
      SELECT 
        p.*,
        c.CategoryName
      FROM tblproducts p
      LEFT JOIN tblcategory c ON p.CatID = c.ID
    `);
    connection.release();

    res.json({
      success: true,
      data: rows,
      count: rows.length,
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch products',
      message: error.message,
    });
  }
});
*/

// NEW MongoDB version - GET all products
app.get('/api/products', authenticateToken, async (req, res) => {
  try {
    let query = {};

    console.log('📡 GET /api/products - Query params:', req.query);
    console.log('👤 User:', req.user?.username, '| Role:', req.user?.role);

    // Automatic room filtering for non-admin users
    // Admins see everything, users see only their assigned rooms
    let roomsToFilter = null;
    
    if (!isSystemAdmin(req.user)) {
      // User has room-based access
      roomsToFilter = req.user.rooms || '';
      console.log('🔒 Applying room-based filter for user:', roomsToFilter);
    } else {
      console.log('👑 Admin user - no room filtering applied');
    }

    // Apply room filter if user has room restrictions
    if (roomsToFilter && roomsToFilter.trim()) {
      // Parse comma-separated room numbers (e.g., "S-101,S-102,S-103")
      const roomNumbers = roomsToFilter.split(',').map(r => r.trim());
      console.log('👤 Filtering by user rooms:', roomNumbers);
      
      // Try to find Room ObjectIds for these room numbers
      const rooms = await Room.find({ roomNumber: { $in: roomNumbers } });
      const roomIds = rooms.map(r => r._id);
      
      console.log(`🔍 Found ${rooms.length} matching Room documents:`, rooms.map(r => `${r.building}/${r.roomNumber}`));
      
      // Support both currentRoomId (new) and Room (legacy string field)
      // Products can match either field
      if (roomIds.length > 0) {
        query.$or = [
          { currentRoomId: { $in: roomIds } },
          { Room: { $in: roomNumbers } }
        ];
        console.log('🔍 Query will match products with currentRoomId OR Room field');
      } else {
        // No Room documents found, fall back to legacy Room string field only
        console.log('⚠️  No Room documents found, using legacy Room field only');
        query.Room = { $in: roomNumbers };
      }
    }
    
    // Filter by building
    if (req.query.building) {
      query.Building = req.query.building;
    }
    
    // Filter by room number
    if (req.query.room) {
      query.Room = req.query.room;
    }

    console.log('🔎 MongoDB query:', JSON.stringify(query));

    const products = await Product.find(query)
      .populate('CatID', 'CategoryName')
      .lean();

    console.log(`✅ Found ${products.length} products`);

    // Map field names for frontend compatibility
    const formattedProducts = products.map(p => {
      const stock = p.Stock || 0;
      const minStock = p.minimumStock || 5;
      
      const mapped = {
        ...p,
        ID: p._id,
        ItemID: p._id,
        ItemName: p.ProductName || 'Unnamed Item',
        Category: p.CatID?.CategoryName || null,
        CategoryName: p.CatID?.CategoryName || null,
        Brand: p.BrandName || 'N/A',
        Quantity: stock,
        minimumStock: minStock,
        lowStock: stock < 3, // Low stock only when quantity is 1 or 2
        Location: `${p.Building}/${p.Room}`,
      };
      return mapped;
    });

    // Count low stock items for logging
    const lowStockCount = formattedProducts.filter(p => p.lowStock).length;
    console.log(`⚠️  Low stock items: ${lowStockCount} out of ${products.length}`);

    res.json({
      success: true,
      data: formattedProducts,
      count: formattedProducts.length,
      lowStockCount, // Send low stock count to frontend
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch products',
      message: error.message,
    });
  }
});

// GET product by ID - NEW MongoDB version
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
      });
    }

    res.json({
      success: true,
      data: { ...product, ID: product._id },
    });
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch product',
      message: error.message,
    });
  }
});

// ============================================
// ADMINS ROUTES
// ============================================

// GET all admins - NEW MongoDB version
app.get('/api/admins', authenticateToken, requireAdmin, async (req, res) => {
  try {
    console.log('📡 GET /api/admins - User:', req.user?.username, '| Role:', req.user?.role);
    
    const admins = await Admin.find()
      .select('AdminName UserName Email MobileNumber Rooms AdminRegdate Role')
      .lean();

    console.log(`✅ Found ${admins.length} admins`);

    const formattedAdmins = admins.map(a => ({
      ...a,
      ID: a._id,
    }));

    res.json({
      success: true,
      data: formattedAdmins,
      count: formattedAdmins.length,
    });
  } catch (error) {
    console.error('Error fetching admins:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch admins',
      message: error.message,
    });
  }
});

// ============================================
// CREATE / UPDATE / DELETE PRODUCT
// ============================================

// CREATE new product - NEW MongoDB version
app.post('/api/products', authenticateToken, async (req, res) => {
  try {
    const isAdminUser = isSystemAdmin(req.user);

    const {
      building,
      room,
      uid,
      name,
      category,
      subcategory,
      brand,
      model,
      stock,
      price,
      remarks,
    } = req.body;

    if (!building || !room || !uid || !name) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: building, room, uid, name',
      });
    }

    if (!isAdminUser) {
      const allowedRooms = normalizeRoomList(req.user.rooms);
      if (!allowedRooms.includes(String(room).trim())) {
        return res.status(403).json({
          success: false,
          error: 'You can only manage assets in your assigned room(s)',
        });
      }
    }

    const newProduct = new Product({
      Building: building,
      Room: room,
      uid: uid,
      ProductName: name,
      CatID: category || null,
      SubcatID: subcategory || null,
      BrandName: brand || 'NA',
      ModelNumber: model || 'NA',
      Stock: stock != null ? stock : 1,
      Price: price != null ? price : 0,
      Status: 'active',
      Purchase_order_date: 'NA',
      Bill_number_date: 'NA',
      Supplier: 'NA',
      Budget_details: 'NA',
      Remarks: remarks || '--',
      Data_entered: 'API',
      Data_Confirmed: '',
    });

    await newProduct.save();

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      id: newProduct._id,
    });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create product',
      message: error.message,
    });
  }
});

// UPDATE product - NEW MongoDB version
app.put('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    // Only ADMIN or asset's own room USER can update
    const user = req.user;
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    // If not ADMIN, check room access
    if (!isSystemAdmin(user)) {
      // User can only update if asset is in their assigned room(s)
      const userRooms = normalizeRoomList(user.rooms);
      if (!userRooms.includes(product.Room)) {
        return res.status(403).json({ success: false, error: 'Not authorized to update this asset' });
      }
    }

    // Save old data for audit
    const oldData = product.toObject();

    // Update fields
    const {
      name,
      category,
      subcategory,
      brand,
      model,
      stock,
      price,
      remarks,
    } = req.body;

    product.ProductName = name;
    product.CatID = category || null;
    product.SubcatID = subcategory || null;
    product.BrandName = brand || 'NA';
    product.ModelNumber = model || 'NA';
    product.Stock = stock != null ? stock : 1;
    product.Price = price != null ? price : 0;
    product.Remarks = remarks || '--';
    product.lastModifiedBy = user.id || user._id;

    await product.save();

    // Log update in AssetLog
    await AssetLog.create({
      assetId: product._id,
      roomId: product.currentRoomId || null,
      actionType: 'UPDATED',
      performedBy: user.id || user._id,
      oldData,
      newData: product.toObject(),
      timestamp: new Date(),
    });

    res.json({
      success: true,
      message: 'Product updated successfully',
    });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update product',
      message: error.message,
    });
  }
});

// DELETE product - NEW MongoDB version
app.delete('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
      });
    }

    if (!isSystemAdmin(req.user)) {
      const userRooms = normalizeRoomList(req.user.rooms);
      if (!userRooms.includes(product.Room)) {
        return res.status(403).json({
          success: false,
          error: 'You can only manage assets in your assigned room(s)',
        });
      }
    }

    await Product.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete product',
      message: error.message,
    });
  }
});

// ============================================
// STATISTICS
// ============================================

// Get statistics - NEW MongoDB version
app.get('/api/statistics', async (req, res) => {
  try {
    const totalItems = await Product.countDocuments();
    const available = await Product.countDocuments({ Remarks: /available/i });
    const notWorking = await Product.countDocuments({ Remarks: /not working/i });
    const moved = await Product.countDocuments({ Remarks: /moved/i });
    const damaged = await Product.countDocuments({ Remarks: /damaged/i });
    const totalDepartments = (await Product.distinct('Building'))
      .filter((b) => b && String(b).trim() !== '').length;
    const maintenance = notWorking + moved + damaged;
    
    const uniqueCategories = await Product.distinct('CatID');
    const uniqueBrands = await Product.distinct('BrandName');

    res.json({
      success: true,
      data: {
        totalItems,
        available,
        notWorking,
        moved,
        damaged,
        maintenance,
        totalDepartments,
        uniqueCategories: uniqueCategories.filter(c => c).length,
        uniqueBrands: uniqueBrands.filter(b => b && b !== 'NA').length,
      },
    });
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch statistics',
      message: error.message,
    });
  }
});

// Public products list for open quick search (safe read-only fields)
app.get('/api/public/products', async (req, res) => {
  try {
    const { building, floor, room, category, query } = req.query;

    const filters = {};

    if (building) {
      filters.Building = String(building).trim();
    }

    if (room) {
      filters.Room = String(room).trim();
    }

    if (floor) {
      const floorRegex = new RegExp(`^${String(floor).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
      filters.Room = room ? filters.Room : floorRegex;
    }

    if (query) {
      const searchRegex = new RegExp(String(query).trim(), 'i');
      filters.$or = [
        { ProductName: searchRegex },
        { uid: searchRegex },
        { BrandName: searchRegex },
        { Room: searchRegex },
        { Building: searchRegex },
      ];
    }

    let products = await Product.find(filters)
      .populate('CatID', 'CategoryName')
      .select('uid ProductName BrandName ModelNumber Building Room Stock Status Remarks CatID')
      .lean();

    if (category) {
      const categoryFilter = String(category).trim();
      products = products.filter((p) => String(p.CatID?._id || '') === categoryFilter);
    }

    const formattedProducts = products.map((p) => ({
      ...p,
      ID: p._id,
      ItemName: p.ProductName || 'Unnamed Item',
      CategoryName: p.CatID?.CategoryName || null,
      Location: `${p.Building || 'NA'}/${p.Room || 'NA'}`,
    }));

    return res.json({
      success: true,
      data: formattedProducts,
      count: formattedProducts.length,
    });
  } catch (error) {
    console.error('Error fetching public products:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch public products',
      message: error.message,
    });
  }
});

// ============================================
// SEARCH
// ============================================

// Search products - NEW MongoDB version
app.get('/api/products/search', async (req, res) => {
  try {
    const { query } = req.query;

    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Search query is required',
      });
    }

    const searchRegex = new RegExp(query, 'i');
    const products = await Product.find({
      $or: [
        { ProductName: searchRegex },
        { BrandName: searchRegex },
        { Room: searchRegex },
        { Building: searchRegex },
        { uid: searchRegex },
        { Remarks: searchRegex },
      ],
    }).lean();

    const formattedProducts = products.map(p => ({
      ...p,
      ID: p._id,
    }));

    res.json({
      success: true,
      data: formattedProducts,
      count: formattedProducts.length,
    });
  } catch (error) {
    console.error('Error searching products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search products',
      message: error.message,
    });
  }
});

// ============================================
// ISSUE REPORTS
// ============================================

// Report an issue - NEW MongoDB version
app.post('/api/issues', authenticateToken, async (req, res) => {
  try {
    const { itemId, title, description, category } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, error: 'Title is required' });
    }

    const normalizedCategory = normalizeIssueCategory(category);
    if (!ISSUE_CATEGORIES.includes(normalizedCategory)) {
      return res.status(400).json({
        success: false,
        error: 'Issue category is required (hardware, software, electronics)',
      });
    }

    const assignee = await getCategoryAssignee(normalizedCategory);
    if (!assignee) {
      return res.status(400).json({
        success: false,
        error: `No department admin configured for category: ${normalizedCategory}`,
      });
    }

    const newIssue = new IssueReport({
      userId: req.user.id,
      username: req.user.username,
      itemId: itemId || null,
      title,
      description: description || '',
      category: normalizedCategory,
      assignedTo: assignee.id,
      assignedToUsername: assignee.username,
      status: 'open',
      reviewDecision: 'pending',
    });

    await newIssue.save();

    res.status(201).json({
      success: true,
      message: 'Issue reported successfully and routed to department admin',
      routedTo: assignee.username,
    });
  } catch (error) {
    console.error('Error reporting issue:', error);
    res.status(500).json({ success: false, error: 'Failed to report issue', message: error.message });
  }
});

// Get user's issues - NEW MongoDB version
app.get('/api/issues/mine', authenticateToken, async (req, res) => {
  try {
    const issues = await IssueReport.find({
      $or: [
        { userId: req.user.id },
        { username: req.user.username },
      ],
    })
      .sort({ created_at: -1 })
      .lean();

    const formattedIssues = issues.map(i => ({
      ...i,
      id: i._id,
    }));

    res.json({ success: true, data: formattedIssues, count: formattedIssues.length });
  } catch (error) {
    console.error('Error fetching user issues:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch issues', message: error.message });
  }
});

// Get all issues (Admin) - NEW MongoDB version
app.get('/api/issues', authenticateToken, requireAuth, async (req, res) => {
  try {
    const username = String(req.user?.username || '').trim().toLowerCase();
    const departmentCategory = getCategoryForDepartmentAdmin(username);

    let query = {};
    if (isMainAdminUser(req.user)) {
      query = {};
    } else if (departmentCategory) {
      query = { category: departmentCategory };
    } else {
      return res.status(403).json({ success: false, error: 'Review access requires main admin or department admin account' });
    }

    const issues = await IssueReport.find(query)
      .populate('userId', 'AdminName UserName Email')
      .sort({ created_at: -1 })
      .lean();

    const formattedIssues = issues.map(i => ({
      ...i,
      id: i._id,
      generatedBy: i.username || i.userId?.UserName || 'unknown',
      generatedByUsername: i.username || i.userId?.UserName || 'unknown',
      generatedByName: i.userId?.AdminName || null,
    }));

    res.json({ success: true, data: formattedIssues, count: formattedIssues.length });
  } catch (error) {
    console.error('Error fetching all issues:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch issues', message: error.message });
  }
});

// Review issue (Admin)
app.put('/api/issues/:id/review', authenticateToken, requireAuth, async (req, res) => {
  try {
    const { decision, remarks } = req.body;

    if (!['approved', 'discontinued'].includes(decision)) {
      return res.status(400).json({ success: false, error: 'decision must be approved or discontinued' });
    }

    const issue = await IssueReport.findById(req.params.id);

    if (!issue) {
      return res.status(404).json({ success: false, error: 'Issue not found' });
    }

    const username = String(req.user?.username || '').trim().toLowerCase();
    const departmentCategory = getCategoryForDepartmentAdmin(username);

    if (!isMainAdminUser(req.user)) {
      if (!departmentCategory) {
        return res.status(403).json({ success: false, error: 'Only main admin or department admins can review issues' });
      }
      if (String(issue.category || '').toLowerCase() !== departmentCategory) {
        return res.status(403).json({ success: false, error: 'You can review only issues assigned to your department category' });
      }
    }

    const update = {
      reviewDecision: decision,
      reviewRemarks: String(remarks || '').trim(),
      reviewedByName: req.user.username,
      reviewedAt: new Date(),
      status: decision === 'approved' ? 'acknowledged' : 'closed',
    };

    const updatedIssue = await IssueReport.findByIdAndUpdate(req.params.id, update, { new: true });

    return res.json({ success: true, message: 'Issue reviewed successfully', data: updatedIssue });
  } catch (error) {
    console.error('Error reviewing issue:', error);
    return res.status(500).json({ success: false, error: 'Failed to review issue', message: error.message });
  }
});

// ============================================
// ITEM REQUESTS
// ============================================

// Submit item request - NEW MongoDB version
app.post('/api/requests', authenticateToken, async (req, res) => {
  try {
    const { itemName, category, justification } = req.body;
    if (!itemName) {
      return res.status(400).json({ success: false, error: 'Item name is required' });
    }

    const normalizedCategory = normalizeIssueCategory(category);
    if (!ISSUE_CATEGORIES.includes(normalizedCategory)) {
      return res.status(400).json({
        success: false,
        error: 'Request category is required (hardware, software, electronics)',
      });
    }

    const assignee = await getCategoryAssignee(normalizedCategory);
    if (!assignee) {
      return res.status(400).json({
        success: false,
        error: `No department admin configured for category: ${normalizedCategory}`,
      });
    }

    const newRequest = new ItemRequest({
      userId: req.user.id,
      username: req.user.username,
      itemName,
      category: normalizedCategory,
      assignedTo: assignee.id,
      assignedToUsername: assignee.username,
      justification: justification || '',
      status: 'pending',
      reviewDecision: 'pending',
    });

    await newRequest.save();

    res.status(201).json({
      success: true,
      message: 'Request submitted successfully and routed to department admin',
      routedTo: assignee.username,
    });
  } catch (error) {
    console.error('Error submitting request:', error);
    res.status(500).json({ success: false, error: 'Failed to submit request', message: error.message });
  }
});

// Get user's requests - NEW MongoDB version
app.get('/api/requests/mine', authenticateToken, async (req, res) => {
  try {
    const requests = await ItemRequest.find({
      $or: [
        { userId: req.user.id },
        { username: req.user.username },
      ],
    })
      .sort({ created_at: -1 })
      .lean();

    const formattedRequests = requests.map(r => ({
      ...r,
      id: r._id,
    }));

    res.json({ success: true, data: formattedRequests, count: formattedRequests.length });
  } catch (error) {
    console.error('Error fetching user requests:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch requests', message: error.message });
  }
});

// Get all requests (Admin) - NEW MongoDB version
app.get('/api/requests', authenticateToken, requireAuth, async (req, res) => {
  try {
    const username = String(req.user?.username || '').trim().toLowerCase();
    const departmentCategory = getCategoryForDepartmentAdmin(username);

    let query = {};
    if (isMainAdminUser(req.user)) {
      query = {};
    } else if (departmentCategory) {
      query = { category: departmentCategory };
    } else {
      return res.status(403).json({ success: false, error: 'Review access requires main admin or department admin account' });
    }

    const requests = await ItemRequest.find(query)
      .populate('userId', 'AdminName UserName Email')
      .sort({ created_at: -1 })
      .lean();

    const formattedRequests = requests.map(r => ({
      ...r,
      id: r._id,
      generatedBy: r.username || r.userId?.UserName || 'unknown',
      generatedByUsername: r.username || r.userId?.UserName || 'unknown',
      generatedByName: r.userId?.AdminName || null,
    }));

    res.json({ success: true, data: formattedRequests, count: formattedRequests.length });
  } catch (error) {
    console.error('Error fetching all requests:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch requests', message: error.message });
  }
});

// Review item request (Admin)
app.put('/api/requests/:id/review', authenticateToken, requireAuth, async (req, res) => {
  try {
    const { decision, remarks } = req.body;

    if (!['approved', 'discontinued'].includes(decision)) {
      return res.status(400).json({ success: false, error: 'decision must be approved or discontinued' });
    }

    const requestDoc = await ItemRequest.findById(req.params.id);

    if (!requestDoc) {
      return res.status(404).json({ success: false, error: 'Request not found' });
    }

    const username = String(req.user?.username || '').trim().toLowerCase();
    const departmentCategory = getCategoryForDepartmentAdmin(username);

    if (!isMainAdminUser(req.user)) {
      if (!departmentCategory) {
        return res.status(403).json({ success: false, error: 'Only main admin or department admins can review requests' });
      }
      if (String(requestDoc.category || '').toLowerCase() !== departmentCategory) {
        return res.status(403).json({ success: false, error: 'You can review only requests assigned to your department category' });
      }
    }

    const update = {
      reviewDecision: decision,
      reviewNotes: String(remarks || '').trim(),
      reviewRemarks: String(remarks || '').trim(),
      reviewedBy: req.user.id,
      reviewedByName: req.user.username,
      reviewedAt: new Date(),
      status: decision === 'approved' ? 'approved' : 'rejected',
    };

    const updatedRequest = await ItemRequest.findByIdAndUpdate(req.params.id, update, { new: true });

    return res.json({ success: true, message: 'Request reviewed successfully', data: updatedRequest });
  } catch (error) {
    console.error('Error reviewing request:', error);
    return res.status(500).json({ success: false, error: 'Failed to review request', message: error.message });
  }
});

// ============================================
// MONTHLY STOCK REVIEW (USER)
// ============================================

app.get('/api/monthly-reviews/mine', authenticateToken, async (req, res) => {
  try {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const month = req.query.month || currentMonth;

    const reviews = await MonthlyStockReview.find({
      userId: req.user.id,
      month,
    }).lean();

    const formatted = reviews.map((r) => ({
      ...r,
      id: r._id,
    }));

    return res.json({
      success: true,
      month,
      data: formatted,
      count: formatted.length,
    });
  } catch (error) {
    console.error('Error fetching monthly reviews:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch monthly reviews',
      message: error.message,
    });
  }
});

app.post('/api/monthly-reviews/upsert', authenticateToken, async (req, res) => {
  try {
    const { itemId, month, status, remarks } = req.body;

    if (!itemId || !status) {
      return res.status(400).json({
        success: false,
        error: 'itemId and status are required',
      });
    }

    if (!['working', 'needs_repair', 'dead'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'status must be one of: working, needs_repair, dead',
      });
    }

    const reviewMonth = month || new Date().toISOString().slice(0, 7);

    const product = await Product.findById(itemId).select('Room currentRoomId').lean();
    if (!product) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    if (!isSystemAdmin(req.user)) {
      const allowedRooms = normalizeRoomList(req.user.rooms);
      if (product.Room && !allowedRooms.includes(product.Room)) {
        return res.status(403).json({
          success: false,
          error: 'You can review only assets from your assigned rooms',
        });
      }
    }

    const updated = await MonthlyStockReview.findOneAndUpdate(
      {
        userId: req.user.id,
        itemId,
        month: reviewMonth,
      },
      {
        $set: {
          username: req.user.username,
          status,
          remarks: String(remarks || '').trim(),
          reviewedAt: new Date(),
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).lean();

    return res.json({
      success: true,
      message: 'Monthly stock review saved successfully',
      data: { ...updated, id: updated._id },
    });
  } catch (error) {
    console.error('Error saving monthly stock review:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to save monthly stock review',
      message: error.message,
    });
  }
});

app.post('/api/monthly-reviews/bulk-upsert', authenticateToken, async (req, res) => {
  try {
    const { month, reviews } = req.body;

    if (!Array.isArray(reviews) || reviews.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'reviews array is required',
      });
    }

    const reviewMonth = month || new Date().toISOString().slice(0, 7);

    for (const review of reviews) {
      const { itemId, status } = review || {};
      if (!itemId || !status) {
        return res.status(400).json({
          success: false,
          error: 'Each review must include itemId and status',
        });
      }
      if (!['working', 'needs_repair', 'dead'].includes(status)) {
        return res.status(400).json({
          success: false,
          error: 'status must be one of: working, needs_repair, dead',
        });
      }
    }

    const itemIds = reviews.map((r) => r.itemId);
    const products = await Product.find({ _id: { $in: itemIds } }).select('Room').lean();
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    if (!isSystemAdmin(req.user)) {
      const allowedRooms = normalizeRoomList(req.user.rooms);
      for (const itemId of itemIds) {
        const product = productMap.get(String(itemId));
        if (!product) {
          return res.status(404).json({ success: false, error: `Item not found: ${itemId}` });
        }
        if (product.Room && !allowedRooms.includes(product.Room)) {
          return res.status(403).json({
            success: false,
            error: `You can review only assets from your assigned rooms (${product.Room})`,
          });
        }
      }
    }

    const operations = reviews.map((review) => ({
      updateOne: {
        filter: {
          userId: req.user.id,
          itemId: review.itemId,
          month: reviewMonth,
        },
        update: {
          $set: {
            username: req.user.username,
            status: review.status,
            remarks: String(review.remarks || '').trim(),
            reviewedAt: new Date(),
          },
        },
        upsert: true,
      },
    }));

    const result = await MonthlyStockReview.bulkWrite(operations, { ordered: false });

    return res.json({
      success: true,
      message: 'Monthly stock review submitted successfully',
      summary: {
        matched: result.matchedCount || 0,
        modified: result.modifiedCount || 0,
        upserted: result.upsertedCount || 0,
        totalSubmitted: reviews.length,
      },
    });
  } catch (error) {
    console.error('Error saving bulk monthly stock review:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to save bulk monthly stock review',
      message: error.message,
    });
  }
});

// Admin monthly review compliance monitor
app.get('/api/monthly-reviews/compliance', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const month = parseMonthOrDefault(req.query.month);

    const users = await Admin.find({ UserName: { $ne: 'admin' } })
      .select('AdminName UserName Email Rooms')
      .lean();

    const complianceRows = await Promise.all(users.map(async (u) => {
      const roomNumbers = normalizeRoomList(u.Rooms);
      const assignedItems = roomNumbers.length
        ? await Product.countDocuments({ Room: { $in: roomNumbers } })
        : 0;

      const reviewDocs = await MonthlyStockReview.find({ userId: u._id, month })
        .select('itemId reviewedAt status')
        .lean();

      const reviewedItemIds = new Set(reviewDocs.map((r) => String(r.itemId)));
      const reviewedCount = reviewedItemIds.size;
      const pendingCount = Math.max(assignedItems - reviewedCount, 0);

      const needsRepairCount = reviewDocs.filter((r) => r.status === 'needs_repair').length;
      const deadCount = reviewDocs.filter((r) => r.status === 'dead').length;

      const latestReview = reviewDocs
        .map((r) => r.reviewedAt)
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a))[0] || null;

      return {
        userId: u._id,
        username: u.UserName,
        name: u.AdminName || u.UserName,
        email: u.Email || null,
        assignedRooms: roomNumbers,
        assignedItems,
        reviewedCount,
        pendingCount,
        completionPercent: assignedItems > 0 ? Math.round((reviewedCount / assignedItems) * 100) : 0,
        needsRepairCount,
        deadCount,
        lastReviewedAt: latestReview,
      };
    }));

    return res.json({
      success: true,
      month,
      data: complianceRows,
      count: complianceRows.length,
    });
  } catch (error) {
    console.error('Error fetching monthly review compliance:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch compliance report',
      message: error.message,
    });
  }
});

// Admin sends monthly review reminder (notification + optional email)
app.post('/api/monthly-reviews/send-reminder', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { userId, month, message } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }

    const selectedMonth = parseMonthOrDefault(month);
    const targetUser = await Admin.findById(userId).select('UserName AdminName Email').lean();

    if (!targetUser) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const reminderMessage = String(message || `Please update your monthly stock review for ${selectedMonth} immediately.`).trim();

    const notification = await Notification.create({
      userId: targetUser._id,
      username: targetUser.UserName,
      title: `Monthly Review Reminder (${selectedMonth})`,
      message: reminderMessage,
      type: 'monthly_review_reminder',
      month: selectedMonth,
      createdBy: req.user.username,
      read: false,
    });

    const emailResult = await trySendReminderEmail({
      toEmail: targetUser.Email,
      toName: targetUser.AdminName || targetUser.UserName,
      month: selectedMonth,
      message: reminderMessage,
    });

    return res.json({
      success: true,
      message: 'Reminder notification sent',
      recipientEmail: targetUser.Email || null,
      notification: {
        id: notification._id,
        title: notification.title,
      },
      email: emailResult,
    });
  } catch (error) {
    console.error('Error sending monthly review reminder:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to send reminder',
      message: error.message,
    });
  }
});

// User notifications
app.get('/api/notifications/mine', authenticateToken, async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    const formatted = notifications.map((n) => ({ ...n, id: n._id }));
    return res.json({ success: true, data: formatted, count: formatted.length });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch notifications',
      message: error.message,
    });
  }
});

app.post('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await Notification.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { $set: { read: true, readAt: new Date() } },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Notification not found' });
    }

    return res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    console.error('Error updating notification status:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update notification',
      message: error.message,
    });
  }
});

// ============================================
// CATEGORIES
// ============================================

// GET all categories - NEW MongoDB version
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await Category.find({ Status: 1 })
      .select('CategoryName')
      .sort({ CategoryName: 1 })
      .lean();

    const formattedCategories = categories.map(c => ({
      ...c,
      ID: c._id,
    }));

    res.json({
      success: true,
      data: formattedCategories,
      count: formattedCategories.length,
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch categories',
      message: error.message,
    });
  }
});

// ============================================
// BRANDS
// ============================================

// GET all brands - NEW MongoDB version
app.get('/api/brands', async (req, res) => {
  try {
    const brands = await Brand.find({ Status: 1 })
      .select('BrandName')
      .sort({ BrandName: 1 })
      .lean();

    const formattedBrands = brands.map(b => ({
      ...b,
      ID: b._id,
    }));

    res.json({
      success: true,
      data: formattedBrands,
      count: formattedBrands.length,
    });
  } catch (error) {
    console.error('Error fetching brands:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch brands',
      message: error.message,
    });
  }
});

// ============================================
// BUILDINGS, FLOORS, AND ROOMS
// ============================================

// GET all unique buildings
app.get('/api/buildings', async (req, res) => {
  try {
    const buildings = await Product.distinct('Building');
    const filteredBuildings = buildings.filter(b => b && b.trim() !== '').sort();

    res.json({
      success: true,
      data: filteredBuildings,
      count: filteredBuildings.length,
    });
  } catch (error) {
    console.error('Error fetching buildings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch buildings',
      message: error.message,
    });
  }
});

// GET floors for a specific building
app.get('/api/floors', async (req, res) => {
  try {
    const { building } = req.query;
    
    if (!building) {
      return res.status(400).json({
        success: false,
        error: 'Building parameter is required',
      });
    }

    // Extract unique floors from rooms (assuming room format like "F1-101" or "1-101")
    const rooms = await Product.find({ Building: building }).distinct('Room');
    const floors = [...new Set(
      rooms
        .filter(r => r && r.trim() !== '')
        .map(room => {
          // Extract floor from room number (e.g., "1-101" -> "1", "F1-101" -> "F1")
          const match = room.match(/^([A-Za-z]*\d+)/);
          return match ? match[1] : null;
        })
        .filter(f => f !== null)
    )].sort();

    res.json({
      success: true,
      data: floors,
      count: floors.length,
    });
  } catch (error) {
    console.error('Error fetching floors:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch floors',
      message: error.message,
    });
  }
});

// GET all rooms from Room collection (for user management)
app.get('/api/rooms', async (req, res) => {
  try {
    const { building, floor } = req.query;
    
    // If no query params, return all rooms from Room collection
    if (!building && !floor) {
      const rooms = await Room.find({})
        .sort({ building: 1, roomNumber: 1 })
        .select('building roomNumber roomName description capacity status');
      
      return res.json({
        success: true,
        data: rooms,
        count: rooms.length,
      });
    }

    // Legacy behavior: get rooms from Product collection for specific building
    let rooms = await Product.find({ Building: building }).distinct('Room');
    rooms = rooms.filter(r => r && r.trim() !== '');

    if (floor) {
      // Filter rooms by floor
      rooms = rooms.filter(room => {
        const match = room.match(/^([A-Za-z]*\d+)/);
        return match && match[1] === floor;
      });
    }

    rooms.sort();

    res.json({
      success: true,
      data: rooms,
      count: rooms.length,
    });
  } catch (error) {
    console.error('Error fetching rooms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch rooms',
      message: error.message,
    });
  }
});

// ============================================
// BULK IMPORT ROUTES
// ============================================

// Bulk import products from CSV (Admin only)
app.post('/api/products/bulk-import', authenticateToken, requireAdmin, upload.single('csvFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const results = [];
    const errors = [];
    const filePath = req.file.path;

    // Create uploads directory if it doesn't exist
    if (!fs.existsSync('uploads')) {
      fs.mkdirSync('uploads');
    }

    console.log('📂 Processing CSV file:', req.file.originalname);

    // Parse CSV file
    const parser = fs.createReadStream(filePath).pipe(csv());

    for await (const row of parser) {
      try {
        const building = row.Building || row.building;
        const room = row.Room || row.room;

        if (!building || !room) {
          errors.push({
            row: row,
            error: 'Missing building or room information'
          });
          continue;
        }

        // Find or create Room
        let roomDoc = await Room.findOne({
          building: building.trim(),
          roomNumber: room.trim()
        });

        if (!roomDoc) {
          console.log(`🏢 Creating new room: ${building} - ${room}`);
          roomDoc = new Room({
            building: building.trim(),
            roomNumber: room.trim(),
            roomName: `${building.trim()} - ${room.trim()}`,
            status: 1
          });
          await roomDoc.save();
        }

        // Create Product
        const productData = {
          uid: row.ProductID || row.uid,
          SerialNumber: row.SerialNo ? parseInt(row.SerialNo) : null,
          ProductName: row.Name || row.ProductName,
          CatID_Legacy: row.CatID ? parseInt(row.CatID) : null,
          BrandID_Legacy: row.BrandID ? parseInt(row.BrandID) : null,
          BrandName: row.Brand || 'NA',
          ModelNumber: row.Model || 'NA',
          Stock: row.Qty ? parseInt(row.Qty) : 1,
          Status: row.Status || 'Available',
          Building: building.trim(),
          Room: room.trim(),
          currentRoomId: roomDoc._id,  // Link to room document
          EnteredByUser: row.User || row.EnteredByUser || '',
          CreationDate: row.Date ? new Date(row.Date) : new Date(),
          Remarks: row.Remarks || '--',
          Data_entered: row.User || 'CSV Import'
        };

        const product = new Product(productData);
        await product.save();
        results.push({ 
          success: true, 
          uid: product.uid, 
          id: product._id,
          room: roomDoc.roomNumber,
          roomId: roomDoc._id
        });

        console.log(`✅ Imported: ${product.ProductName} → ${building} - ${room}`);

      } catch (error) {
        console.error('❌ Error processing row:', error.message);
        errors.push({
          row: row,
          error: error.message
        });
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    console.log(`\n📊 Import Summary:`);
    console.log(`   ✅ Success: ${results.length} items`);
    console.log(`   ❌ Failed: ${errors.length} items\n`);

    res.json({
      success: true,
      message: `Import completed: ${results.length} items imported, ${errors.length} errors`,
      imported: results.length,
      failed: errors.length,
      errors: errors.slice(0, 10) // Return first 10 errors
    });

  } catch (error) {
    console.error('Bulk import error:', error);
    res.status(500).json({
      success: false,
      error: 'Bulk import failed',
      message: error.message
    });
  }
});

// ============================================
// USER MANAGEMENT ROUTES
// ============================================

// Update user/admin details (including real name and rooms)
app.put('/api/admins/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { adminName, userName, email, mobileNumber, rooms } = req.body;

    const targetUser = await Admin.findById(id).select('UserName');

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (targetUser.UserName?.toLowerCase() === 'admin') {
      return res.status(403).json({
        success: false,
        error: 'System admin account cannot be edited here'
      });
    }

    if (userName && userName.trim().toLowerCase() === 'admin') {
      return res.status(400).json({
        success: false,
        error: 'Username "admin" is reserved for the system admin account'
      });
    }

    const updateData = {};
    if (adminName !== undefined) updateData.AdminName = adminName;
    if (userName !== undefined) updateData.UserName = userName;
    if (email !== undefined) updateData.Email = email;
    if (mobileNumber !== undefined) updateData.MobileNumber = mobileNumber;

    const normalizedRooms = rooms !== undefined
      ? (Array.isArray(rooms)
          ? rooms.join(',')
          : String(rooms || ''))
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean)
      : null;

    if (normalizedRooms !== null) {
      if (normalizedRooms.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Room owners/users must have at least one assigned room'
        });
      }
      updateData.Rooms = normalizedRooms.join(',');
    }

    const updatedAdmin = await Admin.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'User updated successfully',
      data: updatedAdmin
    });

  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update user',
      message: error.message
    });
  }
});

// Create new user/admin (Admin only)
app.post('/api/admins', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { adminName, userName, email, mobileNumber, password, rooms } = req.body;

    if (!userName) {
      return res.status(400).json({
        success: false,
        error: 'Username is required'
      });
    }

    if (userName.trim().toLowerCase() === 'admin') {
      return res.status(400).json({
        success: false,
        error: 'Username "admin" is reserved for the system admin account'
      });
    }

    const normalizedRooms = Array.isArray(rooms)
      ? rooms.map((r) => String(r).trim()).filter(Boolean)
      : String(rooms || '')
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean);

    if (normalizedRooms.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Room owners/users must have at least one assigned room'
      });
    }

    // Check if username already exists
    const existing = await Admin.findOne({ UserName: userName });
    if (existing) {
      return res.status(400).json({
        success: false,
        error: 'Username already exists'
      });
    }

    // Hash password using bcrypt
    const { hashPassword, getDefaultUserPassword } = require('./utils/passwordUtils');
    const hashedPassword = password 
      ? await hashPassword(password) 
      : await hashPassword(getDefaultUserPassword());

    const newAdmin = new Admin({
      AdminName: adminName || userName,
      UserName: userName,
      Email: email || null,
      MobileNumber: mobileNumber || null,
      Password: hashedPassword,
      Role: 'USER',
      Rooms: normalizedRooms.join(',')
    });

    await newAdmin.save();

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: newAdmin
    });

  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create user',
      message: error.message
    });
  }
});

// Delete user/admin (Admin only)
app.delete('/api/admins/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const targetUser = await Admin.findById(id).select('UserName');

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (targetUser.UserName?.toLowerCase() === 'admin') {
      return res.status(403).json({
        success: false,
        error: 'System admin account cannot be deleted'
      });
    }

    const deletedAdmin = await Admin.findByIdAndDelete(id);

    if (!deletedAdmin) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete user',
      message: error.message
    });
  }
});

// Assign rooms to user
app.post('/api/admins/:id/assign-rooms', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { rooms } = req.body; // Array of room numbers or comma-separated string

    if (!rooms) {
      return res.status(400).json({
        success: false,
        error: 'Rooms are required'
      });
    }

    const roomString = Array.isArray(rooms) ? rooms.join(',') : rooms;

    const updatedAdmin = await Admin.findByIdAndUpdate(
      id,
      { Rooms: roomString },
      { new: true }
    );

    if (!updatedAdmin) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Rooms assigned successfully',
      data: updatedAdmin
    });

  } catch (error) {
    console.error('Error assigning rooms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to assign rooms',
      message: error.message
    });
  }
});

// ============================================
// ROOM SETUP ROUTES
// ============================================

// Create rooms from CSV data (extract unique building-room combinations)
app.post('/api/rooms/setup-from-csv', upload.single('csvFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const roomsSet = new Set();
    const filePath = req.file.path;

    // Parse CSV to extract unique rooms
    const parser = fs.createReadStream(filePath).pipe(csv());

    for await (const row of parser) {
      const building = (row.Building || row.building || '').trim();
      const room = (row.Room || row.room || '').trim();
      
      if (building && room) {
        const key = `${building}|||${room}`;
        roomsSet.add(key);
      }
    }

    // Clean up file
    fs.unlinkSync(filePath);

    // Create room documents
    const roomsToCreate = Array.from(roomsSet).map(key => {
      const [building, roomNumber] = key.split('|||');
      return {
        building,
        roomNumber,
        roomName: `${building} - ${roomNumber}`,
        status: 1
      };
    });

    let created = 0;
    let skipped = 0;
    const createdRooms = [];

    for (const roomData of roomsToCreate) {
      try {
        const existing = await Room.findOne({
          building: roomData.building,
          roomNumber: roomData.roomNumber
        });

        if (existing) {
          skipped++;
        } else {
          const newRoom = new Room(roomData);
          await newRoom.save();
          createdRooms.push({
            id: newRoom._id,
            building: newRoom.building,
            roomNumber: newRoom.roomNumber,
            roomName: newRoom.roomName
          });
          created++;
        }
      } catch (error) {
        console.error('Error creating room:', error.message);
      }
    }

    res.json({
      success: true,
      message: `Room setup completed: ${created} rooms created, ${skipped} already existed`,
      created: created,
      skipped: skipped,
      total: roomsToCreate.length,
      rooms: createdRooms
    });

  } catch (error) {
    console.error('Room setup error:', error);
    res.status(500).json({
      success: false,
      error: 'Room setup failed',
      message: error.message
    });
  }
});

// Create a single room manually
app.post('/api/rooms/create', async (req, res) => {
  try {
    const { building, roomNumber, roomName, description } = req.body;

    if (!building || !roomNumber) {
      return res.status(400).json({
        success: false,
        error: 'Building and room number are required'
      });
    }

    // Check if room already exists
    const existing = await Room.findOne({
      building: building.trim(),
      roomNumber: roomNumber.trim()
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        error: 'Room already exists',
        room: existing
      });
    }

    const newRoom = new Room({
      building: building.trim(),
      roomNumber: roomNumber.trim(),
      roomName: roomName || `${building.trim()} - ${roomNumber.trim()}`,
      description: description || '',
      status: 1
    });

    await newRoom.save();

    res.status(201).json({
      success: true,
      message: 'Room created successfully',
      data: newRoom
    });

  } catch (error) {
    console.error('Error creating room:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create room',
      message: error.message
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.path,
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n✓ Server running at http://localhost:${PORT}`);
  console.log(`✓ API Base URL: http://localhost:${PORT}/api`);
  console.log(`✓ Database: MongoDB\n`);
});
