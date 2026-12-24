const express = require("express");
const cors = require("cors");
require("dotenv").config();
const logger = require("./utils/logger");
const rateLimit = require("./middlwares/rateLimit");

const { connectDB } = require("./config/db");
const authRoutes = require("./routes/auth");
const courseRoutes = require("./routes/courses");
const taskRoutes = require("./routes/tasks");
const gcrRoutes = require("./routes/gcr");
const otpRoutes = require("./routes/otp");
const notificationRoutes = require("./routes/notifications");
const studySessionRoutes = require("./routes/studySessions");

connectDB();

const app = express();
// Behind a reverse proxy set TRUST_PROXY=1, otherwise every client shares the proxy's IP for rate limits
app.set("trust proxy", Number(process.env.TRUST_PROXY) || false);

// ── Middleware ──────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "2mb" })); // avatars arrive as data URLs
app.use((req, _res, next) => { req.body ||= {}; next(); });

// ── HTTP request logger ─────────────────────────────────────
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.originalUrl}`, req.body && Object.keys(req.body).length
    ? Object.fromEntries(Object.entries(req.body).filter(([k]) => !['password','credential','access_token','code','avatar','data'].includes(k)))
    : undefined);
  next();
});

// ── Frontend log receiver (no auth required) ─────────────────
app.post('/api/log', rateLimit(120, 60_000), (req, res) => {
  const { level = 'INFO', message = '', data } = req.body;
  const clip = (v, n) => String(v).replace(/[\r\n]+/g, ' ').slice(0, n);
  logger.frontend(clip(level, 5).padEnd(5), clip(message, 500), data === undefined ? undefined : clip(JSON.stringify(data), 2000));
  res.json({ ok: true });
});

// ── Routes ──────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/gcr", gcrRoutes);
app.use("/api/otp", otpRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/study-sessions", studySessionRoutes);

// Health check
app.get("/", (req, res) => res.json({ status: "ok" }));

// ── 404 handler ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found." });
});

// ── Global error handler ────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, { message: err.message, stack: err.stack });
  const badInput = err.name === "CastError" || err.name === "ValidationError";
  const status = err.code === 11000 ? 409 : badInput ? 400 : err.status || 500;
  const message = err.code === 11000 ? "Already exists."
    : badInput ? "Invalid input."
    : status < 500 ? err.message : "Internal server error.";
  res.status(status).json({ success: false, message });
});

// ── Start ───────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
