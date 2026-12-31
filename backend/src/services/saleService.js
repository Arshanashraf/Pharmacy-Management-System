const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const {
  parsePagination,
  buildPaginationMeta,
  generateDocumentNumber,
  safeMoney,
} = require('../utils/apiFeatures');

async function listSales(params = {}) {
  const { page, limit, offset } = parsePagination(params, 15);
  const search = (params.search || '').trim();
  const paymentMethod = params.payment_method || '';
  const startDate = params.start_date || null;
  const endDate = params.end_date || null;

  const conditions = [];
  const values = [];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(s.invoice_number ILIKE $${values.length} OR COALESCE(c.full_name, 'Walk-in Customer') ILIKE $${values.length})`
    );
  }
  if (['cash', 'card', 'other'].includes(paymentMethod)) {
    values.push(paymentMethod);
    conditions.push(`s.payment_method = $${values.length}`);
  }
  if (startDate) {
    values.push(startDate);
    conditions.push(`s.sale_date::date >= $${values.length}::date`);
  }
  if (endDate) {
    values.push(endDate);
    conditions.push(`s.sale_date::date <= $${values.length}::date`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM sales s
     LEFT JOIN customers c ON c.id = s.customer_id
     ${where}`,
    values
  );

  const dataValues = [...values, limit, offset];
  const { rows } = await query(
    `SELECT s.*,
            COALESCE(c.full_name, 'Walk-in Customer') AS customer_name,
            c.phone AS customer_phone,
            u.full_name AS served_by,
            COUNT(si.id)::int AS item_count,
            COALESCE(SUM(si.quantity), 0)::int AS total_units
     FROM sales s
     LEFT JOIN customers c ON c.id = s.customer_id
     INNER JOIN users u ON u.id = s.user_id
     LEFT JOIN sale_items si ON si.sale_id = s.id
     ${where}
     GROUP BY s.id, c.full_name, c.phone, u.full_name
     ORDER BY s.sale_date DESC, s.id DESC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: rows,
    pagination: buildPaginationMeta(countRes.rows[0].total, page, limit),
  };
}

async function getSaleById(id) {
  const { rows } = await query(
    `SELECT s.*,
            COALESCE(c.full_name, 'Walk-in Customer') AS customer_name,
            c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address,
            u.full_name AS served_by
     FROM sales s
     LEFT JOIN customers c ON c.id = s.customer_id
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.id = $1`,
    [id]
  );

  if (rows.length === 0) {
    throw new AppError('Sale invoice not found.', 404);
  }

  const items = await query(
    `SELECT si.*, b.batch_number, b.expiry_date,
            m.id AS medicine_id, m.name AS medicine_name, m.generic_name, m.unit
     FROM sale_items si
     INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
     INNER JOIN medicines m ON m.id = b.medicine_id
     WHERE si.sale_id = $1
     ORDER BY si.id ASC`,
    [id]
  );

  return { ...rows[0], items: items.rows };
}

/**
 * Completes a POS sale inside a PostgreSQL transaction with row-level locking:
 * - Aggregates duplicate batch lines and sorts batch IDs ascending to prevent deadlocks.
 * - Acquires SELECT ... FOR UPDATE locks on every medicine_batch row.
 * - Blocks expired batches and overselling.
 * - Snapshots unit_cost for accurate gross profit reports.
 * - Deducts stock and writes inventory_movements audit entries atomically.
 */
async function createSale({ customer_id = null, items, discount = 0, payment_method, notes = '' }, userId) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Cart is empty. Add at least one medicine to complete the sale.', 400);
  }
  if (!['cash', 'card', 'other'].includes(payment_method)) {
    throw new AppError('Invalid payment method. Choose cash, card, or other.', 400);
  }

  // Merge duplicate batch IDs in cart cleanly
  const qtyByBatch = new Map();
  for (const item of items) {
    const batchId = Number(item.medicine_batch_id);
    const qty = Number(item.quantity);
    if (!Number.isInteger(batchId) || batchId <= 0) {
      throw new AppError('Invalid medicine batch selected.', 400);
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new AppError('Quantity must be a positive whole number.', 400);
    }
    qtyByBatch.set(batchId, (qtyByBatch.get(batchId) || 0) + qty);
  }

  // Deterministic lock ordering avoids deadlocks under concurrent sales
  const sortedBatchIds = Array.from(qtyByBatch.keys()).sort((a, b) => a - b);

  const saleId = await withTransaction(async (client) => {
    if (customer_id) {
      const custCheck = await client.query('SELECT id FROM customers WHERE id = $1', [Number(customer_id)]);
      if (custCheck.rows.length === 0) {
        throw new AppError('Selected customer not found.', 404);
      }
    }

    const lockedBatchesRes = await client.query(
      `SELECT b.id, b.batch_number, b.quantity, b.purchase_price, b.selling_price, b.expiry_date,
              (b.expiry_date <= CURRENT_DATE) AS is_expired,
              m.name AS medicine_name
       FROM medicine_batches b
       INNER JOIN medicines m ON m.id = b.medicine_id
       WHERE b.id = ANY($1::int[])
       ORDER BY b.id ASC
       FOR UPDATE OF b`,
      [sortedBatchIds]
    );

    const batchMap = new Map(lockedBatchesRes.rows.map((r) => [r.id, r]));

    let subtotal = 0;
    const verifiedItems = [];

    for (const batchId of sortedBatchIds) {
      const batch = batchMap.get(batchId);
      if (!batch) {
        throw new AppError(`Medicine batch ID ${batchId} not found.`, 404);
      }
      if (batch.is_expired) {
        throw new AppError(
          `Cannot sell expired stock: "${batch.medicine_name}" (Batch ${batch.batch_number}, expired ${batch.expiry_date.toISOString ? batch.expiry_date.toISOString().slice(0, 10) : batch.expiry_date}).`,
          400
        );
      }
      const reqQty = qtyByBatch.get(batchId);
      if (reqQty > batch.quantity) {
        throw new AppError(
          `Insufficient stock for "${batch.medicine_name}" (Batch ${batch.batch_number}). Available: ${batch.quantity}, requested: ${reqQty}.`,
          400
        );
      }

      const unitPrice = safeMoney(batch.selling_price);
      const unitCost = safeMoney(batch.purchase_price);
      const lineTotal = safeMoney(unitPrice * reqQty);
      subtotal = safeMoney(subtotal + lineTotal);

      verifiedItems.push({
        batch,
        qty: reqQty,
        unitPrice,
        unitCost,
        lineTotal,
      });
    }

    const disc = safeMoney(discount);
    if (disc < 0 || disc > subtotal) {
      throw new AppError('Discount must be between 0 and the subtotal.', 400);
    }
    const totalAmount = safeMoney(subtotal - disc);

    const invoiceNumber = await generateDocumentNumber(client, 'sales', 'invoice_number', 'INV');

    const saleRes = await client.query(
      `INSERT INTO sales (
         invoice_number, customer_id, user_id, sale_date,
         subtotal, discount, total_amount, payment_method, status, notes
       ) VALUES ($1,$2,$3,NOW(),$4,$5,$6,$7,'completed',$8)
       RETURNING *`,
      [
        invoiceNumber,
        customer_id ? Number(customer_id) : null,
        userId,
        subtotal,
        disc,
        totalAmount,
        payment_method,
        notes ? notes.trim() : null,
      ]
    );
    const sale = saleRes.rows[0];

    for (const vi of verifiedItems) {
      const prevQty = vi.batch.quantity;
      const newQty = prevQty - vi.qty;

      await client.query(
        `INSERT INTO sale_items (sale_id, medicine_batch_id, quantity, unit_price, unit_cost, line_total)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [sale.id, vi.batch.id, vi.qty, vi.unitPrice, vi.unitCost, vi.lineTotal]
      );

      await client.query(
        'UPDATE medicine_batches SET quantity = $1 WHERE id = $2',
        [newQty, vi.batch.id]
      );

      await client.query(
        `INSERT INTO inventory_movements (
           medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity,
           reason, reference_type, reference_id, user_id
         ) VALUES ($1,'sale',$2,$3,$4,$5,'sale',$6,$7)`,
        [
          vi.batch.id,
          vi.qty,
          prevQty,
          newQty,
          `Sold on invoice ${invoiceNumber}`,
          sale.id,
          userId,
        ]
      );
    }

    return sale.id;
  });

  return getSaleById(saleId);
}

module.exports = {
  listSales,
  getSaleById,
  createSale,
};
