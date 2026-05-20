// Asset ID Generator Utility
function generateAssetId(assetType, category, count) {
  // Example: AST-PC-001
  const prefix = 'AST';
  const cat = category ? category.substring(0, 2).toUpperCase() : 'XX';
  const num = String(count + 1).padStart(3, '0');
  return `${prefix}-${cat}-${num}`;
}

module.exports = generateAssetId;
