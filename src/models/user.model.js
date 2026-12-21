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
    const like = `%${filters.q}%`;
    where.push('(u.full_name LIKE ? OR u.nim LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like);
  }
  if (filters.active !== undefined) {
    where.push('u.is_active = ?');
    params.push(filters.active);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users u ${whereSql}`, params);
  const [rows] = await pool.query(
    `${STUDENT_SELECT} ${whereSql} ORDER BY u.full_name ASC, u.id ASC LIMIT ? OFFSET ?`,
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
  const [rows] = await pool.query(`${STUDENT_SELECT} WHERE u.id = ? AND u.role = 'STUDENT'`, [id]);
  return rows[0] || null;
}

// Another account already using this email or NIM (for edits).
async function findConflicts(email, nim, exceptId) {
  const [rows] = await pool.query(
    'SELECT email, nim FROM users WHERE (email = ? OR nim = ?) AND id <> ?',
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
    'UPDATE users SET full_name = ?, nim = ?, email = ?, phone = ?, is_active = ? WHERE id = ?',
    [fullName, nim, email, phone, isActive, id],
  );
}

// USR-6: every user edits their own name and phone.
async function updateProfile(id, { fullName, phone }) {
  await pool.query('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [fullName, phone, id]);
}

async function updatePassword(id, passwordHash) {
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}

async function remove(id) {
  await pool.query('DELETE FROM users WHERE id = ?', [id]);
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
