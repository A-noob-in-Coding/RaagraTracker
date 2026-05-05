const express = require("express");
const cors = require("cors");
require("dotenv").config();
const logger = require("./utils/logger");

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

// ── Middleware ──────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── HTTP request logger ─────────────────────────────────────
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.originalUrl}`, req.body && Object.keys(req.body).length
    ? Object.fromEntries(Object.entries(req.body).filter(([k]) => !['password','credential','access_token'].includes(k)))
    : undefined);
  next();
});

// ── Frontend log receiver (no auth required) ─────────────────
app.post('/api/log', (req, res) => {
  const { level = 'INFO', message = '', data } = req.body || {};
  logger.frontend(level.padEnd(5), message, data);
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
  const status = err.status || 500;
  const message = err.message || "Internal server error.";
  res.status(status).json({ success: false, message });
});

// ── Start ───────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
