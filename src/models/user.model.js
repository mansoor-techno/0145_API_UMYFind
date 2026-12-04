const pool = require('../config/db');

// Converts a database row into the JSON shape the app receives.
// password_hash is never included (AUTH-4).
function toUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    nim: row.nim,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

async function findByEmail(email) {
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  return rows[0] || null;
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
  return rows[0] || null;
}

async function existsByEmailOrNim(email, nim) {
  const [rows] = await pool.query(
    'SELECT email, nim FROM users WHERE email = ? OR nim = ?',
    [email, nim],
  );
  return {
    emailTaken: rows.some((r) => r.email === email),
    nimTaken: rows.some((r) => r.nim === nim),
  };
}

async function create({ fullName, nim, email, phone, passwordHash, role = 'STUDENT' }) {
  const [result] = await pool.query(
    `INSERT INTO users (full_name, nim, email, phone, password_hash, role)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [fullName, nim, email, phone || null, passwordHash, role],
  );
  return findById(result.insertId);
}

module.exports = { toUser, findByEmail, findById, existsByEmailOrNim, create };
