const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const Course = require("../models/Course");
const Task = require("../models/Task");
const Notification = require("../models/Notification");
const StudySession = require("../models/StudySession");
const { isVerified, clearVerified } = require("../utils/otpStore");
const { hashPassword, comparePassword } = require("../utils/hashPassword");
const { generateAccessToken } = require("../utils/jwt");
const logger = require("../utils/logger");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Emails are case-insensitive; accounts saved earlier may still contain capitals
const findByEmail = async (email) =>
  (await User.findOne({ email })) || User.findOne({ email }).collation({ locale: "en", strength: 2 });

// POST /api/auth/register
async function register(req, res) {
  const { name, email, password } = req.body;

  if (![name, email, password].every((v) => typeof v === "string" && v)) {
    return res.status(400).json({ success: false, message: "name, email, and password are required." });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
  }
  if (!isVerified(email)) {
    return res.status(403).json({ success: false, message: "Verify your email first." });
  }

  const existing = await findByEmail(email);
  if (existing) {
    return res.status(409).json({ success: false, message: "Email already registered." });
  }

  const hashed = await hashPassword(password);
  const user = await User.create({ name, email: email.toLowerCase(), password: hashed });
  clearVerified(email);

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

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return res.status(400).json({ success: false, message: "email and password are required." });
  }

  const user = await findByEmail(email);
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

  if (avatar && !/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/.test(avatar)) {
    return res.status(400).json({ success: false, message: "Invalid avatar." });
  }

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
  await Notification.deleteMany({ userId });
  await StudySession.deleteMany({ userId });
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

  if (!email || !payload.email_verified) {
    return res.status(400).json({ success: false, message: "Google account has no email." });
  }

  // Find existing user by googleId OR email (merge if email matches)
  let user = (await User.findOne({ googleId })) || (await findByEmail(email));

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
      email: email.toLowerCase(),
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
  const { access_token, name, avatar } = req.body;

  if (typeof access_token !== "string" || !access_token) {
    return res.status(400).json({ success: false, message: "access_token is required." });
  }

  // Identity comes only from Google's answer, never from the request body.
  // Any failure here rejects the login.
  let info;
  try {
    const response = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(access_token)}`
    );
    info = await response.json();
    if (!response.ok) info = null;
  } catch (err) {
    logger.error("googleAuthToken: tokeninfo unreachable", { message: err.message });
    return res.status(503).json({ success: false, message: "Could not reach Google. Try again." });
  }

  if (!info || info.aud !== process.env.GOOGLE_CLIENT_ID || !info.sub || !info.email || String(info.email_verified) !== "true") {
    return res.status(401).json({ success: false, message: "Google access_token invalid." });
  }
  const { sub: googleId, email } = info;

  // Find or create user
  try {
    logger.info('googleAuthToken: finding or creating user', { email, googleId });
    let user = (await User.findOne({ googleId })) || (await findByEmail(email));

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
        googleId,
        email: email.toLowerCase(),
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
