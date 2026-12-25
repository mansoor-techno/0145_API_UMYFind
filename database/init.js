// Runs one SQL file from this folder against the PostgreSQL database in DATABASE_URL.
//   npm run db:init  -> schema.sql (creates the tables)
//   npm run db:seed  -> seed.sql   (admin account and default categories)
// You can also paste both files into the SQL Editor of the Neon console.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const env = require('../src/config/env');

async function main() {
  const file = process.argv[2] || 'schema.sql';
  const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const client = new Client({ connectionString: env.databaseUrl });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
  console.log(`${file} ran successfully.`);
}

main().catch((err) => {
  console.error('Database script failed:', err.message);
  process.exit(1);
});
