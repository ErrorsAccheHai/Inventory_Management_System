// ============================================
// PRODUCT/INVENTORY ITEM MODEL FOR MONGODB
// Stores current state of inventory items
// ============================================
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  // Asset identity
  uid: {
    type: String,
    required: true,
    unique: true, // Barcode/asset tag ID (e.g., UH/SCIS/S-101/Sofa/1)
  },
  SerialNumber: {
    type: Number,
    default: null, // Sequential number for the item
  },
  ProductName: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: '',
  },

  // Classification
  CatID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null,
  },
  CatID_Legacy: {
    type: Number,
    default: null, // For legacy numeric category IDs
  },
  SubcatID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subcategory',
    default: null,
  },
  // Free-text subcategory label (e.g. "Executive", "Wooden", "Cable")
  subCategoryName: {
    type: String,
    default: '',
  },
  BrandID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Brand',
    default: null, // Reference to Brand collection
  },
  BrandID_Legacy: {
    type: Number,
    default: null, // For legacy numeric brand IDs
  },
  BrandName: {
    type: String,
    default: 'NA',
  },
  ModelNumber: {
    type: String,
    default: 'NA',
  },

  // Location - NEW: Reference to Room (not Building/Room strings)
  currentRoomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    default: null, // WHERE the item is NOW
  },
  // Keeping legacy fields for backward compatibility during migration
  Building: {
    type: String,
    default: null,
  },
  Room: {
    type: String,
    default: null,
  },

  // Current state
  Stock: {
    type: Number,
    default: 1,
  },
  minimumStock: {
    type: Number,
    default: 5, // Default minimum stock threshold
  },
  Price: {
    type: Number,
    default: 0,
  },
  Status: {
    type: String,
    default: 'Available', // Flexible status field (Available, Moved to Office, etc.)
  },
  condition: {
    type: String,
    enum: ['new', 'good', 'fair', 'poor'],
    default: 'good',
  },

  // Purchase details (simplified - full details in PurchaseDetails collection)
  Purchase_order_date: {
    type: String,
    default: 'NA',
  },
  Bill_number_date: {
    type: String,
    default: 'NA',
  },
  Supplier: {
    type: String,
    default: 'NA',
  },
  Budget_details: {
    type: String,
    default: 'NA',
  },

  // Metadata
  Remarks: {
    type: String,
    default: '--',
  },
  Data_entered: {
    type: String,
    default: 'API', // User who entered data (e.g., "Yeshwitha/Srinath")
  },
  Data_Confirmed: {
    type: String,
    default: '',
  },
  EnteredByUser: {
    type: String,
    default: '', // Legacy field for user names like "Yeshwitha/Srinath"
  },

  lastModifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null,
  },

  // Verification fields (for asset verification workflow)
  lastVerifiedAt: {
    type: Date,
    default: null,
  },
  verificationDueAt: {
    type: Date,
    default: null,
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null,
  },

  // Audit
  CreationDate: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  collection: 'products'
});

// Virtual field for ID compatibility
productSchema.virtual('ID').get(function() {
  return this._id;
});

// Index for better search performance
// `uid` already has `unique: true` in its field definition; avoid duplicate index declaration
productSchema.index({ currentRoomId: 1 });
productSchema.index({ Status: 1 });
productSchema.index({ ProductName: 'text', BrandName: 'text', Remarks: 'text' });

productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Product', productSchema);
