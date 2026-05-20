// Unified Asset Schema for Smart University Asset Management System
const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema({
  itemName: { type: String, required: true },
  assetType: { type: String, enum: ['consumable', 'fixed_bulk', 'fixed_trackable'], required: true },

  category: String,
  brand: String,
  model: String,

  quantity: { type: Number, default: 1 },

  serialNo: { type: String, unique: false, sparse: true },
  assetId: { type: String, unique: true, sparse: true },

  supplier: String,
  invoiceNo: String,

  warranty: String,

  room: String,

  purchaseDate: Date,
  cost: Number,

  condition: String,
  status: { type: String, enum: ['active', 'damaged', 'under_repair', 'condemned', 'disposed'], default: 'active' },

  description: String,

  reportCategory: String,

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

assetSchema.index({ itemName: 1, category: 1, room: 1, assetType: 1 }, { unique: false });

module.exports = mongoose.model('Asset', assetSchema);
