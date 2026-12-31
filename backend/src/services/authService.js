const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

async function login({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const { rows } = await query(
    `SELECT id, full_name, email, password_hash, role, phone, is_active, last_login_at, created_at
     FROM users
     WHERE LOWER(email) = $1`,
    [normalizedEmail]
  );

  if (rows.length === 0) {
    throw new AppError('Invalid email or password.', 401);
  }

  const user = rows[0];
  if (!user.is_active) {
    throw new AppError('This account has been deactivated. Contact an administrator.', 403);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);

  const token = jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  return {
    token,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      is_active: user.is_active,
      last_login_at: new Date().toISOString(),
      created_at: user.created_at,
    },
  };
}

async function getCurrentUser(userId) {
  const { rows } = await query(
    `SELECT id, full_name, email, role, phone, is_active, last_login_at, created_at
     FROM users WHERE id = $1`,
    [userId]
  );
  if (rows.length === 0) {
    throw new AppError('User not found.', 404);
  }
  return rows[0];
}

async function updateProfile(userId, { full_name, phone }) {
  const { rows } = await query(
    `UPDATE users
     SET full_name = $1, phone = $2
     WHERE id = $3
     RETURNING id, full_name, email, role, phone, is_active, last_login_at, created_at`,
    [full_name.trim(), phone ? phone.trim() : null, userId]
  );
  if (rows.length === 0) {
    throw new AppError('User not found.', 404);
  }
  return rows[0];
}

async function changePassword(userId, { current_password, new_password }) {
  const { rows } = await query(
    'SELECT password_hash FROM users WHERE id = $1',
    [userId]
  );
  if (rows.length === 0) {
    throw new AppError('User not found.', 404);
  }
  const ok = await bcrypt.compare(current_password, rows[0].password_hash);
  if (!ok) {
    throw new AppError('Current password is incorrect.', 400);
  }
  const hash = await bcrypt.hash(new_password, 10);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, userId]);
  return { message: 'Password updated successfully.' };
}

module.exports = { login, getCurrentUser, updateProfile, changePassword };
