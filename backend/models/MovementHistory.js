// ============================================
// MOVEMENT HISTORY MODEL FOR MONGODB
// Append-only audit trail of item movements
// Never update or delete - only insert
// ============================================
const mongoose = require('mongoose');

const movementHistorySchema = new mongoose.Schema({
  // Item being moved
  inventoryItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },

  // Movement details
  fromRoomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: true,
  },
  toRoomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: true,
  },

  // Context
  reason: {
    type: String,
    enum: ['maintenance', 'relocation', 'audit', 'user_request', 'repair', 'other'],
    default: 'other',
  },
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

  // Timestamps
  movedAt: {
    type: Date,
    default: Date.now,
  },
  approvedAt: {
    type: Date,
    default: null,
  },

  // Notes
  notes: {
    type: String,
    default: '',
  },

  // This collection uses timestamps for audit purposes
}, {
  timestamps: true,
  collection: 'movement_histories'
});

// Index for fast historical lookups
movementHistorySchema.index({ inventoryItemId: 1, movedAt: -1 });
movementHistorySchema.index({ fromRoomId: 1, toRoomId: 1 });

// Virtual field for ID compatibility
movementHistorySchema.virtual('ID').get(function() {
  return this._id;
});

movementHistorySchema.set('toJSON', { virtuals: true });
movementHistorySchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('MovementHistory', movementHistorySchema);
