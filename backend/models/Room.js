// ============================================
// ROOM MODEL FOR MONGODB
// Stores building/location metadata
// ============================================
const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  // Location hierarchy
  building: {
    type: String,
    required: true,
  },
  roomNumber: {
    type: String,
    required: true,
  },
  roomName: {
    type: String,
    default: '',
  },

  // Metadata
  description: {
    type: String,
    default: '',
  },
  capacity: {
    type: Number,
    default: null,
  },
  status: {
    type: Number,
    default: 1, // 1 = active, 0 = inactive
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
  collection: 'rooms'
});

// Unique compound index for building + roomNumber
roomSchema.index({ building: 1, roomNumber: 1 }, { unique: true });

// Virtual field for ID compatibility
roomSchema.virtual('ID').get(function() {
  return this._id;
});

roomSchema.set('toJSON', { virtuals: true });
roomSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Room', roomSchema);
