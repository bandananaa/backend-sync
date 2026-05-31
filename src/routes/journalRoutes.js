
const express = require('express');
const router = express.Router();
const journalController = require('../controllers/journalController');
const { requireAnonymousId } = require('../utils/anonymousId');
//const { validateJournalEntry } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * All journal routes require anonymous ID
 */
router.use(requireAnonymousId);

/**
 * @route   POST /api/journals
 * @desc    Create new journal entry
 * @access  Anonymous (requires X-Anonymous-ID header)
 */
router.post('/', asyncHandler(journalController.createEntry));

/**
 * @route   GET /api/journals
 * @desc    Get all journal entries for user
 * @access  Anonymous
 */
router.get('/', asyncHandler(journalController.getEntries));

/**
 * @route   GET /api/journals/search
 * @desc    Search journal entries
 * @access  Anonymous
 */
router.get('/search', asyncHandler(journalController.searchEntries));

/**
 * @route   GET /api/journals/:id
 * @desc    Get single journal entry
 * @access  Anonymous
 */
router.get('/:id', asyncHandler(journalController.getEntry));

/**
 * @route   PUT /api/journals/:id
 * @desc    Update journal entry
 * @access  Anonymous
 */

router.put('/:id', asyncHandler(journalController.updateEntry));

/**
 * @route   DELETE /api/journals/:id
 * @desc    Delete journal entry (soft delete)
 * @access  Anonymous
 */
router.delete('/:id', asyncHandler(journalController.deleteEntry));

module.exports = router;