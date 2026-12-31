const express = require('express');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const medicineRoutes = require('./medicineRoutes');
const categoryRoutes = require('./categoryRoutes');
const { supplierRouter, customerRouter } = require('./partyRoutes');
const { purchaseRouter, saleRouter, inventoryRouter } = require('./transactionRoutes');
const { dashboardRouter, reportRouter, settingsRouter } = require('./analyticsRoutes');
const { query } = require('../config/db');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({ success: true, status: 'ok', database: 'connected', service: 'MediFlow API' });
  } catch (err) {
    res.status(503).json({ success: false, status: 'degraded', database: 'disconnected', error: err.message });
  }
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/medicines', medicineRoutes);
router.use('/categories', categoryRoutes);
router.use('/suppliers', supplierRouter);
router.use('/customers', customerRouter);
router.use('/purchases', purchaseRouter);
router.use('/sales', saleRouter);
router.use('/inventory', inventoryRouter);
router.use('/dashboard', dashboardRouter);
router.use('/reports', reportRouter);
router.use('/settings', settingsRouter);

module.exports = router;
