const crypto = require('crypto');

/**
 * Extract anonymous ID from request headers
 * Mobile app will send device UUID in X-Anonymous-ID header
 */
function getAnonymousId(req) {
  // Try to get from header first (preferred method)
  let anonymousId = req.header('X-Anonymous-ID');
  
  // Fallback to query parameter (for testing)
  if (!anonymousId) {
    anonymousId = req.query.anonymousId;
  }
  
  // Validate format (should be UUID-like)
  // if (anonymousId && !isValidAnonymousId(anonymousId)) {
  //   return null;
  // }
  
  return anonymousId;
}

/**
 * Validate anonymous ID format
 */
function isValidAnonymousId(id) {
  // Basic UUID format check or any alphanumeric string 20-50 chars
  const uuidRegex = /^[a-zA-Z0-9-]{20,50}$/;
  return uuidRegex.test(id);
}

/**
 * Generate a hash for anonymous post IDs (for community posts)
 * This creates a different ID for each post even from same user
 */
function generateAnonymousPostId(anonymousId, postContent) {
  // const timestamp = Date.now();
  // const randomBytes = crypto.randomBytes(8).toString('hex');
  // const combined = `${anonymousId}-${timestamp}-${randomBytes}`;
  
  // return crypto
  //   .createHash('sha256')
  //   .update(combined)
  //   .digest('hex')
  //   .substring(0, 16);
  return anonymousId;
}

/**
 * Middleware to require anonymous ID
 */
function requireAnonymousId(req, res, next) {
  const anonymousId = getAnonymousId(req);
  
  if (!anonymousId) {
    return res.status(400).json({
      error: 'Anonymous ID required',
      message: 'Please provide X-Anonymous-ID header or anonymousId query parameter'
    });
  }
  
  req.anonymousId = anonymousId;
  next();
}

module.exports = {
  getAnonymousId,
  isValidAnonymousId,
  generateAnonymousPostId,
  requireAnonymousId
};