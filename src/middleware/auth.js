const { verifyAccessToken } = require('../utils/tokens');
const { ApiError } = require('../utils/response');

// AUTHZ-4: every protected endpoint needs a valid access token.
// Missing or invalid token -> 401. The app then tries to refresh (AUTH-7).
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new ApiError(401, 'Authentication required'));
  }
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: Number(payload.sub), role: payload.role };
    return next();
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token';
    return next(new ApiError(401, message));
  }
}

module.exports = { requireAuth };
