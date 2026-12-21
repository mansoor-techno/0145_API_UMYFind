const express = require('express');
const claims = require('../controllers/claims.controller');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { singlePhoto } = require('../middleware/upload');
const { asyncHandler } = require('../utils/response');

const router = express.Router();

router.use(requireAuth);

// Students: their own claims (CLM-4 to CLM-7)
router.get('/mine', requireRole('STUDENT'), asyncHandler(claims.mine)); // before "/:id"
router.put('/:id', requireRole('STUDENT'), singlePhoto, asyncHandler(claims.update));
router.delete('/:id', requireRole('STUDENT'), asyncHandler(claims.remove));

// Admins: all claims and review (CLM-7 to CLM-9)
router.get('/', requireRole('ADMIN'), asyncHandler(claims.list));
router.patch('/:id/review', requireRole('ADMIN'), asyncHandler(claims.review));

// Claimant or admin (checked in the controller)
router.get('/:id', asyncHandler(claims.getOne));

module.exports = router;
