// ============================================================================
// FILE: src/controllers/authController.js
// ============================================================================
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { sendEmail } = require('../utils/email');

/**
 * Generate JWT token
 */
function generateToken(userId) {
  return jwt.sign(
    { userId: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRY || '7d' }
  );
}

/**
 * Professional login
 */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(401).json({
        error: 'Invalid Credentials',
        message: 'Email or password is incorrect'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({
        error: 'Account Deactivated',
        message: 'Your account has been deactivated. Please contact administrator.'
      });
    }

    // Require email verification for all users
    // if (!user.isVerified) {
    //   return res.status(403).json({
    //     error: 'Email Not Verified',
    //     message: 'Your email address must be verified before logging in.'
    //   });
    // }

    // // Require admin approval for professionals
    if (user.role === 'professional' && user.approvalStatus !== 'approved') {
      return res.status(403).json({
        error: 'Account Pending Approval',
        message: user.approvalStatus === 'rejected'
          ? 'Your professional application was rejected.'
          : 'Your professional account is pending admin approval.'
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Invalid Credentials',
        message: 'Email or password is incorrect'
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token: token,
      user: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        isVerified: user.isVerified
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Login Failed',
      message: 'An error occurred during login'
    });
  }
}

/**
 * Get current user profile
 */
async function getProfile(req, res) {
  try {
    const user = await User.findById(req.userId).select('-password');
    console.log('Fetched user profile for user ID:', user); // Log the user ID being fetched

    if (!user) {
      return res.status(404).json({
        error: 'User Not Found',
        message: 'User profile not found'
      });
    }

    res.status(200).json({
      success: true,
      user: user
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      error: 'Failed to Retrieve Profile',
      message: 'An error occurred while fetching profile'
    });
  }
}

/**
 * Register new professional (admin only - for now, manual creation)
 */
async function register(req, res) {
  try {
    const { email, password, fullName, credentials, role } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      return res.status(409).json({
        error: 'User Already Exists',
        message: 'A user with this email already exists'
      });
    }

    // Create new user
    const userRole = role || 'professional';
    const isProfessional = userRole === 'professional';
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const user = new User({
      email: email.toLowerCase(),
      password: password,
      fullName: fullName,
      credentials: credentials || '',
      role: userRole,
      isActive: true,
      isVerified: !isProfessional,
      emailVerificationCode: isProfessional ? verificationCode : undefined,
      emailVerificationCodeExpires: isProfessional ? verificationExpires : undefined,
      approvalStatus: isProfessional ? 'pending' : 'approved'
    });

    await user.save();

    let emailResponse = null;

    // if (isProfessional) {
    //   const html = `
    //     <p>Hello ${user.fullName},</p>
    //     <p>Thank you for registering as a professional on Syncora.</p>
    //     <p>Your verification code is:</p>
    //     <h2>${verificationCode}</h2>
    //     <p>This code expires in 24 hours.</p>
    //   `;
    //   emailResponse = await sendEmail({
    //     to: user.email,
    //     subject: 'Your Syncora verification code',
    //     text: `Your verification code is: ${verificationCode}`,
    //     html
    //   });
    // }

    res.status(201).json({
      success: true,
      message: 'User account created successfully',
      user: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        isVerified: user.isVerified
      },
      verificationPreviewUrl: emailResponse?.previewUrl || null
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      error: 'Registration Failed',
      message: error.message || 'An error occurred during registration'
    });
  }
}

async function sendEmailVerification(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Email required',
        message: 'Email is required to send verification instructions.'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({
        error: 'User Not Found',
        message: 'No account exists for that email.'
      });
    }

    if (user.isVerified) {
      return res.status(200).json({
        success: true,
        message: 'Email already verified.'
      });
    }

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    user.emailVerificationCode = verificationCode;
    user.emailVerificationCodeExpires = verificationExpires;
    await user.save();

    const html = `
      <p>Hello ${user.fullName},</p>
      <p>Please use the code below to verify your Syncora email address:</p>
      <h2>${verificationCode}</h2>
      <p>This code expires in 24 hours.</p>
    `;

    const emailResponse = await sendEmail({
      to: user.email,
      subject: 'Your Syncora verification code',
      text: `Your verification code is: ${verificationCode}`,
      html
    });

    res.status(200).json({
      success: true,
      message: 'Verification code sent successfully.',
      previewUrl: emailResponse.previewUrl || null
    });
  } catch (error) {
    console.error('Send verification error:', error);
    res.status(500).json({
      error: 'Failed to send verification code',
      message: error.message
    });
  }
}

async function verifyEmailCode(req, res) {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        error: 'Email and code required',
        message: 'Please provide both email and verification code.'
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase(),
      emailVerificationCode: code,
      emailVerificationCodeExpires: { $gt: new Date() }
    });

    if (!user) {
      return res.status(400).json({
        error: 'Invalid or expired code',
        message: 'The email verification code is invalid or has expired.'
      });
    }

    user.isVerified = true;
    user.emailVerificationCode = undefined;
    user.emailVerificationCodeExpires = undefined;
  //    approvalStatus: {
  //   type: String,
  //   enum: ['pending', 'approved', 'rejected'],
  //   default: 'pending'
  // },
  user.approvalStatus = 'approved';
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Email verified successfully.'
    });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({
      error: 'Failed to verify email',
      message: error.message
    });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Email required',
        message: 'Please provide your email address.'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'No account exists for that email address.'
      });
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    user.passwordResetCode = resetCode;
    user.passwordResetCodeExpires = resetExpires;
    await user.save();

    const html = `
      <p>Hello ${user.fullName},</p>
      <p>You requested a password reset for your Syncora account.</p>
      <p>Your reset code is:</p>
      <h2>${resetCode}</h2>
      <p>This code expires in 1 hour.</p>
      <p>If you did not request it, ignore this message.</p>
    `;

    const emailResponse = await sendEmail({
      to: user.email,
      subject: 'Syncora password reset code',
      text: `Your password reset code is: ${resetCode}`,
      html
    });

    res.status(200).json({
      success: true,
      message: 'Password reset code sent successfully.',
      previewUrl: emailResponse.previewUrl || null
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      error: 'Failed to create password reset code',
      message: error.message
    });
  }
}

async function resetPassword(req, res) {
  try {
    const { email, code, password } = req.body;

    if (!email || !code || !password) {
      return res.status(400).json({
        error: 'Incomplete request',
        message: 'Email, code, and new password are required.'
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase(),
      passwordResetCode: code,
      passwordResetCodeExpires: { $gt: new Date() }
    });

    if (!user) {
      return res.status(400).json({
        error: 'Invalid or expired code',
        message: 'The password reset code is invalid or has expired.'
      });
    }

    user.password = password;
    user.passwordResetCode = undefined;
    user.passwordResetCodeExpires = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successfully.'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      error: 'Failed to reset password',
      message: error.message
    });
  }
}

async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const requesterId = req.userId;
    const requesterRole = req.user.role;
    const updates = req.body || {};

    if (requesterRole !== 'admin' && requesterId.toString() !== id) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only update your own account.'
      });
    }

    const allowedFields = ['fullName', 'credentials'];
    if (requesterRole === 'admin') {
      allowedFields.push('role', 'isActive', 'approvalStatus');
    }

    const data = {};
    allowedFields.forEach(field => {
      if (field in updates) {
        data[field] = updates[field];
      }
    });

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        error: 'No valid updates',
        message: 'No supported fields were provided for update.'
      });
    }

    const user = await User.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true
    }).select('-password -emailVerificationCode -emailVerificationCodeExpires -passwordResetCode -passwordResetCodeExpires');

    if (!user) {
      return res.status(404).json({
        error: 'User Not Found',
        message: 'No user found with that id.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      user
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      error: 'Failed to update user',
      message: error.message
    });
  }
}

async function deleteUser(req, res) {
  try {
    const { id } = req.params;
    const requesterId = req.userId;
    const requesterRole = req.user.role;

    if (requesterRole !== 'admin' && requesterId.toString() !== id) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only delete your own account.'
      });
    }

    const user = await User.findByIdAndDelete(id);

    if (!user) {
      return res.status(404).json({
        error: 'User Not Found',
        message: 'No user found with that id.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'User deleted successfully.'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      error: 'Failed to delete user',
      message: error.message
    });
  }
}

module.exports = {
  login,
  getProfile,
  register,
  sendEmailVerification,
  verifyEmailCode,
  forgotPassword,
  resetPassword,
  updateUser,
  deleteUser
};