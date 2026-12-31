const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Please enter a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
    validate,
  ],
  authController.login
);

router.get('/me', authenticate, authController.me);

router.put(
  '/profile',
  authenticate,
  [
    body('full_name').trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be at least 2 characters.'),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 40 }),
    validate,
  ],
  authController.updateProfile
);

router.put(
  '/change-password',
  authenticate,
  [
    body('current_password').notEmpty().withMessage('Current password is required.'),
    body('new_password').isLength({ min: 6 }).withMessage('New password must be at least 6 characters.'),
    validate,
  ],
  authController.changePassword
);

module.exports = router;
