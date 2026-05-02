const { google } = require("googleapis");
const Course = require("../models/Course");
const Task = require("../models/Task");
const User = require("../models/User");
const logger = require("../utils/logger");

/**
 * Build an OAuth2 client from an access_token string.
 */
function buildOAuthClient(accessToken) {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return auth;
}

/**
 * POST /api/gcr/connect
 * Body: { access_token }
 * Stores the Google access_token on the user document so subsequent syncs
 * don't require the frontend to pass the token manually.
 */
async function connectGcr(req, res) {
  const { access_token } = req.body;
  if (!access_token) {
    return res.status(400).json({ success: false, message: "access_token is required." });
  }

  // Store the token directly — validation happens naturally during sync.
  // Pre-validating with classroom.courses.list() was failing when the Classroom
  // API is not enabled in Google Cloud Console, or when the server can't reach
  // googleapis.com. The sync endpoint already handles expired/invalid tokens
  // with a clear GCR_TOKEN_EXPIRED response.
  await User.findByIdAndUpdate(req.user.id, { gcrAccessToken: access_token });

  return res.json({ success: true, message: "Google Classroom connected successfully." });
}

/**
 * DELETE /api/gcr/connect
 * Removes the stored GCR access token from the user document.
 */
async function disconnectGcr(req, res) {
  await User.findByIdAndUpdate(req.user.id, { gcrAccessToken: null });
  return res.json({ success: true, message: "Google Classroom disconnected." });
}

/**
 * GET /api/gcr/status
 * Returns whether the user has a stored GCR access token.
 */
async function gcrStatus(req, res) {
  const user = await User.findById(req.user.id).select("gcrAccessToken");
  return res.json({ success: true, connected: !!user?.gcrAccessToken });
}

/**
 * GET /api/gcr/courses
 * Returns raw GCR course list without storing anything.
 * Uses stored token; falls back to ?access_token= query param.
 */
async function listGcrCourses(req, res) {
  const user = await User.findById(req.user.id).select("gcrAccessToken");
  const access_token = user?.gcrAccessToken || req.query.access_token;

  if (!access_token) {
    return res.status(400).json({
      success: false,
      message: "No Google access token. Connect your Google Classroom account first.",
    });
  }

  const auth = buildOAuthClient(access_token);
  const classroom = google.classroom({ version: "v1", auth });

  const response = await classroom.courses.list({ courseStates: ["ACTIVE"] });
  const courses = response.data.courses || [];

  return res.json({ success: true, count: courses.length, courses });
}

// POST /api/gcr/sync
async function syncGcr(req, res) {
  logger.info('syncGcr: starting sync');
  const user = await User.findById(req.user.id).select("gcrAccessToken");
  const access_token = user?.gcrAccessToken || req.body.access_token;

  if (!access_token) {
    logger.warn('syncGcr: missing access_token');
    return res.status(400).json({
      success: false,
      message: "No Google access token. Connect your Google Classroom account first.",
    });
  }

  const auth = buildOAuthClient(access_token);
  const classroom = google.classroom({ version: "v1", auth });
  const userId = req.user.id;

  // 1. Fetch all active courses from GCR
  let coursesRes;
  try {
    logger.info('syncGcr: calling classroom.courses.list');
    coursesRes = await classroom.courses.list({ courseStates: ["ACTIVE"] });
    logger.info('syncGcr: got courses response', { count: coursesRes.data.courses?.length || 0 });
  } catch (err) {
    logger.error('syncGcr: classroom.courses.list failed', {
      message: err.message,
      name: err.name,
      status: err.response?.status,
      data: err.response?.data
    });

    // TEMPORARILY disable auto-disconnect so the token stays visible for debugging
    // await User.findByIdAndUpdate(userId, { gcrAccessToken: null });
    
    return res.status(401).json({
      success: false,
      message: `Google API Error: ${err.message}`, // Expose the real error to the frontend
      code: "GCR_TOKEN_EXPIRED",
    });
  }

  const gcrCourses = coursesRes.data.courses || [];
  const stats = { coursesUpserted: 0, tasksUpserted: 0 };

  for (const gcrCourse of gcrCourses) {
    // 2. Upsert each course
    const courseDoc = await Course.findOneAndUpdate(
      { userId, gcrId: gcrCourse.id },
      {
        userId,
        gcrId: gcrCourse.id,
        name: gcrCourse.name,
        section: gcrCourse.section || null,
        description: gcrCourse.description || null,
        courseState: gcrCourse.courseState || "ACTIVE",
        alternateLink: gcrCourse.alternateLink || null,
        gcrCreatedAt: gcrCourse.creationTime ? new Date(gcrCourse.creationTime) : null,
        gcrUpdatedAt: gcrCourse.updateTime ? new Date(gcrCourse.updateTime) : null,
      },
      { upsert: true, new: true, runValidators: true }
    );
    stats.coursesUpserted++;

    // 3. Fetch courseWork for this course
    let courseWork = [];
    try {
      logger.info('syncGcr: fetching courseWork', { courseId: gcrCourse.id, name: gcrCourse.name });
      const cwRes = await classroom.courses.courseWork.list({
        courseId: gcrCourse.id,
        courseWorkStates: ["PUBLISHED"],
      });
      courseWork = cwRes.data.courseWork || [];
      logger.info('syncGcr: got courseWork', { courseId: gcrCourse.id, count: courseWork.length });
    } catch (err) {
      // May fail if user lacks permission for this course's work
      logger.warn('syncGcr: failed to fetch courseWork', { courseId: gcrCourse.id, message: err.message, status: err.response?.status });
    }

    for (const cw of courseWork) {
      // Merge GCR dueDate + dueTime → single Date in UTC
      let deadline = null;
      if (cw.dueDate) {
        const { year, month, day } = cw.dueDate;
        const h = cw.dueTime?.hours || 23;
        const m = cw.dueTime?.minutes || 59;
        deadline = new Date(Date.UTC(year, month - 1, day, h, m));
      }

      await Task.findOneAndUpdate(
        { userId, gcrId: cw.id },
        {
          userId,
          courseId: courseDoc._id,
          gcrCourseId: gcrCourse.id,
          gcrId: cw.id,
          title: cw.title,
          description: cw.description || null,
          workType: cw.workType || null,
          state: cw.state === "PUBLISHED" ? "PENDING" : cw.state,
          deadline,
          alternateLink: cw.alternateLink || null,
          gcrCreatedAt: cw.creationTime ? new Date(cw.creationTime) : null,
          gcrUpdatedAt: cw.updateTime ? new Date(cw.updateTime) : null,
        },
        { upsert: true, new: true, runValidators: false }
      );
      stats.tasksUpserted++;
    }
  }

  return res.json({
    success: true,
    message: "Google Classroom sync complete.",
    stats,
  });
}

module.exports = { connectGcr, disconnectGcr, gcrStatus, listGcrCourses, syncGcr };
