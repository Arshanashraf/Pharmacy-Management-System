const express = require('express');
const { body } = require('express-validator');
const txController = require('../controllers/transactionController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const purchaseRouter = express.Router();
purchaseRouter.use(authenticate);

purchaseRouter.get('/', txController.listPurchases);
purchaseRouter.get('/:id', txController.getPurchase);
purchaseRouter.post(
  '/',
  authorize('admin'),
  [
    body('supplier_id').isInt({ min: 1 }).withMessage('Valid supplier is required.'),
    body('items').isArray({ min: 1 }).withMessage('Add at least one medicine batch item.'),
    body('discount').optional().isFloat({ min: 0 }).withMessage('Discount must be >= 0.'),
    validate,
  ],
  txController.createPurchase
);

const saleRouter = express.Router();
saleRouter.use(authenticate);

saleRouter.get('/', txController.listSales);
saleRouter.get('/:id', txController.getSale);
saleRouter.post(
  '/',
  [
    body('items').isArray({ min: 1 }).withMessage('Add at least one item to the cart.'),
    body('payment_method').isIn(['cash', 'card', 'other']).withMessage('Select a valid payment method.'),
    body('discount').optional().isFloat({ min: 0 }).withMessage('Discount must be >= 0.'),
    validate,
  ],
  txController.createSale
);

const inventoryRouter = express.Router();
inventoryRouter.use(authenticate);

inventoryRouter.get('/', txController.getInventory);
inventoryRouter.get('/low-stock', txController.getLowStock);
inventoryRouter.get('/expiring', txController.getExpiring);
inventoryRouter.get('/movements', txController.getMovements);
inventoryRouter.post(
  '/adjust',
  authorize('admin'),
  [
    body('medicine_batch_id').isInt({ min: 1 }).withMessage('Valid medicine batch is required.'),
    body('movement_type')
      .isIn(['adjustment_in', 'adjustment_out', 'return', 'expired_writeoff'])
      .withMessage('Invalid adjustment type.'),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive whole number.'),
    body('reason').trim().isLength({ min: 3 }).withMessage('Please provide a reason (min 3 characters).'),
    validate,
  ],
  txController.adjustInventory
);

module.exports = { purchaseRouter, saleRouter, inventoryRouter };
