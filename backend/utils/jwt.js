const jwt = require('jsonwebtoken');

/**
 * Generate a JWT access token
 * @param {string} userId - User's database ID
 * @param {string} email - User's email
 * @returns {string} - JWT token
 */
function generateAccessToken(userId, email) {
  const payload = {
    id: userId,
    email: email,
  };

  const token = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRY || process.env.JWT_EXPIRES_IN || '30m',
  });

  return token;
}

/**
 * Verify and decode a JWT access token
 * @param {string} token - JWT token to verify
 * @returns {object} - Decoded token payload
 * @throws {Error} - If token is invalid or expired
 */
function verifyAccessToken(token) {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded;
  } catch (error) {
    throw new Error(`Invalid or expired token: ${error.message}`);
  }
}

/**
 * Extract JWT token from Authorization header
 * Expected format: "Bearer <token>"
 * @param {string} authHeader - Authorization header value
 * @returns {string|null} - Token if valid format, null otherwise
 */
function extractTokenFromHeader(authHeader) {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

module.exports = { generateAccessToken, verifyAccessToken, extractTokenFromHeader };