const StudySession = require("../models/StudySession");

// GET /api/study-sessions
// Returns all sessions for the logged-in user, newest first
async function getSessions(req, res) {
  const sessions = await StudySession.find({ userId: req.user.id }).sort({
    createdAt: -1,
  });
  return res.json({ success: true, count: sessions.length, sessions });
}

// POST /api/study-sessions
async function createSession(req, res) {
  const { title, durationMinutes, notes } = req.body;

  if (typeof title !== "string" || !title.trim() || !durationMinutes) {
    return res
      .status(400)
      .json({ success: false, message: "title and durationMinutes are required." });
  }

  if (await StudySession.exists({ userId: req.user.id, state: "ACTIVE" })) {
    return res.status(409).json({ success: false, message: "Finish the current session first." });
  }

  const session = await StudySession.create({
    userId: req.user.id,
    title: title.trim(),
    durationMinutes: Number(durationMinutes),
    notes: typeof notes === "string" ? notes.trim() || null : null,
    startedAt: new Date(), // Session timer begins immediately on creation
    state: "ACTIVE",
  });

  return res.status(201).json({ success: true, session });
}

// PATCH /api/study-sessions/:id
// Used to update state (COMPLETED / CANCELLED) and record endedAt
async function updateSession(req, res) {
  const ALLOWED_STATES = ["COMPLETED", "CANCELLED"];
  const { state } = req.body;

  if (!state || !ALLOWED_STATES.includes(state)) {
    return res.status(400).json({
      success: false,
      message: `state must be one of: ${ALLOWED_STATES.join(", ")}`,
    });
  }

  const updates = { state, endedAt: new Date() };

  const session = await StudySession.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id, state: "ACTIVE" },
    updates,
    { new: true, runValidators: true }
  );

  if (!session) {
    return res.status(404).json({ success: false, message: "Session not found." });
  }

  return res.json({ success: true, session });
}

// DELETE /api/study-sessions/:id
async function deleteSession(req, res) {
  const session = await StudySession.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!session) {
    return res.status(404).json({ success: false, message: "Session not found." });
  }

  return res.json({ success: true, message: "Session deleted." });
}

module.exports = { getSessions, createSession, updateSession, deleteSession };
