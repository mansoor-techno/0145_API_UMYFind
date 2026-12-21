const express = require('express');
const users = require('../controllers/users.controller');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { asyncHandler } = require('../utils/response');

const router = express.Router();

router.use(requireAuth);

// Every user: own profile and password (USR-6). Declared before "/:id".
router.put('/me', asyncHandler(users.updateMe));
router.put('/me/password', asyncHandler(users.changePassword));

// Admin: manage student accounts (USR-1 to USR-5)
router.get('/', requireRole('ADMIN'), asyncHandler(users.list));
router.post('/', requireRole('ADMIN'), asyncHandler(users.create));
router.get('/:id', requireRole('ADMIN'), asyncHandler(users.getOne));
router.put('/:id', requireRole('ADMIN'), asyncHandler(users.update));
router.delete('/:id', requireRole('ADMIN'), asyncHandler(users.remove));

module.exports = router;
