// ============================================
// ADMIN MODEL FOR MONGODB
// Replaces the tbladmin table from MySQL
// Includes authentication with roles (admin/user)
// ============================================
const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema({
  // Note: MongoDB will auto-generate _id, but we keep ID for compatibility
  AdminName: {
    type: String,
    default: null,
  },
  UserName: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  MobileNumber: {
    type: Number,
    default: null,
  },
  Email: {
    type: String,
    default: null,
    trim: true,
    lowercase: true,
  },
  Password: {
    type: String,
    required: true, // Password is now required for authentication
  },
  Role: {
    type: String,
    enum: ['ADMIN', 'USER'],
    default: 'USER',
    required: true,
  },
  AdminRegdate: {
    type: Date,
    default: Date.now,
  },
  Rooms: {
    type: String,
    default: '',
  },
}, {
  timestamps: true, // Adds createdAt and updatedAt
  collection: 'admins' // Collection name in MongoDB
});

// Virtual field to return ID (for compatibility with frontend expecting ID field)
adminSchema.virtual('ID').get(function() {
  return this._id;
});

// Ensure virtuals are included when converting to JSON
adminSchema.set('toJSON', { virtuals: true });
adminSchema.set('toObject', { virtuals: true });

// Index for role-based queries (UserName already indexed via unique: true)
adminSchema.index({ Role: 1 });

module.exports = mongoose.model('Admin', adminSchema);
