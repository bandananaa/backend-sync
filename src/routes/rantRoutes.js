const express = require('express');
const router = express.Router();
const rantController = require('../controllers/rantController');
const { requireAnonymousId } = require('../utils/anonymousId');
//const { validateRant, validateComment } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * All rant routes require anonymous ID
 */
router.use(requireAnonymousId);

/**
 * @route   POST /api/rants
 * @desc    Create anonymous post/rant
 * @access  Anonymous
 */
router.post('/', asyncHandler(rantController.createRant));

/**
 * @route   GET /api/rants
 * @desc    Get community feed
 * @access  Anonymous
 */
router.get('/', asyncHandler(rantController.getCommunityFeed));

/**
 * @route   GET /api/rants/:id
 * @desc    Get single rant with comments
 * @access  Anonymous
 */
router.get('/:id', asyncHandler(rantController.getRant));

/**
 * @route   POST /api/rants/:id/comments
 * @desc    Add comment to rant
 * @access  Anonymous
 */
router.post('/:id/comments', asyncHandler(rantController.addComment));

/**
 * @route   POST /api/rants/:type/:id/report
 * @desc    Report rant or comment
 * @access  Anonymous
 */
router.post('/:type/:id/report', asyncHandler(rantController.reportContent));

/**
 * @route   GET /api/rants/user
 * @desc    Get rants by user ID
 * @access  Anonymous
 */
//get rats by annonymous post id for moderation purposes
router.get('/user/:anonymousId', asyncHandler(rantController.getRantsByUserId));
module.exports = router;