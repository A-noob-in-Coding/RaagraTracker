const { verifyAccessToken, extractTokenFromHeader } = require('../utils/jwt');

/**
 * Middleware to verify JWT token in Authorization header
 * Sets req.user with token payload if valid
 * Returns 401 if token is missing or invalid
 */
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token is missing. Please provide a valid token in Authorization header.',
      });
    }

    // Verify token
    const decoded = verifyAccessToken(token);
    req.user = {
      id: decoded.id,
      email: decoded.email,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.message || 'Invalid or expired access token.',
    });
  }
}

module.exports = authMiddleware;