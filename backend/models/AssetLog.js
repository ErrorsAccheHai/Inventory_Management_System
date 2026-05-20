// ============================================
// ASSET LOG / AUDIT MODEL FOR MONGODB
// Tracks asset update and verification history
// ============================================
const mongoose = require('mongoose');

const assetLogSchema = new mongoose.Schema({
  assetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    default: null,
  },
  actionType: {
    type: String,
    enum: ['CREATED', 'UPDATED', 'VERIFIED', 'STATUS_CHANGED'],
    required: true,
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
  },
  oldData: {
    type: Object,
    default: {},
  },
  newData: {
    type: Object,
    default: {},
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  collection: 'assetlogs',
});

module.exports = mongoose.model('AssetLog', assetLogSchema);
