// ============================================
// BRAND MODEL FOR MONGODB
// Replaces the tblbrand table from MySQL
// ============================================
const mongoose = require('mongoose');

const brandSchema = new mongoose.Schema({
  BrandName: {
    type: String,
    required: true,
    unique: true,
  },
  Status: {
    type: Number,
    default: 1, // 1 = active, 0 = inactive
  },
  CreationDate: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  collection: 'brands'
});

// Virtual field for ID compatibility
brandSchema.virtual('ID').get(function() {
  return this._id;
});

brandSchema.set('toJSON', { virtuals: true });
brandSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Brand', brandSchema);
