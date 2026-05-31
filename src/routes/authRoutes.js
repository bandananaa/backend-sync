const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/auth');
//const { validateLogin } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/auth/login
 * @desc    Professional login
 * @access  Public
 */
router.post('/login', asyncHandler(authController.login));

/**
 * @route   POST /api/auth/register
 * @desc    Register new professional (for testing - should be admin-only in production)
 * @access  Public (change to Protected in production)
 */
router.post('/register', asyncHandler(authController.register));
router.post('/send-verification', asyncHandler(authController.sendEmailVerification));
router.post('/verify-email-code', asyncHandler(authController.verifyEmailCode));
router.post('/forgot-password', asyncHandler(authController.forgotPassword));
router.post('/reset-password', asyncHandler(authController.resetPassword));
router.put('/users/:id', authMiddleware, asyncHandler(authController.updateUser));
router.delete('/users/:id', authMiddleware, asyncHandler(authController.deleteUser));

/**
 * @route   GET /api/auth/profile
 * @desc    Get current user profile
 * @access  Protected
 */
router.get('/profile', authMiddleware, asyncHandler(authController.getProfile));

module.exports = router;