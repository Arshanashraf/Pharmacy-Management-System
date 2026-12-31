const { createRequire } = require('module');
const { spawn, spawnSync } = require('child_process');
const path = require('path');
const { Pool } = createRequire(path.join(__dirname, '../backend/package.json'))('pg');

const root = path.resolve(__dirname, '..');
const url = process.env.TEST_DATABASE_URL;
let database;
try { database = new URL(url).pathname.slice(1); } catch { /* handled below */ }
if (!url || !/^mediflow_test_[a-z0-9_]+$/.test(database || '')) {
  console.error('Set TEST_DATABASE_URL to a separate, empty mediflow_test_* database.');
  process.exit(1);
}

const env = {
  ...process.env,
  DATABASE_URL: url,
  PORT: '55123',
  CLIENT_URL: 'http://127.0.0.1:55124',
  VITE_API_URL: 'http://127.0.0.1:55123/api',
};
const tables = ['schema_migrations', 'users', 'categories', 'manufacturers', 'medicines',
  'medicine_batches', 'suppliers', 'customers', 'purchases', 'purchase_items',
  'sales', 'sale_items', 'inventory_movements', 'pharmacy_settings'];
const pool = new Pool({ connectionString: url });
const children = [];

function run(file) {
  const result = spawnSync(process.execPath, [file], {
    cwd: path.join(root, 'backend'), env, stdio: 'inherit',
  });
  if (result.status !== 0) throw new Error(file + ' failed');
}
async function counts() {
  const result = [];
  for (const table of tables) {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM ' + table);
    result.push(rows[0].count);
  }
  return JSON.stringify(result);
}
async function waitFor(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch { /* wait for startup */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('Service did not become ready: ' + url);
}
async function test() {
  const existing = await pool.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' LIMIT 1"
  );
  if (existing.rowCount) throw new Error('Test database is not empty. Use a new empty test database.');
  run('database/migrate.js');
  const migrated = await counts();
  run('database/migrate.js');
  if (migrated !== await counts()) throw new Error('Migration rerun changed row counts.');
  run('database/seed.js');
  const seeded = await counts();
  run('database/seed.js');
  if (seeded !== await counts()) throw new Error('Seed rerun changed row counts.');

  children.push(spawn(process.execPath, ['src/server.js'], { cwd: path.join(root, 'backend'), env, stdio: 'ignore' }));
  children.push(spawn(process.execPath, [path.join(root, 'frontend/node_modules/vite/bin/vite.js'),
    '--host', '127.0.0.1', '--port', '55124', '--strictPort'], {
    cwd: path.join(root, 'frontend'), env, stdio: 'ignore',
  }));
  const health = await (await waitFor('http://127.0.0.1:55123/api/health')).json();
  if (health.database !== 'connected') throw new Error('Database health check failed.');
  const page = await (await waitFor('http://127.0.0.1:55124/')).text();
  if (!page.includes('MediFlow')) throw new Error('Frontend HTML check failed.');
  const apiModule = await (await waitFor('http://127.0.0.1:55124/src/services/api.js')).text();
  if (!apiModule.includes('http://127.0.0.1:55123/api')) throw new Error('Frontend API URL check failed.');
  console.log('Setup checks passed. Staff-dependent seed transactions were not tested.');
}
test().catch(error => {
  console.error('Setup checks failed:', error.message);
  process.exitCode = 1;
}).finally(async () => {
  for (const child of children) child.kill();
  await pool.end();
});
