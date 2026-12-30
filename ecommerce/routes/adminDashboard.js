const express = require('express');
const router = express.Router();
const adminDashboardController = require('../controllers/adminDashboardController');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

router.get('/salesOrderSummary', verifyToken, verifyAdmin, adminDashboardController.getSaleOrderSummary);

module.exports = router;