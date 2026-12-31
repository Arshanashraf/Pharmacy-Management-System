const categoryService = require('../services/categoryService');
const manufacturerService = require('../services/manufacturerService');
const { asyncHandler } = require('../middleware/errorHandler');

const list = asyncHandler(async (req, res) => {
  const data = await categoryService.listCategories(req.query);
  res.json({ success: true, data });
});

const getMedicines = asyncHandler(async (req, res) => {
  const data = await categoryService.getCategoryMedicines(req.params.id);
  res.json({ success: true, data });
});

const create = asyncHandler(async (req, res) => {
  const data = await categoryService.createCategory(req.body);
  res.status(201).json({ success: true, data, message: 'Category created successfully.' });
});

const update = asyncHandler(async (req, res) => {
  const data = await categoryService.updateCategory(req.params.id, req.body);
  res.json({ success: true, data, message: 'Category updated successfully.' });
});

const remove = asyncHandler(async (req, res) => {
  const result = await categoryService.deleteCategory(req.params.id);
  res.json({ success: true, ...result });
});

const listManufacturers = asyncHandler(async (req, res) => {
  const data = await manufacturerService.listManufacturers();
  res.json({ success: true, data });
});

const createManufacturer = asyncHandler(async (req, res) => {
  const data = await manufacturerService.createManufacturer(req.body);
  res.status(201).json({ success: true, data, message: 'Manufacturer created successfully.' });
});

module.exports = {
  list,
  getMedicines,
  create,
  update,
  remove,
  listManufacturers,
  createManufacturer,
};
