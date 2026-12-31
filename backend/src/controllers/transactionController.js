const purchaseService = require('../services/purchaseService');
const saleService = require('../services/saleService');
const inventoryService = require('../services/inventoryService');
const { asyncHandler } = require('../middleware/errorHandler');

const listPurchases = asyncHandler(async (req, res) => {
  const result = await purchaseService.listPurchases(req.query);
  res.json({ success: true, ...result });
});

const getPurchase = asyncHandler(async (req, res) => {
  const data = await purchaseService.getPurchaseById(req.params.id);
  res.json({ success: true, data });
});

const createPurchase = asyncHandler(async (req, res) => {
  const data = await purchaseService.createPurchase(req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Purchase confirmed and stock updated.' });
});

const listSales = asyncHandler(async (req, res) => {
  const result = await saleService.listSales(req.query);
  res.json({ success: true, ...result });
});

const getSale = asyncHandler(async (req, res) => {
  const data = await saleService.getSaleById(req.params.id);
  res.json({ success: true, data });
});

const createSale = asyncHandler(async (req, res) => {
  const data = await saleService.createSale(req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Sale completed successfully.' });
});

const getInventory = asyncHandler(async (req, res) => {
  const result = await inventoryService.getInventory(req.query);
  res.json({ success: true, ...result });
});

const getLowStock = asyncHandler(async (req, res) => {
  const data = await inventoryService.getLowStock();
  res.json({ success: true, data });
});

const getExpiring = asyncHandler(async (req, res) => {
  const result = await inventoryService.getExpiring(req.query.days);
  res.json({ success: true, ...result });
});

const getMovements = asyncHandler(async (req, res) => {
  const result = await inventoryService.getMovements(req.query);
  res.json({ success: true, ...result });
});

const adjustInventory = asyncHandler(async (req, res) => {
  const data = await inventoryService.adjustStock(req.body, req.user.id);
  res.json({ success: true, data, message: 'Inventory adjusted and logged successfully.' });
});

module.exports = {
  listPurchases,
  getPurchase,
  createPurchase,
  listSales,
  getSale,
  createSale,
  getInventory,
  getLowStock,
  getExpiring,
  getMovements,
  adjustInventory,
};
