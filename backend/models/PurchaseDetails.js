// ============================================
// PURCHASE DETAILS MODEL FOR MONGODB
// Stores receipt and warranty information
// File references only (not file content)
// ============================================
const mongoose = require('mongoose');

const purchaseDetailsSchema = new mongoose.Schema({
  // Reference to inventory item
  inventoryItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },

  // Purchase info
  purchaseDate: {
    type: Date,
    required: true,
  },
  vendor: {
    type: String,
    default: '',
  },
  amount: {
    type: Number,
    default: 0,
  },
  invoiceNumber: {
    type: String,
    default: '',
  },

  // Warranty info
  warrantyStartDate: {
    type: Date,
    default: null,
  },
  warrantyEndDate: {
    type: Date,
    default: null,
  },
  warrantyType: {
    type: String,
    enum: ['limited', 'full', 'extended', 'none'],
    default: 'limited',
  },
  warrantyProvider: {
    type: String,
    default: '',
  },

  // Receipt file reference (store path/URL only, not file content)
  receiptFilePath: {
    type: String,
    default: null, // e.g., "s3://bucket/receipts/item123.pdf" or "uploads/receipts/item123.pdf"
  },
  receiptFileName: {
    type: String,
    default: null,
  },
  receiptUploadedAt: {
    type: Date,
    default: null,
  },
  receiptUploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null,
  },

  // Warranty document reference
  warrantyDocPath: {
    type: String,
    default: null,
  },
  warrantyDocFileName: {
    type: String,
    default: null,
  },

  // Audit
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  collection: 'purchase_details'
});

// Index for quick lookups by inventory item
purchaseDetailsSchema.index({ inventoryItemId: 1 });
purchaseDetailsSchema.index({ warrantyEndDate: 1 }); // For warranty expiry queries

// Virtual field for ID compatibility
purchaseDetailsSchema.virtual('ID').get(function() {
  return this._id;
});

purchaseDetailsSchema.set('toJSON', { virtuals: true });
purchaseDetailsSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('PurchaseDetails', purchaseDetailsSchema);
