const Asset = require('../models/Asset');
const generateAssetId = require('../utils/assetIdGenerator');

// Add Asset Controller
exports.addAsset = async (req, res) => {
  try {
    const { assetType, itemName, category, room, serialNo, assetId, quantity = 1, ...rest } = req.body;

    if (assetType === 'consumable' || assetType === 'fixed_bulk') {
      // Check for existing asset
      const existing = await Asset.findOne({ itemName, category, room, assetType });
      if (existing) {
        // Optionally: ask user if they want to update quantity (frontend handles modal)
        existing.quantity += Number(quantity);
        existing.updatedAt = new Date();
        await existing.save();
        return res.json({ message: 'Existing item found. Quantity updated successfully.', asset: existing, duplicate: true });
      }
      // Else, create new
      const asset = new Asset({ ...req.body });
      await asset.save();
      return res.json({ message: 'New asset added.', asset, duplicate: false });
    }

    if (assetType === 'fixed_trackable') {
      // Check for duplicate serialNo or assetId
      const duplicate = await Asset.findOne({ $or: [{ serialNo }, { assetId }] });
      if (duplicate) {
        return res.status(400).json({ error: 'Duplicate serial number or asset ID.' });
      }
      // Generate assetId if not provided
      if (!assetId) {
        const count = await Asset.countDocuments({ assetType: 'fixed_trackable', category });
        req.body.assetId = generateAssetId(assetType, category, count);
      }
      const asset = new Asset({ ...req.body });
      await asset.save();
      return res.json({ message: 'Trackable asset added.', asset });
    }

    return res.status(400).json({ error: 'Invalid asset type.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error.' });
  }
};
