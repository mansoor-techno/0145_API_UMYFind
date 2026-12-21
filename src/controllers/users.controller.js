const bcrypt = require('bcrypt');
const User = require('../models/user.model');
const Token = require('../models/token.model');
const { ApiError, ok, created } = require('../utils/response');
const {
  isBlank, toBool, validateRegister, validateStudentUpdate, validateProfile, validatePasswordChange,
} = require('../utils/validators');

const PAGE_SIZE = 20;
const BCRYPT_ROUNDS = 10;

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'Student not found');
  return id;
}

function readStudentFields(body) {
  return {
    fullName: String(body.fullName).trim(),
    nim: String(body.nim).trim(),
    email: String(body.email).trim().toLowerCase(),
    phone: isBlank(body.phone) ? null : String(body.phone).trim(),
  };
}

async function checkConflicts(email, nim, exceptId = 0) {
  const { emailTaken, nimTaken } = await User.findConflicts(email, nim, exceptId);
  if (emailTaken || nimTaken) {
    const errors = {};
    if (emailTaken) errors.email = 'This email is already registered';
    if (nimTaken) errors.nim = 'This NIM is already registered';
    throw new ApiError(409, 'Account already exists', errors);
  }
}

// GET /api/users?q=&active=true|false&page= (USR-1, USR-5)
async function list(req, res) {
  const filters = {};
  if (typeof req.query.q === 'string' && req.query.q.trim()) filters.q = req.query.q.trim();
  if (req.query.active === 'true') filters.active = true;
  if (req.query.active === 'false') filters.active = false;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  return ok(res, await User.searchStudents(filters, page, PAGE_SIZE));
}

// GET /api/users/:id
async function getOne(req, res) {
  const row = await User.findStudentWithCounts(parseId(req.params.id));
  if (!row) throw new ApiError(404, 'Student not found');
  return ok(res, { user: User.toUser(row) });
}

// POST /api/users (USR-2): same rules as registration (AUTH-2)
async function create(req, res) {
  const errors = validateRegister(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the form', errors);
  const fields = readStudentFields(req.body);
  await checkConflicts(fields.email, fields.nim);

  const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
  const user = await User.create({ ...fields, passwordHash });
  const row = await User.findStudentWithCounts(user.id);
  return created(res, { user: User.toUser(row) }, 'Student account created');
}

// PUT /api/users/:id (USR-3): edit details and activate or deactivate
async function update(req, res) {
  const id = parseId(req.params.id);
  const current = await User.findStudentWithCounts(id);
  if (!current) throw new ApiError(404, 'Student not found');

  const errors = validateStudentUpdate(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the form', errors);
  const fields = readStudentFields(req.body);
  await checkConflicts(fields.email, fields.nim, id);

  const isActive = req.body.isActive === undefined ? Boolean(current.is_active) : toBool(req.body.isActive);
  await User.updateByAdmin(id, { ...fields, isActive });
  // A deactivated student is logged out everywhere (AUTH-9).
  if (!isActive) await Token.revokeAllForUser(id);

  const row = await User.findStudentWithCounts(id);
  return ok(res, { user: User.toUser(row) }, 'Student updated');
}

// DELETE /api/users/:id (USR-4): only without reports or claims
async function remove(req, res) {
  const id = parseId(req.params.id);
  const row = await User.findStudentWithCounts(id);
  if (!row) throw new ApiError(404, 'Student not found');
  if (Number(row.report_count) > 0 || Number(row.claim_count) > 0) {
    throw new ApiError(
      409,
      `This student has ${row.report_count} report(s) and ${row.claim_count} claim(s). Deactivate the account instead.`,
    );
  }
  await User.remove(id);
  return ok(res, null, 'Student deleted');
}

// PUT /api/users/me (USR-6): own name and phone
async function updateMe(req, res) {
  const errors = validateProfile(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the form', errors);
  await User.updateProfile(req.user.id, {
    fullName: String(req.body.fullName).trim(),
    phone: isBlank(req.body.phone) ? null : String(req.body.phone).trim(),
  });
  const user = await User.findById(req.user.id);
  return ok(res, { user: User.toUser(user) }, 'Profile updated');
}

// PUT /api/users/me/password (USR-6): needs the current password
async function changePassword(req, res) {
  const errors = validatePasswordChange(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the form', errors);

  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found');
  const matches = await bcrypt.compare(String(req.body.currentPassword), user.password_hash);
  if (!matches) {
    throw new ApiError(400, 'Please check the form', { currentPassword: 'Current password is not correct' });
  }
  await User.updatePassword(user.id, await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS));
  return ok(res, null, 'Password changed');
}

module.exports = { list, getOne, create, update, remove, updateMe, changePassword };
