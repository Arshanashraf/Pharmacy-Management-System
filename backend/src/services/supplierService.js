const { query } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { parsePagination, buildPaginationMeta } = require('../utils/apiFeatures');

async function listSuppliers(params = {}) {
  const { page, limit, offset } = parsePagination(params, 20);
  const search = (params.search || '').trim();
  const status = params.status || 'all';

  const conditions = [];
  const values = [];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(s.name ILIKE $${values.length} OR s.contact_person ILIKE $${values.length} OR COALESCE(s.email,'') ILIKE $${values.length} OR s.phone ILIKE $${values.length})`
    );
  }
  if (status === 'active') {
    conditions.push('s.is_active = TRUE');
  } else if (status === 'inactive') {
    conditions.push('s.is_active = FALSE');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await query(`SELECT COUNT(*)::int AS total FROM suppliers s ${where}`, values);
  const total = countRes.rows[0].total;

  const dataValues = [...values, limit, offset];
  const { rows } = await query(
    `SELECT s.*,
            COUNT(p.id)::int AS purchase_count,
            COALESCE(SUM(p.total_amount), 0)::numeric(14,2) AS total_purchased,
            MAX(p.purchase_date) AS last_purchase_date
     FROM suppliers s
     LEFT JOIN purchases p ON p.supplier_id = s.id AND p.status = 'confirmed'
     ${where}
     GROUP BY s.id
     ORDER BY s.is_active DESC, s.name ASC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: rows,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getSupplierById(id) {
  const { rows } = await query(
    `SELECT s.*,
            COUNT(p.id)::int AS purchase_count,
            COALESCE(SUM(p.total_amount), 0)::numeric(14,2) AS total_purchased,
            MAX(p.purchase_date) AS last_purchase_date
     FROM suppliers s
     LEFT JOIN purchases p ON p.supplier_id = s.id AND p.status = 'confirmed'
     WHERE s.id = $1
     GROUP BY s.id`,
    [id]
  );
  if (rows.length === 0) {
    throw new AppError('Supplier not found.', 404);
  }

  const purchases = await query(
    `SELECT p.id, p.purchase_number, p.purchase_date, p.subtotal, p.discount,
            p.total_amount, p.status, p.notes, u.full_name AS created_by,
            COUNT(pi.id)::int AS item_count,
            COALESCE(SUM(pi.quantity), 0)::int AS total_units
     FROM purchases p
     INNER JOIN users u ON u.id = p.user_id
     LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
     WHERE p.supplier_id = $1
     GROUP BY p.id, u.full_name
     ORDER BY p.purchase_date DESC`,
    [id]
  );

  return { ...rows[0], purchases: purchases.rows };
}

async function createSupplier({ name, contact_person, phone, email, address }) {
  const { rows } = await query(
    `INSERT INTO suppliers (name, contact_person, phone, email, address, is_active)
     VALUES ($1, $2, $3, $4, $5, TRUE)
     RETURNING *`,
    [
      name.trim(),
      contact_person.trim(),
      phone.trim(),
      email ? email.trim() : null,
      address ? address.trim() : null,
    ]
  );
  return rows[0];
}

async function updateSupplier(id, { name, contact_person, phone, email, address, is_active }) {
  const existing = await query('SELECT * FROM suppliers WHERE id = $1', [id]);
  if (existing.rows.length === 0) {
    throw new AppError('Supplier not found.', 404);
  }
  const current = existing.rows[0];
  const { rows } = await query(
    `UPDATE suppliers
     SET name = $1, contact_person = $2, phone = $3, email = $4, address = $5, is_active = $6
     WHERE id = $7
     RETURNING *`,
    [
      name !== undefined ? name.trim() : current.name,
      contact_person !== undefined ? contact_person.trim() : current.contact_person,
      phone !== undefined ? phone.trim() : current.phone,
      email !== undefined ? (email ? email.trim() : null) : current.email,
      address !== undefined ? (address ? address.trim() : null) : current.address,
      is_active !== undefined ? Boolean(is_active) : current.is_active,
      id,
    ]
  );
  return rows[0];
}

async function deleteSupplier(id) {
  const check = await query(
    'SELECT COUNT(*)::int AS cnt FROM purchases WHERE supplier_id = $1',
    [id]
  );
  if (check.rows[0].cnt > 0) {
    // Protect historical purchase records by marking supplier inactive instead of deleting
    const { rows } = await query(
      'UPDATE suppliers SET is_active = FALSE WHERE id = $1 RETURNING *',
      [id]
    );
    return {
      deactivated: true,
      supplier: rows[0],
      message: `Supplier has ${check.rows[0].cnt} historical purchase record(s), so it was deactivated instead of deleted to protect data integrity.`,
    };
  }
  const { rowCount } = await query('DELETE FROM suppliers WHERE id = $1', [id]);
  if (rowCount === 0) {
    throw new AppError('Supplier not found.', 404);
  }
  return { deleted: true, message: 'Supplier deleted successfully.' };
}

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
