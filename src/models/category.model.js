const pool = require('../config/db');

function toCategory(row) {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    customFields: row.custom_fields,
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
    where = 'WHERE c.name ILIKE $1';
    params.push(`%${q}%`);
  }
  const { rows } = await pool.query(
    `${SELECT_WITH_COUNT} ${where} GROUP BY c.id ORDER BY c.name`,
    params,
  );
  return rows.map(toCategory);
}

async function findById(id) {
  const { rows } = await pool.query(`${SELECT_WITH_COUNT} WHERE c.id = $1 GROUP BY c.id`, [id]);
  return rows[0] ? toCategory(rows[0]) : null;
}

async function nameTaken(name, exceptId = 0) {
  const { rows } = await pool.query('SELECT id FROM categories WHERE LOWER(name) = LOWER($1) AND id <> $2', [name, exceptId]);
  return rows.length > 0;
}

async function create({ name, icon, customFields }) {
  const { rows } = await pool.query(
    'INSERT INTO categories (name, icon, custom_fields) VALUES ($1, $2, $3) RETURNING id',
    [name, icon, JSON.stringify(customFields)],
  );
  return findById(rows[0].id);
}

async function update(id, { name, icon, customFields }) {
  await pool.query(
    'UPDATE categories SET name = $1, icon = $2, custom_fields = $3 WHERE id = $4',
    [name, icon, JSON.stringify(customFields), id],
  );
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM categories WHERE id = $1', [id]);
}

module.exports = { findAll, findById, nameTaken, create, update, remove };
