const mongoose = require('mongoose');

const REQUEST_CATEGORIES = ['hardware', 'software', 'electronics'];
const REQUEST_STATUSES = ['pending', 'in_progress', 'resolved', 'rejected'];
const REQUEST_PRIORITIES = ['low', 'medium', 'high'];

const requestCommentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const requestRoutingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      enum: REQUEST_CATEGORIES,
      required: true,
      lowercase: true,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
      index: true,
    },
    assignedToUsername: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'pending',
      required: true,
      index: true,
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
      required: true,
    },
    priority: {
      type: String,
      enum: REQUEST_PRIORITIES,
      default: 'medium',
      required: true,
    },
    comments: {
      type: [requestCommentSchema],
      default: [],
    },
    // If created from an ItemRequest, store reference for traceability
    originItemRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ItemRequest',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'requests',
  }
);

requestRoutingSchema.virtual('id').get(function getId() {
  return this._id;
});

requestRoutingSchema.set('toJSON', { virtuals: true });
requestRoutingSchema.set('toObject', { virtuals: true });

requestRoutingSchema.index({ category: 1, status: 1, assignedTo: 1 });

module.exports = {
  RequestRouting: mongoose.model('RequestRouting', requestRoutingSchema),
  REQUEST_CATEGORIES,
  REQUEST_STATUSES,
  REQUEST_PRIORITIES,
};
