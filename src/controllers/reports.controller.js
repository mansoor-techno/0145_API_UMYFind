const Report = require('../models/report.model');
const Category = require('../models/category.model');
const Claim = require('../models/claim.model');
const { ApiError, ok, created } = require('../utils/response');
const { validateReport, REPORT_TYPES } = require('../utils/validators');
const { publicUrl, removeUpload } = require('../middleware/upload');

const PAGE_SIZE = 20; // REP-6
const STATUSES = ['OPEN', 'CLAIMED', 'RETURNED', 'CLOSED'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'Report not found');
  return id;
}

// Reads the search filters from the query string (REP-10).
function readFilters(query) {
  const filters = {};
  if (typeof query.q === 'string' && query.q.trim()) filters.q = query.q.trim();
  const type = String(query.type || '').toUpperCase();
  if (REPORT_TYPES.includes(type)) filters.type = type;
  const categoryId = Number(query.categoryId);
  if (Number.isInteger(categoryId) && categoryId > 0) filters.categoryId = categoryId;
  const status = String(query.status || '').toUpperCase();
  if (STATUSES.includes(status)) filters.status = status;
  if (DATE_RE.test(query.from || '')) filters.from = query.from;
  if (DATE_RE.test(query.to || '')) filters.to = query.to;
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  return { filters, page };
}

async function loadReport(id, viewer) {
  const row = await Report.findRowById(id);
  if (!row) throw new ApiError(404, 'Report not found');
  return { row, report: Report.toReport(row, viewer) };
}

// GET /api/reports
async function list(req, res) {
  const { filters, page } = readFilters(req.query);
  // CLOSED reports are hidden from students. Their own still show in My Reports.
  filters.includeClosed = req.user.role === 'ADMIN';
  const result = await Report.search(filters, page, PAGE_SIZE, req.user);
  return ok(res, result);
}

// GET /api/reports/mine (REP-11)
async function mine(req, res) {
  const { filters, page } = readFilters(req.query);
  filters.userId = req.user.id;
  filters.includeClosed = true;
  const result = await Report.search(filters, page, PAGE_SIZE, req.user);
  return ok(res, result);
}

// GET /api/reports/:id (REP-7)
async function getOne(req, res) {
  const { report } = await loadReport(parseId(req.params.id), req.user);
  return ok(res, { report });
}

async function validateBody(req, existingPhotoUrl) {
  const categoryId = Number(req.body.categoryId);
  const category = Number.isInteger(categoryId) && categoryId > 0 ? await Category.findById(categoryId) : null;
  const hasPhoto = Boolean(req.file) || Boolean(existingPhotoUrl);
  const { errors, data } = validateReport(req.body, category, { hasPhoto });
  if (Object.keys(errors).length) {
    // The upload already happened: remove the file so it does not stay on disk.
    if (req.file) removeUpload(publicUrl(req.file));
    throw new ApiError(400, 'Please check the form', errors);
  }
  return data;
}

// POST /api/reports (REP-1 to REP-5), multipart/form-data
async function create(req, res) {
  const data = await validateBody(req, null);
  const id = await Report.create({ ...data, userId: req.user.id, photoUrl: publicUrl(req.file) });
  const { report } = await loadReport(id, req.user);
  return created(res, { report }, 'Report created');
}

// PUT /api/reports/:id (REP-8): owner while OPEN, or admin
async function update(req, res) {
  const id = parseId(req.params.id);
  const { row } = await loadReport(id, req.user);
  const isAdmin = req.user.role === 'ADMIN';
  const isOwner = row.user_id === req.user.id;
  try {
    if (!isOwner && !isAdmin) throw new ApiError(403, 'You can only edit your own reports');
    if (!isAdmin && row.status !== 'OPEN') throw new ApiError(409, 'Only open reports can be edited');
  } catch (err) {
    if (req.file) removeUpload(publicUrl(req.file));
    throw err;
  }

  const data = await validateBody(req, row.photo_url);
  const photoUrl = req.file ? publicUrl(req.file) : row.photo_url;
  await Report.update(id, { ...data, photoUrl });
  if (req.file && row.photo_url) removeUpload(row.photo_url);

  const { report } = await loadReport(id, req.user);
  return ok(res, { report }, 'Report updated');
}

// DELETE /api/reports/:id (REP-9, DSH-3)
async function remove(req, res) {
  const id = parseId(req.params.id);
  const { row, report } = await loadReport(id, req.user);
  const isAdmin = req.user.role === 'ADMIN';
  if (row.user_id !== req.user.id && !isAdmin) throw new ApiError(403, 'You can only delete your own reports');
  if (!isAdmin && report.approvedClaimCount > 0) {
    throw new ApiError(409, 'This report has an approved claim and cannot be deleted');
  }
  const proofPhotos = await Claim.proofPhotosForReport(id);
  await Report.remove(id); // claims are deleted by ON DELETE CASCADE
  removeUpload(row.photo_url);
  proofPhotos.forEach(removeUpload);
  return ok(res, null, 'Report deleted');
}

// DSH-4: the only status changes an admin may make. CLAIMED is set only by an
// approved claim (CLM-9).
const ALLOWED_TRANSITIONS = {
  OPEN: ['CLOSED'],
  CLOSED: ['OPEN'],
  CLAIMED: ['RETURNED'],
  RETURNED: [],
};

// PATCH /api/reports/:id/status (admin)
async function changeStatus(req, res) {
  const id = parseId(req.params.id);
  const { row } = await loadReport(id, req.user);
  const next = String(req.body.status || '').toUpperCase();
  if (!STATUSES.includes(next)) {
    throw new ApiError(400, 'Please check the status', { status: 'Choose OPEN, CLOSED or RETURNED' });
  }
  const allowed = ALLOWED_TRANSITIONS[row.status] || [];
  if (!allowed.includes(next)) {
    throw new ApiError(409, `A ${row.status} report cannot be changed to ${next}`);
  }
  await Report.updateStatus(id, next);
  const { report } = await loadReport(id, req.user);
  return ok(res, { report }, 'Status updated');
}

module.exports = { list, mine, getOne, create, update, remove, changeStatus, ALLOWED_TRANSITIONS };
