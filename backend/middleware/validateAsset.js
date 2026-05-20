// Validation middleware for asset creation
module.exports = (req, res, next) => {
  const { assetType, itemName, quantity, serialNo, assetId } = req.body;
  if (!assetType || !itemName) {
    return res.status(400).json({ error: 'assetType and itemName are required.' });
  }
  if ((assetType === 'consumable' || assetType === 'fixed_bulk') && (!quantity || quantity < 1)) {
    return res.status(400).json({ error: 'Quantity must be at least 1.' });
  }
  if (assetType === 'fixed_trackable') {
    if (!serialNo) {
      return res.status(400).json({ error: 'Serial number is required for trackable assets.' });
    }
  }
  next();
};
