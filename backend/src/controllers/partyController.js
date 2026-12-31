const supplierService = require('../services/supplierService');
const customerService = require('../services/customerService');
const { asyncHandler } = require('../middleware/errorHandler');

const listSuppliers = asyncHandler(async (req, res) => {
  const result = await supplierService.listSuppliers(req.query);
  res.json({ success: true, ...result });
});

const getSupplier = asyncHandler(async (req, res) => {
  const data = await supplierService.getSupplierById(req.params.id);
  res.json({ success: true, data });
});

const createSupplier = asyncHandler(async (req, res) => {
  const data = await supplierService.createSupplier(req.body);
  res.status(201).json({ success: true, data, message: 'Supplier added successfully.' });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const data = await supplierService.updateSupplier(req.params.id, req.body);
  res.json({ success: true, data, message: 'Supplier updated successfully.' });
});

const deleteSupplier = asyncHandler(async (req, res) => {
  const result = await supplierService.deleteSupplier(req.params.id);
  res.json({ success: true, ...result });
});

const listCustomers = asyncHandler(async (req, res) => {
  const result = await customerService.listCustomers(req.query);
  res.json({ success: true, ...result });
});

const getCustomer = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerById(req.params.id);
  res.json({ success: true, data });
});

const createCustomer = asyncHandler(async (req, res) => {
  const data = await customerService.createCustomer(req.body);
  res.status(201).json({ success: true, data, message: 'Customer added successfully.' });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const data = await customerService.updateCustomer(req.params.id, req.body);
  res.json({ success: true, data, message: 'Customer updated successfully.' });
});

const deleteCustomer = asyncHandler(async (req, res) => {
  const result = await customerService.deleteCustomer(req.params.id);
  res.json({ success: true, ...result });
});

module.exports = {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};
