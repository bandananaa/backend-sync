const express = require('express');
const router = express.Router();
const professionalController = require('../controllers/professionalController');
const { authMiddleware, requireRole } = require('../middleware/auth');
//const { validateProfessionalNotes } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * All professional routes require authentication
 */
router.use(authMiddleware);
router.use(requireRole('professional', 'admin'));

/**
 * @route   GET /api/professional/flagged
 * @desc    Get all flagged entries
 * @access  Protected (Professional)
 */
/**
 * RANT MODERATION ROUTES
 */

// Get flagged rants
router.get('/rants/flagged', asyncHandler(professionalController.getFlaggedRants));

// Get rant detail
router.get('/rants/:id', asyncHandler(professionalController.getRantDetail));

// Add notes to rant
router.post('/rants/:id/notes', asyncHandler(professionalController.addRantNotes));

// Review rant
router.put('/rants/:id/review', asyncHandler(professionalController.reviewRant));



router.get('/flagged', asyncHandler(professionalController.getFlaggedEntries));

/**
 * @route   GET /api/professional/flagged/:id
 * @desc    Get single flagged entry detail
 * @access  Protected (Professional)
 */
router.get('/flagged/:id', asyncHandler(professionalController.getFlaggedEntryDetail));

/**
 * @route   POST /api/professional/flagged/:id/notes
 * @desc    Add notes to flagged entry
 * @access  Protected (Professional)
 */
router.post('/flagged/:id/notes', asyncHandler(professionalController.addNotes));

/**
 * @route   PUT /api/professional/flagged/:id/review
 * @desc    Mark entry as reviewed
 * @access  Protected (Professional)
 */
router.put('/flagged/:id/review', asyncHandler(professionalController.markAsReviewed));

/**
 * @route   GET /api/professional/statistics
 * @desc    Get dashboard statistics
 * @access  Protected (Professional)
 */
router.get('/statistics', asyncHandler(professionalController.getDashboardStats));

module.exports = router;