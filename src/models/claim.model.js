const pool = require('../config/db');

/**
 * Turns a row into the JSON the app receives.
 * Only the claimant and admins ever get here (CLM-10, SEC-8), so the proof is included.
 * The pickup place (the report's storage location) is shown once the claim is approved (CLM-11).
 */
function toClaim(row, viewer) {
  const isAdmin = viewer && viewer.role === 'ADMIN';
  const approved = row.status === 'APPROVED';
  return {
    id: row.id,
    status: row.status,
    proofDescription: row.proof_description,
    proofPhotoUrl: row.proof_photo_url,
    contactPhone: row.contact_phone,
    adminNote: row.admin_note,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    pickupLocation: approved || isAdmin ? row.report_storage_location : null,
    report: {
      id: row.report_id,
      title: row.report_title,
      type: row.report_type,
      status: row.report_status,
      photoUrl: row.report_photo_url,
      location: row.report_location,
      eventDate: row.report_event_date,
      categoryName: row.category_name,
    },
    claimant: {
      id: row.claimant_id,
      fullName: row.claimant_name,
      nim: row.claimant_nim,
    },
    reviewerName: row.reviewer_name,
    isOwner: Boolean(viewer && viewer.id === row.claimant_id),
  };
}

const BASE_SELECT = `
  SELECT cr.*,
         r.title AS report_title, r.type AS report_type, r.status AS report_status,
         r.photo_url AS report_photo_url, r.location AS report_location,
         r.event_date AS report_event_date, r.storage_location AS report_storage_location,
         c.name AS category_name,
         u.full_name AS claimant_name, u.nim AS claimant_nim,
         rv.full_name AS reviewer_name
  FROM claim_requests cr
  JOIN item_reports r ON r.id = cr.report_id
  JOIN categories c ON c.id = r.category_id
  JOIN users u ON u.id = cr.claimant_id
  LEFT JOIN users rv ON rv.id = cr.reviewed_by`;

/**
 * CLM-4 and CLM-7: list and search claims, newest first, paged.
 * filters: { q, status, claimantId, reportId }
 * Students search by report title; admins also by student name and NIM.
 */
async function search(filters, page, limit, viewer) {
  const where = [];
  const params = [];

  // Adds one condition; "?" in the text becomes the number of its placeholder.
  const add = (condition, value) => {
    params.push(value);
    where.push(condition.replaceAll('?', `$${params.length}`));
  };

  if (filters.q) {
    add(
      filters.searchStudents
        ? '(r.title ILIKE ? OR u.full_name ILIKE ? OR u.nim ILIKE ?)'
        : 'r.title ILIKE ?',
      `%${filters.q}%`,
    );
  }
  if (filters.status) add('cr.status = ?', filters.status);
  if (filters.claimantId) add('cr.claimant_id = ?', filters.claimantId);
  if (filters.reportId) add('cr.report_id = ?', filters.reportId);

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { rows: [{ total }] } = await pool.query(
    `SELECT COUNT(*) AS total
     FROM claim_requests cr
     JOIN item_reports r ON r.id = cr.report_id
     JOIN users u ON u.id = cr.claimant_id
     ${whereSql}`,
    params,
  );
  const { rows } = await pool.query(
    `${BASE_SELECT} ${whereSql} ORDER BY cr.created_at DESC, cr.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit],
  );
  return {
    claims: rows.map((row) => toClaim(row, viewer)),
    page,
    total: Number(total),
    hasMore: page * limit < Number(total),
  };
}

async function findRowById(id) {
  const { rows } = await pool.query(`${BASE_SELECT} WHERE cr.id = $1`, [id]);
  return rows[0] || null;
}

// CLM-2: a student can have only one PENDING claim per report.
async function hasPendingClaim(reportId, claimantId) {
  const { rows } = await pool.query(
    "SELECT id FROM claim_requests WHERE report_id = $1 AND claimant_id = $2 AND status = 'PENDING' LIMIT 1",
    [reportId, claimantId],
  );
  return rows.length > 0;
}

// Proof photos of every claim on a report, so they can be removed from disk
// when the report is deleted (its claims go with it by ON DELETE CASCADE).
async function proofPhotosForReport(reportId) {
  const { rows } = await pool.query(
    'SELECT proof_photo_url FROM claim_requests WHERE report_id = $1 AND proof_photo_url IS NOT NULL',
    [reportId],
  );
  return rows.map((row) => row.proof_photo_url);
}

async function create(data) {
  const { rows } = await pool.query(
    `INSERT INTO claim_requests (report_id, claimant_id, proof_description, proof_photo_url, contact_phone)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [data.reportId, data.claimantId, data.proofDescription, data.proofPhotoUrl, data.contactPhone],
  );
  return rows[0].id;
}

async function update(id, data) {
  await pool.query(
    'UPDATE claim_requests SET proof_description = $1, proof_photo_url = $2, contact_phone = $3 WHERE id = $4',
    [data.proofDescription, data.proofPhotoUrl, data.contactPhone, id],
  );
}

async function remove(id) {
  await pool.query('DELETE FROM claim_requests WHERE id = $1', [id]);
}

async function reject(id, adminId, note) {
  await pool.query(
    "UPDATE claim_requests SET status = 'REJECTED', admin_note = $1, reviewed_by = $2, reviewed_at = NOW() WHERE id = $3",
    [note, adminId, id],
  );
}

/**
 * CLM-9 and SAFE-2: one transaction. The claim becomes APPROVED, the report CLAIMED,
 * and every other PENDING claim on the report REJECTED. The report row is locked first,
 * so two admins approving at the same time can never leave two approved claims.
 * Returns false when the report is no longer OPEN.
 */
async function approve(id, reportId, adminId, note) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [report] } = await client.query('SELECT status FROM item_reports WHERE id = $1 FOR UPDATE', [reportId]);
    if (!report || report.status !== 'OPEN') {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(
      "UPDATE claim_requests SET status = 'APPROVED', admin_note = $1, reviewed_by = $2, reviewed_at = NOW() WHERE id = $3",
      [note, adminId, id],
    );
    await client.query("UPDATE item_reports SET status = 'CLAIMED' WHERE id = $1", [reportId]);
    await client.query(
      `UPDATE claim_requests
       SET status = 'REJECTED', admin_note = 'Another claim was approved', reviewed_by = $1, reviewed_at = NOW()
       WHERE report_id = $2 AND id <> $3 AND status = 'PENDING'`,
      [adminId, reportId, id],
    );
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  toClaim, search, findRowById, hasPendingClaim, proofPhotosForReport, create, update, remove, reject, approve,
};
