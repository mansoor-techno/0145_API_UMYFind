const express = require('express');
const admin = require('../controllers/admin.controller');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { asyncHandler } = require('../utils/response');

const router = express.Router();

// DSH-1, DSH-2: dashboard counters for admins only
router.get('/stats', requireAuth, requireRole('ADMIN'), asyncHandler(admin.stats));

module.exports = router;
