// Runs one SQL file from this folder against MySQL.
//   npm run db:init  -> schema.sql (creates the umyfind database and tables)
//   npm run db:seed  -> seed.sql   (admin account and default categories)
// You can also import both files in phpMyAdmin instead.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

async function main() {
  const file = process.argv[2] || 'schema.sql';
  const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });
  await connection.query(sql);
  await connection.end();
  console.log(`${file} ran successfully.`);
}

main().catch((err) => {
  console.error('Database script failed:', err.message);
  process.exit(1);
});
