// ============================================
// DISPOSAL RECORD MODEL FOR MONGODB
// Tracks condemned/disposed assets
// Used to generate Proforma-1 (General) and Proforma-2 (E-Waste)
// ============================================
const mongoose = require('mongoose');

const disposalRecordSchema = new mongoose.Schema({
  // Reference to the asset being disposed
  inventoryItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },

  // Asset snapshot at time of condemnation (in case asset is deleted later)
  assetName: { type: String, required: true },
  assetDescription: { type: String, default: '' },
  modelNumber: { type: String, default: '' },
  serialNumber: { type: String, default: '' },
  assetUid: { type: String, default: '' },

  // Material nature (for Proforma-1: Steel/Wood/Plastic)
  materialNature: {
    type: String,
    enum: ['steel', 'wood', 'plastic', 'electronic', 'other'],
    default: 'other',
  },

  // Disposal type determines which Proforma to generate
  disposalType: {
    type: String,
    enum: ['general', 'ewaste'],  // general → Proforma-1, ewaste → Proforma-2
    required: true,
  },

  // Reference to stock/asset register
  stockRegisterRef: { type: String, default: '' },  // S.No in register
  stockRegisterPage: { type: String, default: '' },  // Page No.

  // Purchase info (copied from Product at time of disposal)
  purchaseDate: { type: Date, default: null },
  purchaseCost: { type: Number, default: 0 },
  expectedAverageLife: { type: String, default: '' },  // e.g. "5 years"

  // Condemnation details
  dateOfCondemnation: { type: Date, default: Date.now },
  residualValueAfterDepreciation: { type: Number, default: 0 },

  // Budget source (for Proforma-1/2: "Sourced from Budget Head/Project/Examination funds etc.")
  budgetSource: { type: String, default: '' },

  // Location at time of disposal
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    default: null,
  },
  roomNumber: { type: String, default: '' },
  building: { type: String, default: '' },

  // Approval chain
  initiatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null,
  },
  approvedAt: { type: Date, default: null },

  // Status
  status: {
    type: String,
    enum: ['pending', 'approved', 'disposed'],
    default: 'pending',
  },

  notes: { type: String, default: '' },
}, {
  timestamps: true,
  collection: 'disposal_records',
});

disposalRecordSchema.index({ inventoryItemId: 1 });
disposalRecordSchema.index({ disposalType: 1, status: 1 });
disposalRecordSchema.index({ dateOfCondemnation: -1 });

disposalRecordSchema.virtual('ID').get(function () {
  return this._id;
});
disposalRecordSchema.set('toJSON', { virtuals: true });
disposalRecordSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('DisposalRecord', disposalRecordSchema);
