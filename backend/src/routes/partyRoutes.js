const express = require('express');
const { body } = require('express-validator');
const partyController = require('../controllers/partyController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const supplierRouter = express.Router();
supplierRouter.use(authenticate);

supplierRouter.get('/', partyController.listSuppliers);
supplierRouter.get('/:id', partyController.getSupplier);

supplierRouter.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Supplier name is required.'),
    body('contact_person').trim().isLength({ min: 2 }).withMessage('Contact person is required.'),
    body('phone').trim().notEmpty().withMessage('Phone number is required.'),
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email address.'),
    validate,
  ],
  partyController.createSupplier
);

supplierRouter.put(
  '/:id',
  authorize('admin'),
  [
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email address.'),
    validate,
  ],
  partyController.updateSupplier
);

supplierRouter.delete('/:id', authorize('admin'), partyController.deleteSupplier);

const customerRouter = express.Router();
customerRouter.use(authenticate);

customerRouter.get('/', partyController.listCustomers);
customerRouter.get('/:id', partyController.getCustomer);

customerRouter.post(
  '/',
  [
    body('full_name').trim().isLength({ min: 2 }).withMessage('Customer name is required.'),
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email address.'),
    validate,
  ],
  partyController.createCustomer
);

customerRouter.put(
  '/:id',
  [
    body('full_name').trim().isLength({ min: 2 }).withMessage('Customer name is required.'),
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email address.'),
    validate,
  ],
  partyController.updateCustomer
);

customerRouter.delete('/:id', authorize('admin'), partyController.deleteCustomer);

module.exports = { supplierRouter, customerRouter };
