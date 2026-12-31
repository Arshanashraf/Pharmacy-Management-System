const express = require('express');
const { body } = require('express-validator');
const categoryController = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();
router.use(authenticate);

router.get('/manufacturers', categoryController.listManufacturers);
router.post(
  '/manufacturers',
  authorize('admin'),
  [body('name').trim().isLength({ min: 2 }).withMessage('Manufacturer name is required.'), validate],
  categoryController.createManufacturer
);

router.get('/', categoryController.list);
router.get('/:id/medicines', categoryController.getMedicines);

router.post(
  '/',
  authorize('admin'),
  [body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Category name is required.'), validate],
  categoryController.create
);

router.put(
  '/:id',
  authorize('admin'),
  [body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Category name is required.'), validate],
  categoryController.update
);

router.delete('/:id', authorize('admin'), categoryController.remove);

module.exports = router;
