const express = require('express');
const categories = require('../controllers/categories.controller');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { asyncHandler } = require('../utils/response');

const router = express.Router();

// Every logged-in user can read categories (CAT-6).
router.get('/', requireAuth, asyncHandler(categories.list));
router.get('/:id', requireAuth, asyncHandler(categories.getOne));

// Only admins can change them (CAT-1, CAT-3, CAT-4).
router.post('/', requireAuth, requireRole('ADMIN'), asyncHandler(categories.create));
router.put('/:id', requireAuth, requireRole('ADMIN'), asyncHandler(categories.update));
router.delete('/:id', requireAuth, requireRole('ADMIN'), asyncHandler(categories.remove));

module.exports = router;
