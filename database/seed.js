// Inserts the admin account (AUTHZ-6) and the default categories (CAT-6).
// Safe to run more than once: existing rows are skipped.
// Usage: npm run db:seed
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');

const ADMIN = {
  fullName: 'UMYFind Admin',
  email: 'admin@umyfind.ac.id',
  password: 'Admin12345',
};

const field = (key, label, type = 'text', required = false) => ({ key, label, type, required });

const CATEGORIES = [
  { name: 'Electronics', icon: 'electronics', fields: [field('brand', 'Brand'), field('color', 'Color'), field('serial_number', 'Serial number')] },
  { name: 'Wallets and Cards', icon: 'wallet', fields: [field('color', 'Color'), field('brand', 'Brand')] },
  { name: 'Keys', icon: 'key', fields: [field('key_count', 'Number of keys', 'number'), field('keychain', 'Keychain description')] },
  { name: 'Bags', icon: 'bag', fields: [field('brand', 'Brand'), field('color', 'Color')] },
  { name: 'Books and Stationery', icon: 'book', fields: [field('subject', 'Title or subject')] },
  { name: 'Clothing and Accessories', icon: 'clothing', fields: [field('size', 'Size'), field('color', 'Color')] },
  { name: 'Documents', icon: 'document', fields: [field('document_type', 'Document type', 'text', true), field('name_on_document', 'Name on document')] },
  { name: 'Others', icon: 'other', fields: [] },
];

async function main() {
  const hash = await bcrypt.hash(ADMIN.password, 10);
  await pool.query(
    `INSERT IGNORE INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'ADMIN')`,
    [ADMIN.fullName, ADMIN.email, hash],
  );

  for (const c of CATEGORIES) {
    await pool.query(
      'INSERT IGNORE INTO categories (name, icon, custom_fields) VALUES (?, ?, ?)',
      [c.name, c.icon, JSON.stringify(c.fields)],
    );
  }

  console.log(`Seed done. Admin login: ${ADMIN.email} / ${ADMIN.password}`);
  await pool.end();
}

main().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await pool.end();
  process.exit(1);
});
