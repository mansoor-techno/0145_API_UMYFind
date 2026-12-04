const pool = require('../config/db');

function parseFields(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return [];
}

function toCategory(row) {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    customFields: parseFields(row.custom_fields),
    reportCount: Number(row.report_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SELECT_WITH_COUNT = `
  SELECT c.*, COUNT(r.id) AS report_count
  FROM categories c
  LEFT JOIN item_reports r ON r.category_id = c.id`;

// CAT-2 and CAT-5: list with report count, optional search by name
async function findAll(q) {
  const params = [];
  let where = '';
  if (q) {
    where = 'WHERE c.name LIKE ?';
    params.push(`%${q}%`);
  }
  const [rows] = await pool.query(
    `${SELECT_WITH_COUNT} ${where} GROUP BY c.id ORDER BY c.name`,
    params,
  );
  return rows.map(toCategory);
}

async function findById(id) {
  const [rows] = await pool.query(`${SELECT_WITH_COUNT} WHERE c.id = ? GROUP BY c.id`, [id]);
  return rows[0] ? toCategory(rows[0]) : null;
}

async function nameTaken(name, exceptId = 0) {
  const [rows] = await pool.query('SELECT id FROM categories WHERE name = ? AND id <> ?', [name, exceptId]);
  return rows.length > 0;
}

async function create({ name, icon, customFields }) {
  const [result] = await pool.query(
    'INSERT INTO categories (name, icon, custom_fields) VALUES (?, ?, ?)',
    [name, icon, JSON.stringify(customFields)],
  );
  return findById(result.insertId);
}

async function update(id, { name, icon, customFields }) {
  await pool.query(
    'UPDATE categories SET name = ?, icon = ?, custom_fields = ? WHERE id = ?',
    [name, icon, JSON.stringify(customFields), id],
  );
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM categories WHERE id = ?', [id]);
}

module.exports = { findAll, findById, nameTaken, create, update, remove };
