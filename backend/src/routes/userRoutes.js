const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', userController.list);

router.post(
  '/',
  [
    body('full_name').trim().isLength({ min: 2, max: 120 }).withMessage('Full name is required.'),
    body('email').isEmail().withMessage('Valid email is required.'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    body('role').isIn(['admin', 'pharmacist']).withMessage('Role must be admin or pharmacist.'),
    validate,
  ],
  userController.create
);

router.put(
  '/:id',
  [
    body('role').optional().isIn(['admin', 'pharmacist']).withMessage('Invalid role.'),
    body('password').optional({ values: 'falsy' }).isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    validate,
  ],
  userController.update
);

module.exports = router;
