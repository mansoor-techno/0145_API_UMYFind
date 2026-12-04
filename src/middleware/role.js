const { ApiError } = require('../utils/response');

// AUTHZ-4: wrong role -> 403. Use after requireAuth.
// Example: router.post('/', requireAuth, requireRole('ADMIN'), handler)
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to do this'));
    }
    return next();
  };
}

module.exports = { requireRole };
