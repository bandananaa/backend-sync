// ============================================================================
// FILE: src/routes/resourceRoutes.js
// ============================================================================
const express = require('express');
const router = express.Router();
const resourceController = require('../controllers/resourceController');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   GET /api/resources
 * @desc    Get all mental health resources
 * @access  Public
 */
router.get('/', asyncHandler(resourceController.getResources));

module.exports = router;