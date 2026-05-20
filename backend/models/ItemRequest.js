// ============================================
// ITEM REQUEST MODEL FOR MONGODB
// Replaces the item_requests table from MySQL
// ============================================
const mongoose = require('mongoose');

const itemRequestSchema = new mongoose.Schema({
  // Requester
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
  },
  username: {
    type: String,
    required: true,
  },

  // Request details
  requestType: {
    type: String,
    enum: ['new_item', 'repair', 'replacement', 'removal'],
    default: 'new_item',
  },
  itemName: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: '',
  },
  category: {
    type: String,
    enum: ['hardware', 'software', 'electronics'],
    default: 'hardware',
  },
  justification: {
    type: String,
    default: '',
  },

  // Item reference (if applicable)
  inventoryItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    default: null, // NULL for "new item" requests
  },
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    default: null, // Where the item is needed
  },

  // Workflow state
  status: {
    type: String,
    enum: ['pending', 'submitted', 'reviewed', 'approved', 'rejected', 'in_progress', 'completed'],
    default: 'submitted',
  },

  reviewDecision: {
    type: String,
    enum: ['pending', 'approved', 'discontinued'],
    default: 'pending',
  },

  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null,
  },
  assignedToUsername: {
    type: String,
    default: null,
  },

  // Admin review
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null,
  },
  reviewNotes: {
    type: String,
    default: '',
  },
  reviewRemarks: {
    type: String,
    default: '',
  },
  reviewedByName: {
    type: String,
    default: null,
  },
  reviewedAt: {
    type: Date,
    default: null,
  },

  // Completion tracking
  completedAt: {
    type: Date,
    default: null,
  },
  completionNotes: {
    type: String,
    default: '',
  },

  // Status history (audit trail)
  statusHistory: [
    {
      status: String,
      changedAt: Date,
      changedBy: mongoose.Schema.Types.ObjectId,
    }
  ],

  // Timestamps
  created_at: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  collection: 'item_requests'
});

// Virtual field for ID compatibility
itemRequestSchema.virtual('id').get(function() {
  return this._id;
});

itemRequestSchema.set('toJSON', { virtuals: true });
itemRequestSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('ItemRequest', itemRequestSchema);
