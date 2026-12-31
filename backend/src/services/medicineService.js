const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { parsePagination, buildPaginationMeta } = require('../utils/apiFeatures');

const SORT_MAP = {
  name_asc: 'mis.medicine_name ASC',
  name_desc: 'mis.medicine_name DESC',
  price_asc: 'COALESCE(mis.min_selling_price, 0) ASC',
  price_desc: 'COALESCE(mis.max_selling_price, 0) DESC',
  quantity_asc: 'mis.sellable_quantity ASC',
  quantity_desc: 'mis.sellable_quantity DESC',
  expiry_asc: 'mis.nearest_expiry_date ASC NULLS LAST',
  expiry_desc: 'mis.nearest_expiry_date DESC NULLS LAST',
};

async function listMedicines(params = {}) {
  const { page, limit, offset } = parsePagination(params, 12);
  const search = (params.search || '').trim();
  const categoryId = params.category_id ? Number(params.category_id) : null;
  const manufacturerId = params.manufacturer_id ? Number(params.manufacturer_id) : null;
  const stockStatus = params.stock_status || '';
  const sortKey = SORT_MAP[params.sort] || SORT_MAP.name_asc;

  const conditions = ['mis.is_active = TRUE'];
  const values = [];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(mis.medicine_name ILIKE $${values.length} OR mis.generic_name ILIKE $${values.length} OR COALESCE(mis.barcode,'') ILIKE $${values.length} OR mis.category_name ILIKE $${values.length})`
    );
  }
  if (categoryId) {
    values.push(categoryId);
    conditions.push(`mis.category_id = $${values.length}`);
  }
  if (manufacturerId) {
    values.push(manufacturerId);
    conditions.push(`mis.manufacturer_id = $${values.length}`);
  }
  if (stockStatus === 'low') {
    conditions.push('mis.sellable_quantity > 0 AND mis.sellable_quantity <= mis.reorder_level');
  } else if (stockStatus === 'out') {
    conditions.push('mis.sellable_quantity = 0');
  } else if (stockStatus === 'in_stock') {
    conditions.push('mis.sellable_quantity > mis.reorder_level');
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM medicine_inventory_summary mis ${where}`,
    values
  );
  const total = countRes.rows[0].total;

  const dataValues = [...values, limit, offset];
  const { rows } = await query(
    `SELECT mis.*,
            (SELECT b.batch_number
             FROM medicine_batches b
             WHERE b.medicine_id = mis.medicine_id AND b.quantity > 0 AND b.expiry_date > CURRENT_DATE
             ORDER BY b.expiry_date ASC LIMIT 1) AS primary_batch_number
     FROM medicine_inventory_summary mis
     ${where}
     ORDER BY ${sortKey}
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: rows,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getMedicineById(id) {
  const medRes = await query(
    `SELECT m.*,
            c.name AS category_name,
            mf.name AS manufacturer_name,
            mis.batch_count, mis.total_quantity, mis.sellable_quantity,
            mis.expired_quantity, mis.inventory_cost_value, mis.inventory_retail_value,
            mis.nearest_expiry_date, mis.min_selling_price, mis.max_selling_price, mis.avg_selling_price
     FROM medicines m
     INNER JOIN categories c ON c.id = m.category_id
     INNER JOIN manufacturers mf ON mf.id = m.manufacturer_id
     LEFT JOIN medicine_inventory_summary mis ON mis.medicine_id = m.id
     WHERE m.id = $1`,
    [id]
  );

  if (medRes.rows.length === 0) {
    throw new AppError('Medicine not found.', 404);
  }

  const batchesRes = await query(
    `SELECT b.*,
            CASE
              WHEN b.expiry_date <= CURRENT_DATE THEN 'expired'
              WHEN b.expiry_date <= CURRENT_DATE + INTERVAL '60 days' THEN 'near_expiry'
              WHEN b.quantity = 0 THEN 'out_of_stock'
              ELSE 'active'
            END AS batch_status,
            (b.expiry_date - CURRENT_DATE)::int AS days_to_expiry
     FROM medicine_batches b
     WHERE b.medicine_id = $1
     ORDER BY b.expiry_date ASC`,
    [id]
  );

  const movementsRes = await query(
    `SELECT im.*, b.batch_number, u.full_name AS performed_by
     FROM inventory_movements im
     INNER JOIN medicine_batches b ON b.id = im.medicine_batch_id
     LEFT JOIN users u ON u.id = im.user_id
     WHERE b.medicine_id = $1
     ORDER BY im.created_at DESC
     LIMIT 25`,
    [id]
  );

  return {
    ...medRes.rows[0],
    batches: batchesRes.rows,
    recent_movements: movementsRes.rows,
  };
}

async function createMedicine(payload, userId) {
  return withTransaction(async (client) => {
    const medRes = await client.query(
      `INSERT INTO medicines (
         name, generic_name, category_id, manufacturer_id,
         barcode, reorder_level, unit, requires_prescription, description
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        payload.name.trim(),
        payload.generic_name.trim(),
        Number(payload.category_id),
        Number(payload.manufacturer_id),
        payload.barcode ? payload.barcode.trim() : null,
        Number(payload.reorder_level ?? 10),
        payload.unit ? payload.unit.trim() : 'pack',
        Boolean(payload.requires_prescription),
        payload.description ? payload.description.trim() : null,
      ]
    );
    const medicine = medRes.rows[0];

    let initialBatch = null;
    if (payload.batch_number && payload.batch_number.trim()) {
      const qty = Number(payload.quantity ?? 0);
      const purchasePrice = Number(payload.purchase_price ?? 0);
      const sellingPrice = Number(payload.selling_price ?? 0);
      const mfgDate = payload.manufacturing_date;
      const expDate = payload.expiry_date;

      if (!mfgDate || !expDate) {
        throw new AppError('Manufacturing date and expiry date are required for the initial batch.', 400);
      }
      if (new Date(expDate) <= new Date(mfgDate)) {
        throw new AppError('Expiry date must be after the manufacturing date.', 400);
      }
      if (qty < 0 || purchasePrice < 0 || sellingPrice < 0) {
        throw new AppError('Prices and quantity cannot be negative.', 400);
      }

      const bRes = await client.query(
        `INSERT INTO medicine_batches (
           medicine_id, batch_number, purchase_price, selling_price,
           quantity, manufacturing_date, expiry_date
         ) VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING *`,
        [medicine.id, payload.batch_number.trim(), purchasePrice, sellingPrice, qty, mfgDate, expDate]
      );
      initialBatch = bRes.rows[0];

      if (qty > 0) {
        await client.query(
          `INSERT INTO inventory_movements (
             medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity,
             reason, reference_type, reference_id, user_id
           ) VALUES ($1,'adjustment_in',$2,0,$2,'Initial stock entry on medicine creation','medicine',$3,$4)`,
          [initialBatch.id, qty, medicine.id, userId]
        );
      }
    }

    return { ...medicine, initial_batch: initialBatch };
  });
}

async function updateMedicine(id, payload) {
  const existing = await query('SELECT * FROM medicines WHERE id = $1', [id]);
  if (existing.rows.length === 0) {
    throw new AppError('Medicine not found.', 404);
  }
  const cur = existing.rows[0];
  const { rows } = await query(
    `UPDATE medicines
     SET name = $1,
         generic_name = $2,
         category_id = $3,
         manufacturer_id = $4,
         barcode = $5,
         reorder_level = $6,
         unit = $7,
         requires_prescription = $8,
         description = $9
     WHERE id = $10
     RETURNING *`,
    [
      payload.name !== undefined ? payload.name.trim() : cur.name,
      payload.generic_name !== undefined ? payload.generic_name.trim() : cur.generic_name,
      payload.category_id !== undefined ? Number(payload.category_id) : cur.category_id,
      payload.manufacturer_id !== undefined ? Number(payload.manufacturer_id) : cur.manufacturer_id,
      payload.barcode !== undefined ? (payload.barcode ? payload.barcode.trim() : null) : cur.barcode,
      payload.reorder_level !== undefined ? Number(payload.reorder_level) : cur.reorder_level,
      payload.unit !== undefined ? payload.unit.trim() : cur.unit,
      payload.requires_prescription !== undefined ? Boolean(payload.requires_prescription) : cur.requires_prescription,
      payload.description !== undefined ? (payload.description ? payload.description.trim() : null) : cur.description,
      id,
    ]
  );
  return rows[0];
}

async function addBatch(medicineId, payload, userId) {
  return withTransaction(async (client) => {
    const med = await client.query('SELECT id, name FROM medicines WHERE id = $1', [medicineId]);
    if (med.rows.length === 0) {
      throw new AppError('Medicine not found.', 404);
    }
    const qty = Number(payload.quantity ?? 0);
    if (new Date(payload.expiry_date) <= new Date(payload.manufacturing_date)) {
      throw new AppError('Expiry date must be after the manufacturing date.', 400);
    }

    const { rows } = await client.query(
      `INSERT INTO medicine_batches (
         medicine_id, batch_number, purchase_price, selling_price,
         quantity, manufacturing_date, expiry_date
       ) VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [
        medicineId,
        payload.batch_number.trim(),
        Number(payload.purchase_price),
        Number(payload.selling_price),
        qty,
        payload.manufacturing_date,
        payload.expiry_date,
      ]
    );
    const batch = rows[0];

    if (qty > 0) {
      await client.query(
        `INSERT INTO inventory_movements (
           medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity,
           reason, reference_type, reference_id, user_id
         ) VALUES ($1,'adjustment_in',$2,0,$2,'Manual new batch added','batch',$3,$4)`,
        [batch.id, qty, batch.id, userId]
      );
    }

    return batch;
  });
}

async function deleteMedicine(id) {
  return withTransaction(async (client) => {
    const med = await client.query('SELECT id, name FROM medicines WHERE id = $1', [id]);
    if (med.rows.length === 0) {
      throw new AppError('Medicine not found.', 404);
    }

    const linked = await client.query(
      `SELECT
         (SELECT COUNT(*)::int FROM sale_items si
          INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
          WHERE b.medicine_id = $1) AS sale_refs,
         (SELECT COUNT(*)::int FROM purchase_items pi
          INNER JOIN medicine_batches b ON b.id = pi.medicine_batch_id
          WHERE b.medicine_id = $1) AS purchase_refs`,
      [id]
    );

    const { sale_refs: saleRefs, purchase_refs: purchaseRefs } = linked.rows[0];
    if (saleRefs > 0 || purchaseRefs > 0) {
      await client.query('UPDATE medicines SET is_active = FALSE WHERE id = $1', [id]);
      return {
        archived: true,
        message: `"${med.rows[0].name}" has historical transaction records (${saleRefs} sales, ${purchaseRefs} purchases), so it was archived instead of permanently deleted.`,
      };
    }

    await client.query(
      `DELETE FROM inventory_movements
       WHERE medicine_batch_id IN (SELECT id FROM medicine_batches WHERE medicine_id = $1)`,
      [id]
    );
    await client.query('DELETE FROM medicine_batches WHERE medicine_id = $1', [id]);
    await client.query('DELETE FROM medicines WHERE id = $1', [id]);

    return { deleted: true, message: `"${med.rows[0].name}" deleted successfully.` };
  });
}

module.exports = {
  listMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  addBatch,
  deleteMedicine,
};
