const app = require('./app');
const env = require('./config/env');
const pool = require('./config/db');

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Connected to PostgreSQL');
  } catch (err) {
    console.error('Cannot connect to PostgreSQL:', err.message);
    console.error('Check DATABASE_URL in .env and your internet connection.');
    process.exit(1);
  }

  // 0.0.0.0 so the Android emulator (10.0.2.2) and phones on the same Wi-Fi can reach it
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`UMYFind API running on http://localhost:${env.port}`);
  });
}

start();
