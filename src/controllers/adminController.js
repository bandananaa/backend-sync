const User = require('../models/User');

async function getPendingProfessionals(req, res) {
  try {
    const pendingProfessionals = await User.find({ role: 'professional', approvalStatus: 'pending' })
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      professionals: pendingProfessionals
    });
  } catch (error) {
    console.error('Get pending professionals error:', error);
    res.status(500).json({
      error: 'Failed to retrieve pending professionals',
      message: error.message
    });
  }
}
//getAllProfessionals
async function getAllProfessionals(req, res) {
  try {
    const professionals = await User.find({ role: 'professional' })
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      professionals: professionals
    });
  } catch (error) {
    console.error('Get all professionals error:', error);
    res.status(500).json({
      error: 'Failed to retrieve professionals',
      message: error.message
    });
  }
}   

async function approveProfessional(req, res) {
  try {
    const { id } = req.params;

    const professional = await User.findOneAndUpdate(
      { _id: id, role: 'professional' },
      {
        approvalStatus: 'approved',
        isActive: true
      },
      { new: true }
    ).select('-password');

    if (!professional) {
      return res.status(404).json({
        error: 'Professional Not Found',
        message: 'No pending professional user was found with this ID.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Professional user approved successfully',
      professional
    });
  } catch (error) {
    console.error('Approve professional error:', error);
    res.status(500).json({
      error: 'Failed to approve professional',
      message: error.message
    });
  }
}

async function rejectProfessional(req, res) {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const professional = await User.findOneAndUpdate(
      { _id: id, role: 'professional' },
      {
        approvalStatus: 'rejected',
        isVerified: false,
        isActive: false
      },
      { new: true }
    ).select('-password');

    if (!professional) {
      return res.status(404).json({
        error: 'Professional Not Found',
        message: 'No professional user was found with this ID.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Professional user rejected successfully',
      reason: reason || null,
      professional
    });
  } catch (error) {
    console.error('Reject professional error:', error);
    res.status(500).json({
      error: 'Failed to reject professional',
      message: error.message
    });
  }
}

module.exports = {
  getPendingProfessionals,
  approveProfessional,
  rejectProfessional,
  getAllProfessionals
};
