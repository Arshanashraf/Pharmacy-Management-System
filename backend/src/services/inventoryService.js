const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { parsePagination, buildPaginationMeta } = require('../utils/apiFeatures');

async function getInventory(params = {}) {
  const { page, limit, offset } = parsePagination(params, 25);
  const search = (params.search || '').trim();
  const status = params.status || 'all';
  const sellableOnly = params.sellable_only === 'true';

  const conditions = ['m.is_active = TRUE'];
  const values = [];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(m.name ILIKE $${values.length} OR m.generic_name ILIKE $${values.length} OR COALESCE(m.barcode,'') ILIKE $${values.length} OR b.batch_number ILIKE $${values.length})`
    );
  }

  if (sellableOnly) {
    conditions.push('b.quantity > 0 AND b.expiry_date > CURRENT_DATE');
  } else if (status === 'low') {
    conditions.push('b.quantity > 0 AND b.quantity <= m.reorder_level AND b.expiry_date > CURRENT_DATE');
  } else if (status === 'out') {
    conditions.push('b.quantity = 0');
  } else if (status === 'expired') {
    conditions.push('b.expiry_date <= CURRENT_DATE');
  } else if (status === 'near_expiry') {
    conditions.push("b.expiry_date > CURRENT_DATE AND b.expiry_date <= CURRENT_DATE + INTERVAL '60 days'");
  } else if (status === 'healthy') {
    conditions.push("b.quantity > m.reorder_level AND b.expiry_date > CURRENT_DATE + INTERVAL '60 days'");
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM medicine_batches b
     INNER JOIN medicines m ON m.id = b.medicine_id
     ${where}`,
    values
  );

  const dataValues = [...values, limit, offset];
  const { rows } = await query(
    `SELECT b.id AS batch_id,
            b.batch_number,
            b.quantity,
            b.purchase_price,
            b.selling_price,
            b.manufacturing_date,
            b.expiry_date,
            (b.expiry_date - CURRENT_DATE)::int AS days_to_expiry,
            (b.quantity * b.purchase_price)::numeric(14,2) AS cost_value,
            (b.quantity * b.selling_price)::numeric(14,2) AS retail_value,
            m.id AS medicine_id,
            m.name AS medicine_name,
            m.generic_name,
            m.barcode,
            m.unit,
            m.reorder_level,
            c.name AS category_name,
            mf.name AS manufacturer_name,
            CASE
              WHEN b.expiry_date <= CURRENT_DATE THEN 'expired'
              WHEN b.quantity = 0 THEN 'out_of_stock'
              WHEN b.expiry_date <= CURRENT_DATE + INTERVAL '60 days' THEN 'near_expiry'
              WHEN b.quantity <= m.reorder_level THEN 'low_stock'
              ELSE 'in_stock'
            END AS status
     FROM medicine_batches b
     INNER JOIN medicines m ON m.id = b.medicine_id
     INNER JOIN categories c ON c.id = m.category_id
     INNER JOIN manufacturers mf ON mf.id = m.manufacturer_id
     ${where}
     ORDER BY
       CASE WHEN b.expiry_date <= CURRENT_DATE THEN 0 ELSE 1 END,
       b.expiry_date ASC,
       m.name ASC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  const statsRes = await query(`
    SELECT
      COUNT(*)::int AS total_batches,
      COALESCE(SUM(b.quantity), 0)::int AS total_units,
      COALESCE(SUM(b.quantity * b.purchase_price), 0)::numeric(14,2) AS total_cost_value,
      COALESCE(SUM(b.quantity * b.selling_price), 0)::numeric(14,2) AS total_retail_value,
      COUNT(*) FILTER (WHERE b.expiry_date <= CURRENT_DATE)::int AS expired_batches,
      COUNT(*) FILTER (WHERE b.expiry_date > CURRENT_DATE AND b.expiry_date <= CURRENT_DATE + INTERVAL '60 days')::int AS near_expiry_batches,
      COUNT(*) FILTER (WHERE b.quantity = 0)::int AS out_of_stock_batches
    FROM medicine_batches b
    INNER JOIN medicines m ON m.id = b.medicine_id
    WHERE m.is_active = TRUE
  `);

  return {
    data: rows,
    stats: statsRes.rows[0],
    pagination: buildPaginationMeta(countRes.rows[0].total, page, limit),
  };
}

async function getLowStock() {
  const { rows } = await query('SELECT * FROM low_stock_medicines');
  return rows;
}

async function getExpiring(daysParam) {
  const days = Math.min(365, Math.max(1, parseInt(daysParam, 10) || 60));
  const { rows } = await query(
    `SELECT b.id AS batch_id, b.batch_number, b.quantity, b.purchase_price, b.selling_price,
            b.manufacturing_date, b.expiry_date,
            (b.expiry_date - CURRENT_DATE)::int AS days_to_expiry,
            (b.quantity * b.purchase_price)::numeric(14,2) AS at_risk_cost_value,
            m.id AS medicine_id, m.name AS medicine_name, m.generic_name,
            c.name AS category_name,
            CASE WHEN b.expiry_date <= CURRENT_DATE THEN 'expired' ELSE 'near_expiry' END AS expiry_status
     FROM medicine_batches b
     INNER JOIN medicines m ON m.id = b.medicine_id
     INNER JOIN categories c ON c.id = m.category_id
     WHERE m.is_active = TRUE
       AND b.quantity > 0
       AND b.expiry_date <= CURRENT_DATE + ($1 * INTERVAL '1 day')
     ORDER BY b.expiry_date ASC`,
    [days]
  );
  return { days, data: rows };
}

async function getMovements(params = {}) {
  const { page, limit, offset } = parsePagination(params, 25);
  const type = params.movement_type || '';
  const batchId = params.batch_id ? Number(params.batch_id) : null;

  const conditions = [];
  const values = [];
  if (type) {
    values.push(type);
    conditions.push(`im.movement_type = $${values.length}`);
  }
  if (batchId) {
    values.push(batchId);
    conditions.push(`im.medicine_batch_id = $${values.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await query(`SELECT COUNT(*)::int AS total FROM inventory_movements im ${where}`, values);
  const dataValues = [...values, limit, offset];
  const { rows } = await query(
    `SELECT im.*, b.batch_number, m.id AS medicine_id, m.name AS medicine_name,
            u.full_name AS performed_by
     FROM inventory_movements im
     INNER JOIN medicine_batches b ON b.id = im.medicine_batch_id
     INNER JOIN medicines m ON m.id = b.medicine_id
     LEFT JOIN users u ON u.id = im.user_id
     ${where}
     ORDER BY im.created_at DESC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: rows,
    pagination: buildPaginationMeta(countRes.rows[0].total, page, limit),
  };
}

/**
 * Adjusts a medicine batch's stock inside an explicit PostgreSQL transaction
 * using FOR UPDATE row-level locking to guarantee audit consistency.
 */
async function adjustStock({ medicine_batch_id, movement_type, quantity, reason }, userId) {
  const allowedTypes = ['adjustment_in', 'adjustment_out', 'return', 'expired_writeoff'];
  if (!allowedTypes.includes(movement_type)) {
    throw new AppError('Invalid movement type for manual adjustment.', 400);
  }
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new AppError('Adjustment quantity must be a positive whole number.', 400);
  }

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT b.*, m.name AS medicine_name
       FROM medicine_batches b
       INNER JOIN medicines m ON m.id = b.medicine_id
       WHERE b.id = $1
       FOR UPDATE`,
      [Number(medicine_batch_id)]
    );

    if (rows.length === 0) {
      throw new AppError('Medicine batch not found.', 404);
    }

    const batch = rows[0];
    const isIncrease = movement_type === 'adjustment_in' || movement_type === 'return';
    const newQty = isIncrease ? batch.quantity + qty : batch.quantity - qty;

    if (newQty < 0) {
      throw new AppError(
        `Insufficient stock in batch ${batch.batch_number}. Available: ${batch.quantity}, attempted reduction: ${qty}.`,
        400
      );
    }

    await client.query(
      'UPDATE medicine_batches SET quantity = $1 WHERE id = $2',
      [newQty, batch.id]
    );

    const movRes = await client.query(
      `INSERT INTO inventory_movements (
         medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity,
         reason, reference_type, reference_id, user_id
       ) VALUES ($1,$2,$3,$4,$5,$6,'adjustment',NULL,$7)
       RETURNING *`,
      [batch.id, movement_type, qty, batch.quantity, newQty, reason.trim(), userId]
    );

    return {
      movement: movRes.rows[0],
      batch: {
        id: batch.id,
        medicine_name: batch.medicine_name,
        batch_number: batch.batch_number,
        previous_quantity: batch.quantity,
        new_quantity: newQty,
      },
    };
  });
}

module.exports = {
  getInventory,
  getLowStock,
  getExpiring,
  getMovements,
  adjustStock,
};
