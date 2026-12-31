const medicineService = require('../services/medicineService');
const { asyncHandler } = require('../middleware/errorHandler');

const list = asyncHandler(async (req, res) => {
  const result = await medicineService.listMedicines(req.query);
  res.json({ success: true, ...result });
});

const getById = asyncHandler(async (req, res) => {
  const data = await medicineService.getMedicineById(req.params.id);
  res.json({ success: true, data });
});

const create = asyncHandler(async (req, res) => {
  const data = await medicineService.createMedicine(req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Medicine created successfully.' });
});

const update = asyncHandler(async (req, res) => {
  const data = await medicineService.updateMedicine(req.params.id, req.body);
  res.json({ success: true, data, message: 'Medicine updated successfully.' });
});

const addBatch = asyncHandler(async (req, res) => {
  const data = await medicineService.addBatch(req.params.id, req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Batch added successfully.' });
});

const remove = asyncHandler(async (req, res) => {
  const result = await medicineService.deleteMedicine(req.params.id);
  res.json({ success: true, ...result });
});

module.exports = { list, getById, create, update, addBatch, remove };
