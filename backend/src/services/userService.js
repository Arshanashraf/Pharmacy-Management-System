const bcrypt = require('bcrypt');
const { query } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

async function listUsers({ search = '', role = '' } = {}) {
  const conditions = [];
  const params = [];

  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`);
  }
  if (role === 'admin' || role === 'pharmacist') {
    params.push(role);
    conditions.push(`role = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.is_active,
            u.last_login_at, u.created_at,
            (SELECT COUNT(*)::int FROM sales s WHERE s.user_id = u.id) AS sales_count
     FROM users u
     ${where}
     ORDER BY u.created_at DESC`,
    params
  );
  return rows;
}

async function createUser({ full_name, email, password, role, phone }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1', [normalizedEmail]);
  if (existing.rows.length > 0) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (full_name, email, password_hash, role, phone, is_active)
     VALUES ($1, $2, $3, $4, $5, TRUE)
     RETURNING id, full_name, email, role, phone, is_active, last_login_at, created_at`,
    [full_name.trim(), normalizedEmail, passwordHash, role, phone ? phone.trim() : null]
  );
  return rows[0];
}

async function updateUser(id, actorId, { full_name, role, phone, is_active, password }) {
  const existing = await query('SELECT id, role, is_active FROM users WHERE id = $1', [id]);
  if (existing.rows.length === 0) {
    throw new AppError('User not found.', 404);
  }

  if (Number(id) === Number(actorId) && is_active === false) {
    throw new AppError('You cannot deactivate your own admin account.', 400);
  }
  if (Number(id) === Number(actorId) && role && role !== 'admin') {
    throw new AppError('You cannot remove your own admin privileges.', 400);
  }

  const updates = [];
  const params = [];

  if (full_name !== undefined) {
    params.push(full_name.trim());
    updates.push(`full_name = $${params.length}`);
  }
  if (role !== undefined) {
    params.push(role);
    updates.push(`role = $${params.length}`);
  }
  if (phone !== undefined) {
    params.push(phone ? phone.trim() : null);
    updates.push(`phone = $${params.length}`);
  }
  if (is_active !== undefined) {
    params.push(Boolean(is_active));
    updates.push(`is_active = $${params.length}`);
  }
  if (password && password.length >= 6) {
    const hash = await bcrypt.hash(password, 10);
    params.push(hash);
    updates.push(`password_hash = $${params.length}`);
  }

  if (updates.length === 0) {
    throw new AppError('No fields provided to update.', 400);
  }

  params.push(id);
  const { rows } = await query(
    `UPDATE users SET ${updates.join(', ')}
     WHERE id = $${params.length}
     RETURNING id, full_name, email, role, phone, is_active, last_login_at, created_at`,
    params
  );
  return rows[0];
}

module.exports = { listUsers, createUser, updateUser };
