const mongoose = require('mongoose');

const monthlyStockReviewSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
    index: true,
  },
  username: {
    type: String,
    required: true,
    trim: true,
  },
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
    index: true,
  },
  month: {
    type: String,
    required: true,
    match: /^\d{4}-(0[1-9]|1[0-2])$/,
    index: true,
  },
  status: {
    type: String,
    enum: ['working', 'needs_repair', 'dead'],
    required: true,
  },
  remarks: {
    type: String,
    default: '',
    trim: true,
  },
  reviewedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  collection: 'monthly_stock_reviews',
});

monthlyStockReviewSchema.index({ userId: 1, itemId: 1, month: 1 }, { unique: true });

monthlyStockReviewSchema.virtual('id').get(function id() {
  return this._id;
});

monthlyStockReviewSchema.set('toJSON', { virtuals: true });
monthlyStockReviewSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('MonthlyStockReview', monthlyStockReviewSchema);
