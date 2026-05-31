const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

router.use(authMiddleware);
router.use(requireRole('admin'));

router.get('/professionals/pending', asyncHandler(adminController.getPendingProfessionals));
//get all professionals 
router.get('/professionals', asyncHandler(adminController.getAllProfessionals));
router.put('/professionals/:id/approve', asyncHandler(adminController.approveProfessional));
router.put('/professionals/:id/reject', asyncHandler(adminController.rejectProfessional));

module.exports = router;
