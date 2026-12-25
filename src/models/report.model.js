const pool = require('../config/db');

/**
 * Turns a row into the JSON the app receives.
 * The reporter's phone is only included when they chose to show it (REP-7, SEC-8).
 */
function toReport(row, viewer) {
  const isOwner = viewer && viewer.id === row.user_id;
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    location: row.location,
    eventDate: row.event_date,
    storageLocation: row.storage_location,
    photoUrl: row.photo_url,
    attributes: row.attributes || {},
    showContact: Boolean(row.show_contact),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    category: {
      id: row.category_id,
      name: row.category_name,
      icon: row.category_icon,
      customFields: row.category_fields,
    },
    reporter: {
      id: row.user_id,
      fullName: row.reporter_name,
      phone: row.show_contact ? row.reporter_phone : null,
    },
    claimCount: Number(row.claim_count || 0),
    approvedClaimCount: Number(row.approved_claim_count || 0),
    isOwner: Boolean(isOwner),
  };
}

const BASE_SELECT = `
  SELECT r.*,
         c.name AS category_name, c.icon AS category_icon, c.custom_fields AS category_fields,
         u.full_name AS reporter_name, u.phone AS reporter_phone,
         (SELECT COUNT(*) FROM claim_requests cr WHERE cr.report_id = r.id) AS claim_count,
         (SELECT COUNT(*) FROM claim_requests cr WHERE cr.report_id = r.id AND cr.status = 'APPROVED') AS approved_claim_count
  FROM item_reports r
  JOIN categories c ON c.id = r.category_id
  JOIN users u ON u.id = r.user_id`;

/**
 * REP-6 and REP-10: list and search with filters, newest first, paged.
 * filters: { q, type, categoryId, status, from, to, userId, includeClosed }
 */
async function search(filters, page, limit, viewer) {
  const where = [];
  const params = [];

  // Adds one condition; "?" in the text becomes the number of its placeholder.
  const add = (condition, value) => {
    params.push(value);
    where.push(condition.replaceAll('?', `$${params.length}`));
  };

  if (filters.q) add('(r.title ILIKE ? OR r.description ILIKE ? OR r.location ILIKE ?)', `%${filters.q}%`);
  if (filters.type) add('r.type = ?', filters.type);
  if (filters.categoryId) add('r.category_id = ?', filters.categoryId);
  if (filters.status) add('r.status = ?', filters.status);
  if (!filters.includeClosed) where.push("r.status <> 'CLOSED'");
  if (filters.from) add('r.event_date >= ?', filters.from);
  if (filters.to) add('r.event_date <= ?', filters.to);
  if (filters.userId) add('r.user_id = ?', filters.userId);

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { rows: [{ total }] } = await pool.query(`SELECT COUNT(*) AS total FROM item_reports r ${whereSql}`, params);
  const { rows } = await pool.query(
    `${BASE_SELECT} ${whereSql} ORDER BY r.created_at DESC, r.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit],
  );
  return {
    reports: rows.map((row) => toReport(row, viewer)),
    page,
    total: Number(total),
    hasMore: page * limit < Number(total),
  };
}

async function findRowById(id) {
  const { rows } = await pool.query(`${BASE_SELECT} WHERE r.id = $1`, [id]);
  return rows[0] || null;
}

async function create(data) {
  const { rows } = await pool.query(
    `INSERT INTO item_reports
       (user_id, category_id, type, title, description, location, event_date,
        storage_location, photo_url, attributes, show_contact)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id`,
    [
      data.userId, data.categoryId, data.type, data.title, data.description, data.location,
      data.eventDate, data.storageLocation, data.photoUrl, JSON.stringify(data.attributes), data.showContact,
    ],
  );
  return rows[0].id;
}

async function update(id, data) {
  await pool.query(
    `UPDATE item_reports
     SET category_id = $1, type = $2, title = $3, description = $4, location = $5, event_date = $6,
         storage_location = $7, photo_url = $8, attributes = $9, show_contact = $10
     WHERE id = $11`,
    [
      data.categoryId, data.type, data.title, data.description, data.location, data.eventDate,
      data.storageLocation, data.photoUrl, JSON.stringify(data.attributes), data.showContact, id,
    ],
  );
}

async function remove(id) {
  await pool.query('DELETE FROM item_reports WHERE id = $1', [id]);
}

async function updateStatus(id, status) {
  await pool.query('UPDATE item_reports SET status = $1 WHERE id = $2', [status, id]);
}

module.exports = { toReport, search, findRowById, create, update, updateStatus, remove };
