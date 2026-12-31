const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const { AppError, asyncHandler } = require('./errorHandler');

/**
 * Verifies the Bearer JWT token and attaches the current active user to req.user.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwt.secret);
  } catch (err) {
    throw new AppError('Invalid or expired session token. Please log in again.', 401);
  }

  const { rows } = await query(
    `SELECT id, full_name, email, role, phone, is_active, last_login_at, created_at
     FROM users WHERE id = $1`,
    [decoded.sub]
  );

  if (rows.length === 0 || !rows[0].is_active) {
    throw new AppError('User account is inactive or no longer exists.', 401);
  }

  req.user = rows[0];
  next();
});

/**
 * Restricts route access to specified roles.
 */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError('You do not have permission to perform this action.', 403)
    );
  }
  return next();
};

module.exports = {
  authenticate,
  authorize,
};
