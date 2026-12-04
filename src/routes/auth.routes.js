const express = require('express');
const rateLimit = require('express-rate-limit');
const auth = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/response');

const router = express.Router();

// SEC-7: at most 10 failed login attempts per 15 minutes per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.' },
});

router.post('/register', asyncHandler(auth.register));
router.post('/login', loginLimiter, asyncHandler(auth.login));
router.post('/refresh', asyncHandler(auth.refresh));
router.post('/logout', requireAuth, asyncHandler(auth.logout));
router.get('/me', requireAuth, asyncHandler(auth.me));

module.exports = router;
