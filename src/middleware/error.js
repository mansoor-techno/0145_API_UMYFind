const { ApiError } = require('../utils/response');

// PostgreSQL error codes caused by the request, not by a server fault.
const DATABASE_ERRORS = {
  23505: { status: 409, message: 'This already exists' }, // two equal requests at the same moment
  22003: { status: 404, message: 'Not found' }, // id larger than any INTEGER
  22008: { status: 400, message: 'The date is not valid' }, // for example 31 February
};

function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Turns every error into the standard JSON envelope.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Request body is not valid JSON' });
  }
  if (err instanceof ApiError) {
    const body = { success: false, message: err.message };
    if (err.errors) body.errors = err.errors;
    return res.status(err.status).json(body);
  }
  const known = DATABASE_ERRORS[err.code];
  if (known) return res.status(known.status).json({ success: false, message: known.message });
  console.error(err);
  return res.status(500).json({ success: false, message: 'Something went wrong on the server' });
}

module.exports = { notFound, errorHandler };
