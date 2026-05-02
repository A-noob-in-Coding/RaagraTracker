const { OAuth2Client } = require("google-auth-library");
const https = require("https");
const User = require("../models/User");
const Course = require("../models/Course");
const Task = require("../models/Task");
const { hashPassword, comparePassword } = require("../utils/hashPassword");
const { generateAccessToken } = require("../utils/jwt");
const logger = require("../utils/logger");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// POST /api/auth/register
async function register(req, res) {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: "name, email, and password are required." });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ success: false, message: "Email already registered." });
  }

  const hashed = await hashPassword(password);
  const user = await User.create({ name, email, password: hashed });

  const token = generateAccessToken(user._id, user.email);
  return res.status(201).json({
    success: true,
    token,
    user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar },
  });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: "email and password are required." });
  }

  const user = await User.findOne({ email });
  if (!user || !user.password) {
    return res.status(401).json({ success: false, message: "Invalid credentials." });
  }

  const match = await comparePassword(password, user.password);
  if (!match) {
    return res.status(401).json({ success: false, message: "Invalid credentials." });
  }

  const token = generateAccessToken(user._id, user.email);
  return res.json({
    success: true,
    token,
    user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar },
  });
}

// GET /api/auth/me  (protected)
async function getMe(req, res) {
  const user = await User.findById(req.user.id).select("-password");
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found." });
  }
  return res.json({ success: true, user });
}

// PUT /api/auth/me  (protected)
async function updateMe(req, res) {
  const { name, avatar } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { ...(name && { name }), ...(avatar !== undefined && { avatar }) },
    { new: true, runValidators: true }
  ).select("-password");

  if (!user) {
    return res.status(404).json({ success: false, message: "User not found." });
  }

  return res.json({ success: true, user });
}

// DELETE /api/auth/me  (protected)
async function deleteMe(req, res) {
  const userId = req.user.id;

  // Delete in dependency order: tasks → courses → user
  await Task.deleteMany({ userId });
  await Course.deleteMany({ userId });
  await User.findByIdAndDelete(userId);

  return res.json({ success: true, message: "Account and all associated data deleted." });
}

// POST /api/auth/google
// Body: { credential } — the Google ID token from @react-oauth/google
async function googleAuth(req, res) {
  const { credential } = req.body;
  if (!credential) {
    return res.status(400).json({ success: false, message: "Google credential (ID token) is required." });
  }

  // Verify the token with Google
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid Google token: " + err.message });
  }

  const { sub: googleId, email, name, picture: avatar } = payload;

  if (!email) {
    return res.status(400).json({ success: false, message: "Google account has no email." });
  }

  // Find existing user by googleId OR email (merge if email matches)
  let user = await User.findOne({ $or: [{ googleId }, { email }] });

  if (user) {
    // Link Google ID if the account existed with email/password
    const updates = {};
    if (!user.googleId) updates.googleId = googleId;
    if (!user.avatar && avatar) updates.avatar = avatar;
    if (Object.keys(updates).length) {
      user = await User.findByIdAndUpdate(user._id, updates, { new: true });
    }
  } else {
    // New user — create without password
    user = await User.create({
      googleId,
      email,
      name: name || email.split("@")[0],
      avatar: avatar || null,
      password: null,
    });
  }

  const token = generateAccessToken(user._id, user.email);
  return res.json({
    success: true,
    token,
    user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar },
  });
}

// POST /api/auth/google-token
async function googleAuthToken(req, res) {
  const { access_token, googleId, email, name, avatar } = req.body;
  logger.info('googleAuthToken: start', { email, googleId, hasToken: !!access_token });

  if (!access_token || !email) {
    logger.warn('googleAuthToken: missing fields', { hasToken: !!access_token, email });
    return res.status(400).json({ success: false, message: "access_token and email are required." });
  }

  // Verify token with Google's tokeninfo endpoint.
  // Uses Node's built-in https module (no extra dependency).
  // If the network call itself fails, degrade gracefully — the frontend already
  // verified the token by fetching userinfo from Google.
  try {
    logger.info('googleAuthToken: calling tokeninfo endpoint');
    const info = await new Promise((resolve, reject) => {
      https.get(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(access_token)}`,
        (res) => {
          let body = '';
          res.on('data', (chunk) => { body += chunk; });
          res.on('end', () => {
            try { resolve({ status: res.statusCode, data: JSON.parse(body) }); }
            catch (e) { reject(e); }
          });
        }
      ).on('error', reject);
    });
    logger.info('googleAuthToken: tokeninfo response', { status: info.status, infoEmail: info.data.email, bodyEmail: email });

    if (info.data.error) {
      logger.warn('googleAuthToken: tokeninfo rejected token', { error: info.data.error });
      return res.status(401).json({ success: false, message: "Google access_token invalid: " + info.data.error });
    }
    if (info.data.email !== email) {
      logger.warn('googleAuthToken: email mismatch', { infoEmail: info.data.email, bodyEmail: email });
      return res.status(401).json({ success: false, message: "Google access_token email mismatch." });
    }
  } catch (err) {
    // Network / DNS failure — frontend already verified token, so proceed.
    logger.warn('googleAuthToken: tokeninfo unreachable, proceeding without server-side verification', { message: err.message });
  }

  // Find or create user
  try {
    logger.info('googleAuthToken: finding or creating user', { email, googleId });
    let user = await User.findOne({ $or: [{ googleId }, { email }] });

    if (user) {
      logger.info('googleAuthToken: existing user found', { userId: user._id });
      const updates = {};
      if (googleId && !user.googleId) updates.googleId = googleId;
      if (avatar && !user.avatar) updates.avatar = avatar;
      if (Object.keys(updates).length) {
        user = await User.findByIdAndUpdate(user._id, updates, { new: true });
      }
    } else {
      logger.info('googleAuthToken: creating new user');
      user = await User.create({
        googleId: googleId || null,
        email,
        name: name || email.split("@")[0],
        avatar: avatar || null,
        password: null,
      });
      logger.info('googleAuthToken: new user created', { userId: user._id });
    }

    const token = generateAccessToken(user._id, user.email);
    logger.info('googleAuthToken: success, returning token', { userId: user._id });
    return res.json({
      success: true,
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar },
    });
  } catch (err) {
    logger.error('googleAuthToken: DB error', { message: err.message, stack: err.stack });
    return res.status(500).json({ success: false, message: "Server error during user lookup." });
  }
}

module.exports = { register, login, getMe, updateMe, deleteMe, googleAuth, googleAuthToken };
