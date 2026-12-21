const pool = require('../config/db');

function parseJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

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
    attributes: parseJson(row.attributes, {}),
    showContact: Boolean(row.show_contact),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    category: {
      id: row.category_id,
      name: row.category_name,
      icon: row.category_icon,
      customFields: parseJson(row.category_fields, []),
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

  if (filters.q) {
    where.push('(r.title LIKE ? OR r.description LIKE ? OR r.location LIKE ?)');
    const like = `%${filters.q}%`;
    params.push(like, like, like);
  }
  if (filters.type) {
    where.push('r.type = ?');
    params.push(filters.type);
  }
  if (filters.categoryId) {
    where.push('r.category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters.status) {
    where.push('r.status = ?');
    params.push(filters.status);
  } else if (!filters.includeClosed) {
    where.push("r.status <> 'CLOSED'");
  }
  if (filters.from) {
    where.push('r.event_date >= ?');
    params.push(filters.from);
  }
  if (filters.to) {
    where.push('r.event_date <= ?');
    params.push(filters.to);
  }
  if (filters.userId) {
    where.push('r.user_id = ?');
    params.push(filters.userId);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM item_reports r ${whereSql}`, params);
  const [rows] = await pool.query(
    `${BASE_SELECT} ${whereSql} ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`,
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
  const [rows] = await pool.query(`${BASE_SELECT} WHERE r.id = ?`, [id]);
  return rows[0] || null;
}

async function create(data) {
  const [result] = await pool.query(
    `INSERT INTO item_reports
       (user_id, category_id, type, title, description, location, event_date,
        storage_location, photo_url, attributes, show_contact)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.userId, data.categoryId, data.type, data.title, data.description, data.location,
      data.eventDate, data.storageLocation, data.photoUrl, JSON.stringify(data.attributes), data.showContact,
    ],
  );
  return result.insertId;
}

async function update(id, data) {
  await pool.query(
    `UPDATE item_reports
     SET category_id = ?, type = ?, title = ?, description = ?, location = ?, event_date = ?,
         storage_location = ?, photo_url = ?, attributes = ?, show_contact = ?
     WHERE id = ?`,
    [
      data.categoryId, data.type, data.title, data.description, data.location, data.eventDate,
      data.storageLocation, data.photoUrl, JSON.stringify(data.attributes), data.showContact, id,
    ],
  );
}

async function remove(id) {
  await pool.query('DELETE FROM item_reports WHERE id = ?', [id]);
}

async function updateStatus(id, status) {
  await pool.query('UPDATE item_reports SET status = ? WHERE id = ?', [status, id]);
}

module.exports = { toReport, search, findRowById, create, update, updateStatus, remove };
