const app = require('./app');
const env = require('./config/env');
const { pool } = require('./config/db');

async function start() {
  try {
    await pool.query('SELECT NOW()');
    console.log(`Connected to PostgreSQL database "${env.db.database}" at ${env.db.host}:${env.db.port}`);
  } catch (err) {
    console.warn(`Warning: Could not connect to PostgreSQL immediately: ${err.message}`);
    console.warn('Make sure PostgreSQL is running and backend/.env contains valid DB credentials.');
  }

  const server = app.listen(env.port, () => {
    console.log(`MediFlow API server running on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    console.log('\nShutting down MediFlow server...');
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
