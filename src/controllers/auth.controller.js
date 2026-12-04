const bcrypt = require('bcrypt');
const User = require('../models/user.model');
const Token = require('../models/token.model');
const { ApiError, ok, created } = require('../utils/response');
const { validateRegister, validateLogin, isBlank } = require('../utils/validators');
const {
  signAccessToken,
  generateRefreshToken,
  hashToken,
  refreshTokenExpiry,
} = require('../utils/tokens');

const BCRYPT_ROUNDS = 10;

// Creates a new access token + refresh token pair for a user.
async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = generateRefreshToken();
  await Token.save(user.id, hashToken(refreshToken), refreshTokenExpiry());
  return { accessToken, refreshToken };
}

// POST /api/auth/register (AUTH-1 to AUTH-4)
async function register(req, res) {
  const errors = validateRegister(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the form', errors);

  const fullName = req.body.fullName.trim();
  const nim = String(req.body.nim).trim();
  const email = req.body.email.trim().toLowerCase();
  const phone = isBlank(req.body.phone) ? null : String(req.body.phone).trim();

  const { emailTaken, nimTaken } = await User.existsByEmailOrNim(email, nim);
  if (emailTaken || nimTaken) {
    const conflict = {};
    if (emailTaken) conflict.email = 'This email is already registered';
    if (nimTaken) conflict.nim = 'This NIM is already registered';
    throw new ApiError(409, 'Account already exists', conflict);
  }

  const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
  const user = await User.create({ fullName, nim, email, phone, passwordHash });
  return created(res, { user: User.toUser(user) }, 'Registration successful. Please log in.');
}

// POST /api/auth/login (AUTH-5, AUTH-9)
async function login(req, res) {
  const errors = validateLogin(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the form', errors);

  const user = await User.findByEmail(req.body.email.trim().toLowerCase());
  const passwordOk = user && (await bcrypt.compare(req.body.password, user.password_hash));
  if (!passwordOk) throw new ApiError(401, 'Invalid email or password');
  if (!user.is_active) throw new ApiError(403, 'Account deactivated');

  const tokens = await issueTokens(user);
  return ok(res, { ...tokens, user: User.toUser(user) }, 'Login successful');
}

// POST /api/auth/refresh (AUTH-7): rotate the refresh token
async function refresh(req, res) {
  const { refreshToken } = req.body;
  if (isBlank(refreshToken)) throw new ApiError(401, 'Refresh token is required');

  const tokenHash = hashToken(refreshToken);
  const stored = await Token.findValid(tokenHash);
  if (!stored) throw new ApiError(401, 'Session expired. Please log in again.');

  await Token.revoke(tokenHash);
  const user = await User.findById(stored.user_id);
  if (!user || !user.is_active) throw new ApiError(401, 'Session expired. Please log in again.');

  const tokens = await issueTokens(user);
  return ok(res, { ...tokens, user: User.toUser(user) }, 'Token refreshed');
}

// POST /api/auth/logout (AUTH-8)
async function logout(req, res) {
  const { refreshToken } = req.body;
  if (!isBlank(refreshToken)) await Token.revoke(hashToken(refreshToken));
  return ok(res, null, 'Logged out');
}

// GET /api/auth/me
async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found');
  return ok(res, { user: User.toUser(user) });
}

module.exports = { register, login, refresh, logout, me };
