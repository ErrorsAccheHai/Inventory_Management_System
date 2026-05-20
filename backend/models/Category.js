// ============================================
// CATEGORY MODEL FOR MONGODB
// Replaces the tblcategory table from MySQL
// ============================================
const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  CategoryName: {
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
  collection: 'categories'
});

// Virtual field for ID compatibility
categorySchema.virtual('ID').get(function() {
  return this._id;
});

categorySchema.set('toJSON', { virtuals: true });
categorySchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Category', categorySchema);
