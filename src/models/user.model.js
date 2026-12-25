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
    reportCount: row.report_count === undefined ? undefined : Number(row.report_count),
    claimCount: row.claim_count === undefined ? undefined : Number(row.claim_count),
  };
}

async function findByEmail(email) {
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

async function existsByEmailOrNim(email, nim) {
  const { rows } = await pool.query(
    'SELECT email, nim FROM users WHERE email = $1 OR nim = $2',
    [email, nim],
  );
  return {
    emailTaken: rows.some((r) => r.email === email),
    nimTaken: rows.some((r) => r.nim === nim),
  };
}

async function create({ fullName, nim, email, phone, passwordHash, role = 'STUDENT' }) {
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, nim, email, phone, password_hash, role)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [fullName, nim, email, phone || null, passwordHash, role],
  );
  return rows[0];
}

const STUDENT_SELECT = `
  SELECT u.*,
         (SELECT COUNT(*) FROM item_reports r WHERE r.user_id = u.id) AS report_count,
         (SELECT COUNT(*) FROM claim_requests cr WHERE cr.claimant_id = u.id) AS claim_count
  FROM users u`;

/**
 * USR-1 and USR-5: students with their report counts, searched by name, NIM or email
 * and filtered by active status. filters: { q, active }
 */
async function searchStudents(filters, page, limit) {
  const where = ["u.role = 'STUDENT'"];
  const params = [];
  if (filters.q) {
    params.push(`%${filters.q}%`);
    const n = params.length;
    where.push(`(u.full_name ILIKE $${n} OR u.nim ILIKE $${n} OR u.email ILIKE $${n})`);
  }
  if (filters.active !== undefined) {
    params.push(filters.active);
    where.push(`u.is_active = $${params.length}`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const { rows: [{ total }] } = await pool.query(`SELECT COUNT(*) AS total FROM users u ${whereSql}`, params);
  const { rows } = await pool.query(
    `${STUDENT_SELECT} ${whereSql} ORDER BY u.full_name ASC, u.id ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit],
  );
  return {
    users: rows.map(toUser),
    page,
    total: Number(total),
    hasMore: page * limit < Number(total),
  };
}

async function findStudentWithCounts(id) {
  const { rows } = await pool.query(`${STUDENT_SELECT} WHERE u.id = $1 AND u.role = 'STUDENT'`, [id]);
  return rows[0] || null;
}

// Another account already using this email or NIM (for edits).
async function findConflicts(email, nim, exceptId) {
  const { rows } = await pool.query(
    'SELECT email, nim FROM users WHERE (email = $1 OR nim = $2) AND id <> $3',
    [email, nim, exceptId],
  );
  return {
    emailTaken: rows.some((r) => r.email === email),
    nimTaken: rows.some((r) => r.nim === nim),
  };
}

// USR-3: the admin edits a student's details and active status.
async function updateByAdmin(id, { fullName, nim, email, phone, isActive }) {
  await pool.query(
    'UPDATE users SET full_name = $1, nim = $2, email = $3, phone = $4, is_active = $5 WHERE id = $6',
    [fullName, nim, email, phone, isActive, id],
  );
}

// USR-6: every user edits their own name and phone.
async function updateProfile(id, { fullName, phone }) {
  await pool.query('UPDATE users SET full_name = $1, phone = $2 WHERE id = $3', [fullName, phone, id]);
}

async function updatePassword(id, passwordHash) {
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, id]);
}

async function remove(id) {
  await pool.query('DELETE FROM users WHERE id = $1', [id]);
}

module.exports = {
  toUser,
  findByEmail,
  findById,
  existsByEmailOrNim,
  create,
  searchStudents,
  findStudentWithCounts,
  findConflicts,
  updateByAdmin,
  updateProfile,
  updatePassword,
  remove,
};
