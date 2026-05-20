// ============================================
// UPDATED ADMIN (USER) MODEL FOR MONGODB
// Lightweight user store with permissions only
// ============================================
const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema({
  // Authentication
  adminName: {
    type: String,
    default: null,
  },
  username: {
    type: String,
    required: true,
    unique: true,
  },
  email: {
    type: String,
    default: null,
  },
  password: {
    type: String,
    default: null,
  },

  // Permissions & Assignment
  role: {
    type: String,
    enum: ['ADMIN', 'USER'],
    default: 'USER',
  },
  assignedRoomIds: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
    }
  ],

  // Contact
  mobileNumber: {
    type: Number,
    default: null,
  },

  // Status
  status: {
    type: Number,
    default: 1, // 1 = active, 0 = inactive
  },

  // Audit
  adminRegdate: {
    type: Date,
    default: Date.now,
  },
  rooms: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
  collection: 'admins'
});

// Unique index on username
adminSchema.index({ username: 1 }, { unique: true });
adminSchema.index({ email: 1 }, { sparse: true });

// Virtual field to return ID (for compatibility with frontend expecting ID field)
adminSchema.virtual('ID').get(function() {
  return this._id;
});

// Ensure virtuals are included when converting to JSON
adminSchema.set('toJSON', { virtuals: true });
adminSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Admin', adminSchema);
