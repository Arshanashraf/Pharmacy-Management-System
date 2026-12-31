const { pool } = require('../src/config/db');

// Stable demo identifiers make reruns safe. Existing rows are never updated.
async function seed() {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('SELECT pg_advisory_xact_lock(734821907)');
    await db.query('INSERT INTO pharmacy_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING');

    for (const [name, description] of [
      ['Demo Wellness', 'Fictional demonstration category'],
      ['Demo First Aid', 'Fictional demonstration category'],
    ]) {
      await db.query('INSERT INTO categories (name, description) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [name, description]);
    }
    await db.query(
      'INSERT INTO manufacturers (name, country) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
      ['Demo Meridian Labs', 'Example']
    );
    await db.query(
      `INSERT INTO suppliers (name, contact_person, phone, email)
       VALUES ($1, $2, $3, $4) ON CONFLICT (name) DO NOTHING`,
      ['Demo Harbor Supply', 'Alex Example', '202-555-0140', 'supply@example.invalid']
    );
    await db.query(
      `INSERT INTO customers (full_name, phone, email)
       VALUES ($1, $2, $3) ON CONFLICT (phone) DO NOTHING`,
      ['Jamie Example', '202-555-0141', 'customer@example.invalid']
    );

    for (const [name, generic, category, barcode] of [
      ['Demo Relief 500', 'Paracetamol', 'Demo Wellness', 'MF-DEMO-001'],
      ['Demo Dressing Pack', 'Sterile dressing', 'Demo First Aid', 'MF-DEMO-002'],
    ]) {
      await db.query(
        `INSERT INTO medicines (name, generic_name, category_id, manufacturer_id, barcode)
         SELECT $1, $2, c.id, m.id, $3 FROM categories c CROSS JOIN manufacturers m
         WHERE c.name = $4 AND m.name = $5
         ON CONFLICT (barcode) DO NOTHING`,
        [name, generic, barcode, category, 'Demo Meridian Labs']
      );
    }

    const staff = await db.query(
      'SELECT id FROM users WHERE is_active = TRUE AND full_name = $1 ORDER BY id LIMIT 1',
      ['MediFlow Demo Staff']
    );
    if (!staff.rowCount) {
      console.log('Catalog seeded. Transaction examples require a MediFlow Demo Staff record.');
    } else {
      const existing = await db.query(
        "SELECT 1 FROM purchases WHERE purchase_number = 'MF-DEMO-P001' UNION ALL SELECT 1 FROM sales WHERE invoice_number = 'MF-DEMO-S001'"
      );
      if (!existing.rowCount) {
        const supplier = await db.query('SELECT id FROM suppliers WHERE name = $1', ['Demo Harbor Supply']);
        const customer = await db.query('SELECT id FROM customers WHERE phone = $1', ['202-555-0141']);
        const medicine = await db.query('SELECT id FROM medicines WHERE barcode = $1', ['MF-DEMO-001']);
        // Do not modify an existing batch or its stock.
        const batch = await db.query(
          `INSERT INTO medicine_batches
           (medicine_id, batch_number, purchase_price, selling_price, quantity, manufacturing_date, expiry_date)
           VALUES ($1, 'MF-DEMO-B001', 3, 5, 38, CURRENT_DATE - 30, CURRENT_DATE + 365)
           ON CONFLICT (medicine_id, batch_number) DO NOTHING RETURNING id`,
          [medicine.rows[0].id]
        );
        if (batch.rowCount) {
          const batchId = batch.rows[0].id;
          const purchase = await db.query(
            `INSERT INTO purchases (purchase_number, supplier_id, user_id, subtotal, total_amount)
             VALUES ('MF-DEMO-P001', $1, $2, 120, 120) RETURNING id`,
            [supplier.rows[0].id, staff.rows[0].id]
          );
          const sale = await db.query(
            `INSERT INTO sales (invoice_number, customer_id, user_id, subtotal, total_amount, payment_method)
             VALUES ('MF-DEMO-S001', $1, $2, 10, 10, 'cash') RETURNING id`,
            [customer.rows[0].id, staff.rows[0].id]
          );
          await db.query(
            'INSERT INTO purchase_items (purchase_id, medicine_batch_id, quantity, unit_cost, line_total) VALUES ($1, $2, 40, 3, 120)',
            [purchase.rows[0].id, batchId]
          );
          await db.query(
            'INSERT INTO sale_items (sale_id, medicine_batch_id, quantity, unit_price, unit_cost, line_total) VALUES ($1, $2, 2, 5, 3, 10)',
            [sale.rows[0].id, batchId]
          );
          await db.query(
            `INSERT INTO inventory_movements
             (medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity, reason, reference_type, reference_id, user_id)
             VALUES ($1, 'purchase', 40, 0, 40, 'Demo purchase', 'purchase', $2, $4),
                    ($1, 'sale', 2, 40, 38, 'Demo sale', 'sale', $3, $4)`,
            [batchId, purchase.rows[0].id, sale.rows[0].id, staff.rows[0].id]
          );
        } else {
          console.log('Existing demo batch found; transaction examples skipped.');
        }
      } else {
        console.log('Demo transaction identifiers already exist; transactions skipped.');
      }
    }
    await db.query('COMMIT');
    console.log('Demo seed complete.');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

seed().catch(error => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
