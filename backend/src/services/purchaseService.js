const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const {
  parsePagination,
  buildPaginationMeta,
  generateDocumentNumber,
  safeMoney,
} = require('../utils/apiFeatures');

async function listPurchases(params = {}) {
  const { page, limit, offset } = parsePagination(params, 15);
  const search = (params.search || '').trim();
  const supplierId = params.supplier_id ? Number(params.supplier_id) : null;
  const startDate = params.start_date || null;
  const endDate = params.end_date || null;

  const conditions = [];
  const values = [];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(`(p.purchase_number ILIKE $${values.length} OR s.name ILIKE $${values.length})`);
  }
  if (supplierId) {
    values.push(supplierId);
    conditions.push(`p.supplier_id = $${values.length}`);
  }
  if (startDate) {
    values.push(startDate);
    conditions.push(`p.purchase_date::date >= $${values.length}::date`);
  }
  if (endDate) {
    values.push(endDate);
    conditions.push(`p.purchase_date::date <= $${values.length}::date`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM purchases p
     INNER JOIN suppliers s ON s.id = p.supplier_id
     ${where}`,
    values
  );

  const dataValues = [...values, limit, offset];
  const { rows } = await query(
    `SELECT p.*,
            s.name AS supplier_name,
            s.is_active AS supplier_active,
            u.full_name AS created_by,
            COUNT(pi.id)::int AS item_count,
            COALESCE(SUM(pi.quantity), 0)::int AS total_units
     FROM purchases p
     INNER JOIN suppliers s ON s.id = p.supplier_id
     INNER JOIN users u ON u.id = p.user_id
     LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
     ${where}
     GROUP BY p.id, s.name, s.is_active, u.full_name
     ORDER BY p.purchase_date DESC, p.id DESC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: rows,
    pagination: buildPaginationMeta(countRes.rows[0].total, page, limit),
  };
}

async function getPurchaseById(id) {
  const { rows } = await query(
    `SELECT p.*,
            s.name AS supplier_name, s.contact_person, s.phone AS supplier_phone,
            s.email AS supplier_email, s.address AS supplier_address,
            u.full_name AS created_by
     FROM purchases p
     INNER JOIN suppliers s ON s.id = p.supplier_id
     INNER JOIN users u ON u.id = p.user_id
     WHERE p.id = $1`,
    [id]
  );

  if (rows.length === 0) {
    throw new AppError('Purchase order not found.', 404);
  }

  const items = await query(
    `SELECT pi.*, b.batch_number, b.expiry_date, b.manufacturing_date,
            m.id AS medicine_id, m.name AS medicine_name, m.generic_name, m.unit
     FROM purchase_items pi
     INNER JOIN medicine_batches b ON b.id = pi.medicine_batch_id
     INNER JOIN medicines m ON m.id = b.medicine_id
     WHERE pi.purchase_id = $1
     ORDER BY pi.id ASC`,
    [id]
  );

  return { ...rows[0], items: items.rows };
}

/**
 * Confirms a new purchase inside a PostgreSQL transaction:
 * 1. Validates supplier & items.
 * 2. Inserts purchase header.
 * 3. Creates or updates each medicine batch (with FOR UPDATE lock if existing).
 * 4. Inserts purchase_items records.
 * 5. Records inventory_movements audit entries.
 * All steps commit together or roll back cleanly on any failure.
 */
async function createPurchase({ supplier_id, items, discount = 0, notes = '', purchase_date }, userId) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('At least one purchase item is required.', 400);
  }

  const purchaseId = await withTransaction(async (client) => {
    const supRes = await client.query(
      'SELECT id, name, is_active FROM suppliers WHERE id = $1',
      [Number(supplier_id)]
    );
    if (supRes.rows.length === 0) {
      throw new AppError('Selected supplier not found.', 404);
    }
    if (!supRes.rows[0].is_active) {
      throw new AppError('Cannot create a new purchase for an inactive supplier.', 400);
    }

    const purchaseNumber = await generateDocumentNumber(client, 'purchases', 'purchase_number', 'PO');

    let subtotal = 0;
    const processedItems = [];

    for (const item of items) {
      const medicineId = Number(item.medicine_id);
      const batchNumber = String(item.batch_number || '').trim();
      const qty = Number(item.quantity);
      const unitCost = safeMoney(item.unit_cost);
      const sellingPrice = item.selling_price !== undefined ? safeMoney(item.selling_price) : null;

      if (!medicineId || !batchNumber) {
        throw new AppError('Each item must specify a medicine and batch number.', 400);
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new AppError(`Invalid quantity for batch "${batchNumber}".`, 400);
      }
      if (unitCost < 0) {
        throw new AppError(`Unit purchase price cannot be negative for batch "${batchNumber}".`, 400);
      }

      const medCheck = await client.query(
        'SELECT id, name FROM medicines WHERE id = $1',
        [medicineId]
      );
      if (medCheck.rows.length === 0) {
        throw new AppError(`Medicine ID ${medicineId} not found.`, 404);
      }

      const lineTotal = safeMoney(unitCost * qty);
      subtotal = safeMoney(subtotal + lineTotal);

      processedItems.push({
        medicineId,
        medicineName: medCheck.rows[0].name,
        batchNumber,
        qty,
        unitCost,
        sellingPrice,
        manufacturingDate: item.manufacturing_date || null,
        expiryDate: item.expiry_date || null,
        lineTotal,
      });
    }

    const disc = safeMoney(discount);
    if (disc < 0 || disc > subtotal) {
      throw new AppError('Discount must be between 0 and the subtotal.', 400);
    }
    const totalAmount = safeMoney(subtotal - disc);

    const pRes = await client.query(
      `INSERT INTO purchases (
         purchase_number, supplier_id, user_id, purchase_date,
         subtotal, discount, total_amount, status, notes
       ) VALUES ($1,$2,$3,COALESCE($4::timestamptz, NOW()),$5,$6,$7,'confirmed',$8)
       RETURNING *`,
      [
        purchaseNumber,
        Number(supplier_id),
        userId,
        purchase_date || null,
        subtotal,
        disc,
        totalAmount,
        notes ? notes.trim() : null,
      ]
    );
    const purchase = pRes.rows[0];

    for (const item of processedItems) {
      const existingBatch = await client.query(
        `SELECT * FROM medicine_batches
         WHERE medicine_id = $1 AND batch_number = $2
         FOR UPDATE`,
        [item.medicineId, item.batchNumber]
      );

      let batchId;
      let prevQty = 0;
      let newQty = item.qty;

      if (existingBatch.rows.length > 0) {
        const b = existingBatch.rows[0];
        batchId = b.id;
        prevQty = b.quantity;
        newQty = prevQty + item.qty;
        const nextSelling = item.sellingPrice !== null && item.sellingPrice > 0
          ? item.sellingPrice
          : Number(b.selling_price);

        await client.query(
          `UPDATE medicine_batches
           SET quantity = $1,
               purchase_price = $2,
               selling_price = $3
           WHERE id = $4`,
          [newQty, item.unitCost, nextSelling, batchId]
        );
      } else {
        if (!item.manufacturingDate || !item.expiryDate) {
          throw new AppError(
            `Manufacturing and expiry dates are required for new batch "${item.batchNumber}" (${item.medicineName}).`,
            400
          );
        }
        if (new Date(item.expiryDate) <= new Date(item.manufacturingDate)) {
          throw new AppError(
            `Expiry date must be after manufacturing date for batch "${item.batchNumber}".`,
            400
          );
        }
        const finalSellPrice = item.sellingPrice !== null && item.sellingPrice >= 0
          ? item.sellingPrice
          : safeMoney(item.unitCost * 1.4);

        const newBatchRes = await client.query(
          `INSERT INTO medicine_batches (
             medicine_id, batch_number, purchase_price, selling_price,
             quantity, manufacturing_date, expiry_date
           ) VALUES ($1,$2,$3,$4,$5,$6,$7)
           RETURNING id`,
          [
            item.medicineId,
            item.batchNumber,
            item.unitCost,
            finalSellPrice,
            item.qty,
            item.manufacturingDate,
            item.expiryDate,
          ]
        );
        batchId = newBatchRes.rows[0].id;
      }

      await client.query(
        `INSERT INTO purchase_items (purchase_id, medicine_batch_id, quantity, unit_cost, line_total)
         VALUES ($1,$2,$3,$4,$5)`,
        [purchase.id, batchId, item.qty, item.unitCost, item.lineTotal]
      );

      await client.query(
        `INSERT INTO inventory_movements (
           medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity,
           reason, reference_type, reference_id, user_id
         ) VALUES ($1,'purchase',$2,$3,$4,$5,'purchase',$6,$7)`,
        [
          batchId,
          item.qty,
          prevQty,
          newQty,
          `Received stock via ${purchaseNumber} from ${supRes.rows[0].name}`,
          purchase.id,
          userId,
        ]
      );
    }

    return purchase.id;
  });

  return getPurchaseById(purchaseId);
}

module.exports = {
  listPurchases,
  getPurchaseById,
  createPurchase,
};
