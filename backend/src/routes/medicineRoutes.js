const express = require('express');
const { body } = require('express-validator');
const medicineController = require('../controllers/medicineController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();
router.use(authenticate);

router.get('/', medicineController.list);
router.get('/:id', medicineController.getById);

router.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 160 }).withMessage('Medicine name is required.'),
    body('generic_name').trim().isLength({ min: 2, max: 160 }).withMessage('Generic name is required.'),
    body('category_id').isInt({ min: 1 }).withMessage('Valid category is required.'),
    body('manufacturer_id').isInt({ min: 1 }).withMessage('Valid manufacturer is required.'),
    body('reorder_level').optional().isInt({ min: 0 }).withMessage('Reorder level must be 0 or greater.'),
    validate,
  ],
  medicineController.create
);

router.put(
  '/:id',
  authorize('admin'),
  [
    body('name').optional().trim().isLength({ min: 2, max: 160 }),
    body('generic_name').optional().trim().isLength({ min: 2, max: 160 }),
    body('category_id').optional().isInt({ min: 1 }),
    body('manufacturer_id').optional().isInt({ min: 1 }),
    body('reorder_level').optional().isInt({ min: 0 }),
    validate,
  ],
  medicineController.update
);

router.post(
  '/:id/batches',
  authorize('admin'),
  [
    body('batch_number').trim().notEmpty().withMessage('Batch number is required.'),
    body('purchase_price').isFloat({ min: 0 }).withMessage('Purchase price must be >= 0.'),
    body('selling_price').isFloat({ min: 0 }).withMessage('Selling price must be >= 0.'),
    body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer.'),
    body('manufacturing_date').isISO8601().withMessage('Valid manufacturing date is required.'),
    body('expiry_date').isISO8601().withMessage('Valid expiry date is required.'),
    validate,
  ],
  medicineController.addBatch
);

router.delete('/:id', authorize('admin'), medicineController.remove);

module.exports = router;
