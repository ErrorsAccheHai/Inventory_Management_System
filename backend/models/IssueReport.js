// ============================================
// ISSUE REPORT MODEL FOR MONGODB
// Replaces the issue_reports table from MySQL
// ============================================
const mongoose = require('mongoose');

const issueReportSchema = new mongoose.Schema({
  // Reporter
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    required: true,
  },
  username: {
    type: String,
    required: true,
  },

  // Issue details
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: false,
    default: null,
  },
  title: {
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
    required: true,
    default: 'hardware',
  },
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low'],
    default: 'medium',
  },

  // Workflow
  status: {
    type: String,
    enum: ['open', 'acknowledged', 'in_progress', 'resolved', 'closed'],
    default: 'open',
  },

  // Admin decision workflow
  reviewDecision: {
    type: String,
    enum: ['pending', 'approved', 'discontinued'],
    default: 'pending',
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

  // Resolution
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null, // Admin/technician assigned to fix
  },
  assignedToUsername: {
    type: String,
    default: null,
  },
  resolvedAt: {
    type: Date,
    default: null,
  },
  resolution: {
    type: String,
    default: '',
  },

  // Audit
  created_at: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  collection: 'issue_reports'
});

// Virtual field for ID compatibility
issueReportSchema.virtual('id').get(function() {
  return this._id;
});

issueReportSchema.set('toJSON', { virtuals: true });
issueReportSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('IssueReport', issueReportSchema);
