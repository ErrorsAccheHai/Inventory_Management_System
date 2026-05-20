const express = require('express');
const router = express.Router();
const { addAsset } = require('../controllers/assetController');
const validateAsset = require('../middleware/validateAsset');

router.post('/add', validateAsset, addAsset);

module.exports = router;
