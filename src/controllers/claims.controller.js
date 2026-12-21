const Claim = require('../models/claim.model');
const Report = require('../models/report.model');
const { ApiError, ok, created } = require('../utils/response');
const { validateClaim, validateReview, CLAIM_STATUSES } = require('../utils/validators');
const { publicUrl, removeUpload } = require('../middleware/upload');

const PAGE_SIZE = 20; // same page size as reports (REP-6)

function parseId(value, what = 'Claim') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, `${what} not found`);
  return id;
}

// Reads ?q=&status=&page= (CLM-7).
function readFilters(query) {
  const filters = {};
  if (typeof query.q === 'string' && query.q.trim()) filters.q = query.q.trim();
  const status = String(query.status || '').toUpperCase();
  if (CLAIM_STATUSES.includes(status)) filters.status = status;
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  return { filters, page };
}

// Removes a just-uploaded proof photo before an error is sent back.
function failWith(req, err) {
  if (req.file) removeUpload(publicUrl(req.file));
  return err;
}

// Claimant or admin only (CLM-10, SEC-8): the finder never sees someone else's proof.
async function loadVisibleClaim(id, user) {
  const row = await Claim.findRowById(id);
  if (!row) throw new ApiError(404, 'Claim not found');
  if (user.role !== 'ADMIN' && row.claimant_id !== user.id) throw new ApiError(404, 'Claim not found');
  return row;
}

// POST /api/reports/:id/claims (CLM-1 to CLM-3), multipart with optional "photo"
async function create(req, res) {
  const reportId = parseId(req.params.id, 'Report');
  const report = await Report.findRowById(reportId);
  if (!report) throw failWith(req, new ApiError(404, 'Report not found'));
  if (report.type !== 'FOUND') throw failWith(req, new ApiError(409, 'You can only claim found items'));
  if (report.status !== 'OPEN') throw failWith(req, new ApiError(409, 'This report is no longer open for claims'));
  if (report.user_id === req.user.id) throw failWith(req, new ApiError(409, 'You cannot claim your own report'));
  if (await Claim.hasPendingClaim(reportId, req.user.id)) {
    throw failWith(req, new ApiError(409, 'You already have a pending claim on this report'));
  }

  const { errors, data } = validateClaim(req.body);
  if (Object.keys(errors).length) throw failWith(req, new ApiError(400, 'Please check the form', errors));

  const id = await Claim.create({ ...data, reportId, claimantId: req.user.id, proofPhotoUrl: publicUrl(req.file) });
  const claim = Claim.toClaim(await Claim.findRowById(id), req.user);
  return created(res, { claim }, 'Claim submitted');
}

// GET /api/claims/mine (CLM-4, CLM-7)
async function mine(req, res) {
  const { filters, page } = readFilters(req.query);
  filters.claimantId = req.user.id;
  return ok(res, await Claim.search(filters, page, PAGE_SIZE, req.user));
}

// GET /api/claims (admin, CLM-7): search by student name, NIM or report title
async function list(req, res) {
  const { filters, page } = readFilters(req.query);
  filters.searchStudents = true;
  const reportId = Number(req.query.reportId);
  if (Number.isInteger(reportId) && reportId > 0) filters.reportId = reportId;
  return ok(res, await Claim.search(filters, page, PAGE_SIZE, req.user));
}

// GET /api/claims/:id
async function getOne(req, res) {
  const row = await loadVisibleClaim(parseId(req.params.id), req.user);
  return ok(res, { claim: Claim.toClaim(row, req.user) });
}

// PUT /api/claims/:id (CLM-5): owner while PENDING
async function update(req, res) {
  const id = parseId(req.params.id);
  let row;
  try {
    row = await loadVisibleClaim(id, req.user);
    if (row.claimant_id !== req.user.id) throw new ApiError(403, 'You can only edit your own claims');
    if (row.status !== 'PENDING') throw new ApiError(409, 'Only pending claims can be edited');
  } catch (err) {
    throw failWith(req, err);
  }

  const { errors, data } = validateClaim(req.body);
  if (Object.keys(errors).length) throw failWith(req, new ApiError(400, 'Please check the form', errors));

  // "removePhoto=true" clears the proof photo; a new upload replaces it.
  const removePhoto = req.body.removePhoto === 'true' || req.body.removePhoto === true;
  let proofPhotoUrl = row.proof_photo_url;
  if (req.file) proofPhotoUrl = publicUrl(req.file);
  else if (removePhoto) proofPhotoUrl = null;

  await Claim.update(id, { ...data, proofPhotoUrl });
  if (row.proof_photo_url && row.proof_photo_url !== proofPhotoUrl) removeUpload(row.proof_photo_url);

  const claim = Claim.toClaim(await Claim.findRowById(id), req.user);
  return ok(res, { claim }, 'Claim updated');
}

// DELETE /api/claims/:id (CLM-6): owner cancels a PENDING claim
async function remove(req, res) {
  const id = parseId(req.params.id);
  const row = await loadVisibleClaim(id, req.user);
  if (row.claimant_id !== req.user.id) throw new ApiError(403, 'You can only cancel your own claims');
  if (row.status !== 'PENDING') throw new ApiError(409, 'Only pending claims can be cancelled');
  await Claim.remove(id);
  removeUpload(row.proof_photo_url);
  return ok(res, null, 'Claim cancelled');
}

// PATCH /api/claims/:id/review (admin, CLM-8, CLM-9)
async function review(req, res) {
  const id = parseId(req.params.id);
  const row = await Claim.findRowById(id);
  if (!row) throw new ApiError(404, 'Claim not found');
  if (row.status !== 'PENDING') throw new ApiError(409, 'This claim was already reviewed');

  const { errors, data } = validateReview(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the review', errors);

  if (data.decision === 'APPROVED') {
    const done = await Claim.approve(id, row.report_id, req.user.id, data.note);
    if (!done) throw new ApiError(409, 'The report is no longer open, so this claim cannot be approved');
  } else {
    await Claim.reject(id, req.user.id, data.note);
  }

  const claim = Claim.toClaim(await Claim.findRowById(id), req.user);
  return ok(res, { claim }, data.decision === 'APPROVED' ? 'Claim approved' : 'Claim rejected');
}

module.exports = { create, mine, list, getOne, update, remove, review };
