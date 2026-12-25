// Rebuilds the demo data for the presentation (SAFE-4).
//   npm run db:demo
// Safe to run again at any time: only the demo accounts (@umyfind.test) and their
// reports and claims are removed and created again. Real accounts are not touched.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { Client } = require('pg');
const env = require('../src/config/env');

const DEMO_PASSWORD = 'Student12345';
const PHOTO_DIR = path.join(__dirname, 'demo');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

const students = [
  { key: 'aisyah', name: 'Aisyah Putri', nim: '20249900001', phone: '081200000001' },
  { key: 'rizky', name: 'Rizky Pratama', nim: '20249900002', phone: '081200000002' },
  { key: 'dewi', name: 'Dewi Lestari', nim: '20249900003', phone: '081200000003' },
  { key: 'budi', name: 'Budi Santoso', nim: '20249900004', phone: '081200000004' },
  { key: 'siti', name: 'Siti Rahma', nim: '20249900005', phone: null, active: false },
];

// "daysAgo" keeps the dates fresh whenever the script runs.
const reports = [
  {
    key: 'backpack', by: 'aisyah', type: 'FOUND', category: 'Bags', daysAgo: 1, photo: 'backpack',
    title: 'Blue backpack with yellow zipper', location: 'Library, 2nd floor',
    storage: 'Security post, Gedung AR Fachruddin', attributes: { color: 'Blue' }, showContact: true,
    description: 'Left on a chair near the reading tables. There are books inside.',
  },
  {
    key: 'keys', by: 'rizky', type: 'FOUND', category: 'Keys', daysAgo: 2, photo: 'keys',
    title: 'Two keys with a red tag', location: 'Motorcycle parking, Gedung F',
    storage: 'Security post, main gate', attributes: { key_count: '2', keychain: 'Red plastic tag' },
    description: 'Found on the ground next to the parking gate.',
  },
  {
    key: 'phone', by: 'budi', type: 'FOUND', category: 'Electronics', daysAgo: 4, photo: 'phone',
    title: 'Black smartphone with cracked screen', location: 'Cafeteria',
    storage: 'Student affairs office', attributes: { color: 'Black' }, status: 'CLAIMED',
    description: 'Still turned on when I found it under a table.',
  },
  {
    key: 'wallet', by: 'dewi', type: 'FOUND', category: 'Wallets and Cards', daysAgo: 6, photo: 'wallet',
    title: 'Brown leather wallet', location: 'Masjid KH Ahmad Dahlan',
    storage: 'Security post, Gedung AR Fachruddin', attributes: { color: 'Brown' }, status: 'RETURNED',
    description: 'Found near the shoe rack after the midday prayer.',
  },
  {
    key: 'bottle', by: 'rizky', type: 'FOUND', category: 'Others', daysAgo: 3, photo: 'bottle',
    title: 'Green water bottle', location: 'Sports hall', storage: 'Sports hall reception',
    description: 'Metal bottle with a white label.',
  },
  {
    key: 'calculator', by: 'aisyah', type: 'LOST', category: 'Electronics', daysAgo: 2, photo: 'calculator',
    title: 'Scientific calculator', location: 'Gedung F, room 302', showContact: true,
    attributes: { color: 'Dark grey' }, description: 'I left it on the desk after the calculus exam.',
  },
  {
    key: 'charger', by: 'dewi', type: 'LOST', category: 'Electronics', daysAgo: 1,
    title: 'Laptop charger 65W', location: 'Computer laboratory', attributes: { color: 'Black' },
    description: 'USB-C charger with a white sticker on the adapter.',
  },
  {
    key: 'card', by: 'rizky', type: 'LOST', category: 'Documents', daysAgo: 5,
    title: 'Student ID card (KTM)', location: 'Between the library and the cafeteria',
    attributes: { document_type: 'KTM', name_on_document: 'Rizky Pratama' }, showContact: true,
  },
  {
    key: 'jacket', by: 'budi', type: 'LOST', category: 'Clothing and Accessories', daysAgo: 7,
    title: 'Grey hooded jacket', location: 'Sports hall', attributes: { size: 'L', color: 'Grey' },
  },
  {
    key: 'duplicate', by: 'budi', type: 'LOST', category: 'Clothing and Accessories', daysAgo: 7,
    title: 'Grey jacket (posted twice)', location: 'Sports hall', status: 'CLOSED',
  },
];

const claims = [
  {
    report: 'backpack', by: 'dewi', hoursAgo: 20,
    proof: 'The front pocket has a calculus book with my name, Dewi, on the first page.',
  },
  {
    report: 'backpack', by: 'budi', hoursAgo: 10,
    proof: 'I think it is mine, my backpack is also blue and I was in the library.',
  },
  {
    report: 'keys', by: 'aisyah', hoursAgo: 30,
    proof: 'The red tag has the number 14 written on the back, it is my room number.',
  },
  {
    report: 'phone', by: 'dewi', hoursAgo: 80, status: 'APPROVED', reviewedHoursAgo: 40,
    proof: 'The lock screen shows a yellow sun and the screen is cracked at the top right.',
    note: 'The student unlocked the phone in front of us.',
  },
  {
    report: 'phone', by: 'rizky', hoursAgo: 70, status: 'REJECTED', reviewedHoursAgo: 40,
    proof: 'I lost a black phone in the cafeteria on the same day around noon.',
    note: 'Another claim was approved',
  },
  {
    report: 'wallet', by: 'budi', hoursAgo: 130, status: 'APPROVED', reviewedHoursAgo: 110,
    proof: 'There is a blue bank card and a photo of my family in the inside pocket.',
    note: 'The name on the card matches the KTM.',
  },
];

const email = (key) => `${key}@umyfind.test`;

async function rebuild(client) {
  const { rows: [admin] } = await client.query("SELECT id FROM users WHERE role = 'ADMIN' ORDER BY id LIMIT 1");
  if (!admin) throw new Error('Run "npm run db:seed" first: the admin account is missing.');
  const { rows: categoryRows } = await client.query('SELECT id, name FROM categories');
  const categoryIds = Object.fromEntries(categoryRows.map((c) => [c.name, c.id]));

  // 1. Remove the old demo data (claims on demo reports go with them).
  const demoUsers = "(SELECT id FROM users WHERE email LIKE '%@umyfind.test')";
  await client.query(`DELETE FROM claim_requests WHERE claimant_id IN ${demoUsers}`);
  await client.query(`DELETE FROM item_reports WHERE user_id IN ${demoUsers}`);
  await client.query("DELETE FROM users WHERE email LIKE '%@umyfind.test'");

  // 2. Students
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const userIds = {};
  for (const s of students) {
    const { rows } = await client.query(
      `INSERT INTO users (full_name, nim, email, phone, password_hash, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [s.name, s.nim, email(s.key), s.phone, passwordHash, s.active !== false],
    );
    userIds[s.key] = rows[0].id;
  }

  // 3. Reports, oldest first so the newest gets the highest id
  const reportIds = {};
  for (const r of [...reports].sort((a, b) => b.daysAgo - a.daysAgo)) {
    const categoryId = categoryIds[r.category];
    if (!categoryId) throw new Error(`Category "${r.category}" is missing. Run "npm run db:seed" first.`);
    const { rows } = await client.query(
      `INSERT INTO item_reports
         (user_id, category_id, type, title, description, location, event_date, storage_location,
          photo_url, attributes, show_contact, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE - $7::int, $8, $9, $10, $11, $12::report_status,
               NOW() - make_interval(days => $7::int),
               CASE WHEN $12::report_status = 'RETURNED' THEN NOW() ELSE NOW() - make_interval(days => $7::int) END)
       RETURNING id`,
      [
        userIds[r.by], categoryId, r.type, r.title, r.description || null, r.location, r.daysAgo,
        r.storage || null, r.photo ? `/uploads/demo_${r.photo}.jpg` : null,
        JSON.stringify(r.attributes || {}), Boolean(r.showContact), r.status || 'OPEN',
      ],
    );
    reportIds[r.key] = rows[0].id;
  }

  // 4. Claims
  for (const c of claims) {
    const reviewed = Boolean(c.status);
    await client.query(
      `INSERT INTO claim_requests
         (report_id, claimant_id, proof_description, contact_phone, status, admin_note,
          reviewed_by, reviewed_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7,
               NOW() - make_interval(hours => $8::int),
               NOW() - make_interval(hours => $9::int),
               NOW() - make_interval(hours => COALESCE($8::int, $9::int)))`,
      [
        reportIds[c.report], userIds[c.by], c.proof, students.find((s) => s.key === c.by).phone,
        c.status || 'PENDING', c.note || null, reviewed ? admin.id : null,
        reviewed ? c.reviewedHoursAgo : null, c.hoursAgo,
      ],
    );
  }
}

async function main() {
  const client = new Client({ connectionString: env.databaseUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await rebuild(client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }

  // 5. Photos: deleting a demo report in the app removes its file, so copy them again.
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  for (const file of fs.readdirSync(PHOTO_DIR)) {
    fs.copyFileSync(path.join(PHOTO_DIR, file), path.join(UPLOAD_DIR, `demo_${file}`));
  }
  console.log(`Demo data ready: ${students.length} students, ${reports.length} reports, ${claims.length} claims.`);
  console.log(`Log in as ${email('aisyah')} / ${DEMO_PASSWORD}`);
}

main().catch((err) => {
  console.error('Demo data failed:', err.message);
  process.exit(1);
});
