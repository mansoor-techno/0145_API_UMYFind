const app = require('./app');
const env = require('./config/env');
const pool = require('./config/db');

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Connected to MySQL');
  } catch (err) {
    console.error('Cannot connect to MySQL:', err.message);
    console.error('Check DB_* values in backend/.env and that MySQL is running.');
    process.exit(1);
  }

  // 0.0.0.0 so the Android emulator (10.0.2.2) and phones on the same Wi-Fi can reach it
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`UMYFind API running on http://localhost:${env.port}`);
  });
}

start();
