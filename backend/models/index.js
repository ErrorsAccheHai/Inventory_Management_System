// ============================================
// MODELS INDEX FILE
// Central export for all Mongoose models
// ============================================

const Admin = require('./Admin');
const Product = require('./Product');
const Category = require('./Category');
const Brand = require('./Brand');
const Room = require('./Room');
const MovementHistory = require('./MovementHistory');
const PurchaseDetails = require('./PurchaseDetails');
const IssueReport = require('./IssueReport');
const ItemRequest = require('./ItemRequest');
const MonthlyStockReview = require('./MonthlyStockReview');
const Notification = require('./Notification');
const DisposalRecord = require('./DisposalRecord');

module.exports = {
  Admin,
  Product,
  Category,
  Brand,
  Room,
  MovementHistory,
  PurchaseDetails,
  IssueReport,
  ItemRequest,
  MonthlyStockReview,
  Notification,
  DisposalRecord,
};
