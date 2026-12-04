// Creates the umyfind database and all tables from schema.sql.
// Usage: npm run db:init
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });
  await connection.query(sql);
  await connection.end();
  console.log('Database and tables are ready.');
}

main().catch((err) => {
  console.error('Database init failed:', err.message);
  process.exit(1);
});
