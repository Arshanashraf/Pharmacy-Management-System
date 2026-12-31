const fs = require('fs');
const path = require('path');
const { pool } = require('../src/config/db');

const directory = path.join(__dirname, 'migrations');
const applicationTables = [
  'users', 'categories', 'manufacturers', 'medicines', 'medicine_batches',
  'suppliers', 'customers', 'purchases', 'purchase_items', 'sales',
  'sale_items', 'inventory_movements', 'pharmacy_settings',
];

async function migrate() {
  const files = fs.readdirSync(directory).filter(f => /^\d+_.+\.sql$/.test(f)).sort();
  if (!files.length) throw new Error('No numbered migration files found.');
  const client = await pool.connect();
  try {
    // Serialize initialization and migration runs in the same database.
    await client.query('BEGIN');
    try {
      await client.query('SELECT pg_advisory_xact_lock(734821906)');
      const tracking = await client.query("SELECT to_regclass('schema_migrations') AS name");
      const initialApplied = tracking.rows[0].name
        ? await client.query("SELECT 1 FROM schema_migrations WHERE filename = '001_initial_schema.sql'")
        : { rowCount: 0 };
      if (!initialApplied.rowCount) {
        const existing = await client.query(
          'SELECT name FROM unnest($1::text[]) AS name WHERE to_regclass(name) IS NOT NULL',
          [applicationTables]
        );
        if (existing.rowCount) {
          throw new Error('Existing MediFlow tables have no migration history. Review the schema before baselining; no changes were made.');
        }
      }
      await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      for (const file of files) {
        const applied = await client.query('SELECT 1 FROM schema_migrations WHERE filename = $1', [file]);
        if (applied.rowCount) {
          console.log('[SKIP]', file);
          continue;
        }
        console.log('[APPLY]', file);
        await client.query(fs.readFileSync(path.join(directory, file), 'utf8'));
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      }
      await client.query('COMMIT');
      console.log('Migrations complete.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    client.release();
  }
}

migrate().catch(error => {
  console.error('Migration failed:', error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
