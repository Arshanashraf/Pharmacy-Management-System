const { query } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { parsePagination, buildPaginationMeta } = require('../utils/apiFeatures');

async function listCustomers(params = {}) {
  const { page, limit, offset } = parsePagination(params, 20);
  const search = (params.search || '').trim();

  const conditions = [];
  const values = [];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(c.full_name ILIKE $${values.length} OR COALESCE(c.phone,'') ILIKE $${values.length} OR COALESCE(c.email,'') ILIKE $${values.length})`
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM customers c ${where}`, values);
  const total = countRes.rows[0].total;

  const dataValues = [...values, limit, offset];
  const { rows } = await query(
    `SELECT c.*,
            COUNT(s.id)::int AS purchase_count,
            COALESCE(SUM(s.total_amount), 0)::numeric(14,2) AS total_spent,
            MAX(s.sale_date) AS last_purchase_date
     FROM customers c
     LEFT JOIN sales s ON s.customer_id = c.id AND s.status = 'completed'
     ${where}
     GROUP BY c.id
     ORDER BY c.full_name ASC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: rows,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getCustomerById(id) {
  const { rows } = await query(
    `SELECT c.*,
            COUNT(s.id)::int AS purchase_count,
            COALESCE(SUM(s.total_amount), 0)::numeric(14,2) AS total_spent,
            COALESCE(AVG(s.total_amount), 0)::numeric(12,2) AS avg_order_value,
            MAX(s.sale_date) AS last_purchase_date
     FROM customers c
     LEFT JOIN sales s ON s.customer_id = c.id AND s.status = 'completed'
     WHERE c.id = $1
     GROUP BY c.id`,
    [id]
  );
  if (rows.length === 0) {
    throw new AppError('Customer not found.', 404);
  }

  const sales = await query(
    `SELECT s.id, s.invoice_number, s.sale_date, s.subtotal, s.discount,
            s.total_amount, s.payment_method, s.status,
            u.full_name AS served_by,
            COUNT(si.id)::int AS item_count,
            COALESCE(SUM(si.quantity), 0)::int AS total_units
     FROM sales s
     INNER JOIN users u ON u.id = s.user_id
     LEFT JOIN sale_items si ON si.sale_id = s.id
     WHERE s.customer_id = $1
     GROUP BY s.id, u.full_name
     ORDER BY s.sale_date DESC`,
    [id]
  );

  return { ...rows[0], sales: sales.rows };
}

async function createCustomer({ full_name, phone, email, address }) {
  const { rows } = await query(
    `INSERT INTO customers (full_name, phone, email, address)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      full_name.trim(),
      phone ? phone.trim() : null,
      email ? email.trim() : null,
      address ? address.trim() : null,
    ]
  );
  return rows[0];
}

async function updateCustomer(id, { full_name, phone, email, address }) {
  const { rows } = await query(
    `UPDATE customers
     SET full_name = $1, phone = $2, email = $3, address = $4
     WHERE id = $5
     RETURNING *`,
    [
      full_name.trim(),
      phone ? phone.trim() : null,
      email ? email.trim() : null,
      address ? address.trim() : null,
      id,
    ]
  );
  if (rows.length === 0) {
    throw new AppError('Customer not found.', 404);
  }
  return rows[0];
}

async function deleteCustomer(id) {
  const check = await query(
    'SELECT COUNT(*)::int AS cnt FROM sales WHERE customer_id = $1',
    [id]
  );
  if (check.rows[0].cnt > 0) {
    throw new AppError(
      `Cannot delete this customer because they have ${check.rows[0].cnt} historical sale invoice(s).`,
      409
    );
  }
  const { rowCount } = await query('DELETE FROM customers WHERE id = $1', [id]);
  if (rowCount === 0) {
    throw new AppError('Customer not found.', 404);
  }
  return { message: 'Customer deleted successfully.' };
}

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};
