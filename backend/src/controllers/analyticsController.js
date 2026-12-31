const dashboardService = require('../services/dashboardService');
const reportService = require('../services/reportService');
const settingsService = require('../services/settingsService');
const { listDemoCatalog, runDemoQuery } = require('../queries/adbmsDemoQueries');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

const dashboardSummary = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardSummary();
  res.json({ success: true, data });
});

const dashboardSalesChart = asyncHandler(async (req, res) => {
  const data = await dashboardService.getSalesChart();
  res.json({ success: true, data });
});

const dashboardTopMedicines = asyncHandler(async (req, res) => {
  const data = await dashboardService.getTopMedicines(req.query.limit);
  res.json({ success: true, data });
});

const salesReport = asyncHandler(async (req, res) => {
  const data = await reportService.getSalesReport(req.query);
  res.json({ success: true, data });
});

const purchasesReport = asyncHandler(async (req, res) => {
  const data = await reportService.getPurchasesReport(req.query);
  res.json({ success: true, data });
});

const inventoryReport = asyncHandler(async (req, res) => {
  const data = await reportService.getInventoryReport();
  res.json({ success: true, data });
});

const adbmsCatalog = asyncHandler(async (req, res) => {
  const data = await listDemoCatalog();
  res.json({ success: true, data });
});

const adbmsRun = asyncHandler(async (req, res) => {
  const result = await runDemoQuery(req.params.id);
  if (!result) throw new AppError('ADBMS demonstration query not found.', 404);
  res.json({ success: true, data: result });
});

const getSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.getSettings();
  res.json({ success: true, data });
});

const updateSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.updateSettings(req.body);
  res.json({ success: true, data, message: 'Settings saved successfully.' });
});

module.exports = {
  dashboardSummary,
  dashboardSalesChart,
  dashboardTopMedicines,
  salesReport,
  purchasesReport,
  inventoryReport,
  adbmsCatalog,
  adbmsRun,
  getSettings,
  updateSettings,
};
