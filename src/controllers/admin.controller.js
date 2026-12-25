const pool = require('../config/db');
const Report = require('../models/report.model');
const { ok } = require('../utils/response');
const { TIME_ZONE } = require('../utils/dates');

// GET /api/admin/stats (DSH-1, DSH-2): dashboard counters, pending claims and the five newest reports.
async function stats(req, res) {
  const { rows: [counts] } = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM item_reports) AS "totalReports",
      (SELECT COUNT(*) FROM item_reports WHERE type = 'LOST' AND status = 'OPEN') AS "openLost",
      (SELECT COUNT(*) FROM item_reports WHERE type = 'FOUND' AND status = 'OPEN') AS "openFound",
      (SELECT COUNT(*) FROM claim_requests WHERE status = 'PENDING') AS "pendingClaims",
      (SELECT COUNT(*) FROM item_reports
        WHERE status = 'RETURNED'
          AND updated_at >= DATE_TRUNC('month', NOW(), $1)) AS "returnedThisMonth",
      (SELECT COUNT(*) FROM users WHERE role = 'STUDENT') AS "totalStudents"`, [TIME_ZONE]);

  const newest = await Report.search({ includeClosed: true }, 1, 5, req.user);

  const data = {};
  for (const [key, value] of Object.entries(counts)) data[key] = Number(value);
  data.newestReports = newest.reports;
  return ok(res, data);
}

module.exports = { stats };
