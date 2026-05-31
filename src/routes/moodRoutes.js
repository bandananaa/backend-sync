const express = require('express');
const router = express.Router();
const moodController = require('../controllers/moodController');
const { requireAnonymousId } = require('../utils/anonymousId');
//const { validateMoodEntry } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * All mood routes require anonymous ID
 */
router.use(requireAnonymousId);

/**
 * @route   POST /api/moods
 * @desc    Log daily mood
 * @access  Anonymous
 */
router.post('/', asyncHandler(moodController.logMood));

/**
 * @route   GET /api/moods
 * @desc    Get mood history
 * @access  Anonymous
 */
router.get('/', asyncHandler(moodController.getMoodHistory));

/**
 * @route   GET /api/moods/statistics
 * @desc    Get mood statistics
 * @access  Anonymous
 */
router.get('/statistics', asyncHandler(moodController.getMoodStatistics));

/**
 * @route   GET /api/moods/calendar
 * @desc    Get mood calendar view
 * @access  Anonymous
 */
router.get('/calendar', asyncHandler(moodController.getMoodCalendar));

module.exports = router;