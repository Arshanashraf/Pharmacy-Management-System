const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate, authorize } = require('../middleware/auth');

const dashboardRouter = express.Router();
dashboardRouter.use(authenticate);
dashboardRouter.get('/summary', analyticsController.dashboardSummary);
dashboardRouter.get('/sales-chart', analyticsController.dashboardSalesChart);
dashboardRouter.get('/top-medicines', analyticsController.dashboardTopMedicines);

const reportRouter = express.Router();
reportRouter.use(authenticate);
reportRouter.get('/sales', analyticsController.salesReport);
reportRouter.get('/purchases', analyticsController.purchasesReport);
reportRouter.get('/inventory', analyticsController.inventoryReport);
reportRouter.get('/adbms', analyticsController.adbmsCatalog);
reportRouter.get('/adbms/:id', analyticsController.adbmsRun);

const settingsRouter = express.Router();
settingsRouter.use(authenticate);
settingsRouter.get('/', analyticsController.getSettings);
settingsRouter.put('/', authorize('admin'), analyticsController.updateSettings);

module.exports = { dashboardRouter, reportRouter, settingsRouter };
