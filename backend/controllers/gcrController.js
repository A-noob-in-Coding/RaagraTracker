const { google } = require("googleapis");
const Course = require("../models/Course");
const Task = require("../models/Task");
const User = require("../models/User");
const logger = require("../utils/logger");
const gemini = require("../utils/gemini");
const { encrypt, decrypt } = require("../utils/secret");

/**
 * Build an OAuth2 client from an access_token string.
 */
function buildOAuthClient(accessToken) {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return auth;
}

/** The UTC instant of 23:59 on that date in `timeZone` (IANA name); UTC if it is missing or unknown. */
function endOfDay(year, month, day, timeZone) {
  const asUtc = Date.UTC(year, month - 1, day, 23, 59);
  try {
    const format = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
    });
    const offset = (instant) => {
      const p = Object.fromEntries(format.formatToParts(instant).map((x) => [x.type, Number(x.value)]));
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - instant;
    };
    return new Date(asUtc - offset(asUtc - offset(asUtc))); // twice, for days where the offset changes
  } catch {
    return new Date(asUtc);
  }
}

/** Follows nextPageToken and returns every item of a Classroom list call. */
async function listAll(list, params, key) {
  const items = [];
  let pageToken;
  do {
    const { data } = await list({ ...params, pageToken });
    items.push(...(data[key] || []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return items;
}

/**
 * POST /api/gcr/connect
 * Body: { access_token }
 * Stores the Google access_token on the user document so subsequent syncs
 * don't require the frontend to pass the token manually.
 */
async function connectGcr(req, res) {
  const { access_token } = req.body;
  if (typeof access_token !== "string" || !access_token) {
    return res.status(400).json({ success: false, message: "access_token is required." });
  }

  // Store the token directly — validation happens naturally during sync.
  // Pre-validating with classroom.courses.list() was failing when the Classroom
  // API is not enabled in Google Cloud Console, or when the server can't reach
  // googleapis.com. The sync endpoint already handles expired/invalid tokens
  // with a clear GCR_TOKEN_EXPIRED response.
  // Google access tokens live for an hour
  await User.findByIdAndUpdate(req.user.id, {
    gcrAccessToken: encrypt(access_token),
    gcrTokenExpiresAt: new Date(Date.now() + 3600_000),
  });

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
  const user = await User.findById(req.user.id).select("+gcrAccessToken gcrTokenExpiresAt");
  const connected = !!decrypt(user?.gcrAccessToken) && user.gcrTokenExpiresAt > Date.now();
  return res.json({ success: true, connected });
}

/**
 * GET /api/gcr/courses
 * Returns raw GCR course list without storing anything.
 * Uses stored token; falls back to ?access_token= query param.
 */
async function listGcrCourses(req, res) {
  const user = await User.findById(req.user.id).select("gcrAccessToken");
  const access_token = decrypt(user?.gcrAccessToken) || req.query.access_token;

  if (!access_token) {
    return res.status(400).json({
      success: false,
      message: "No Google access token. Connect your Google Classroom account first.",
    });
  }

  const auth = buildOAuthClient(access_token);
  const classroom = google.classroom({ version: "v1", auth });

  const courses = await listAll((p) => classroom.courses.list(p), { courseStates: ["ACTIVE"] }, "courses");

  return res.json({ success: true, count: courses.length, courses });
}

// POST /api/gcr/sync
async function syncGcr(req, res) {
  logger.info('syncGcr: starting sync');
  const user = await User.findById(req.user.id).select("gcrAccessToken");
  const access_token = decrypt(user?.gcrAccessToken) || req.body?.access_token;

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
  let gcrCourses;
  try {
    logger.info('syncGcr: calling classroom.courses.list');
    gcrCourses = await listAll((p) => classroom.courses.list(p), { courseStates: ["ACTIVE"] }, "courses");
    logger.info('syncGcr: got courses response', { count: gcrCourses.length });
  } catch (err) {
    logger.error('syncGcr: classroom.courses.list failed', {
      message: err.message,
      name: err.name,
      status: err.response?.status,
      data: err.response?.data
    });

    const expired = err.response?.status === 401;
    return res.status(expired ? 401 : 502).json({
      success: false,
      message: `Google API Error: ${err.message}`,
      ...(expired && { code: "GCR_TOKEN_EXPIRED" }),
    });
  }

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
    let courseWork = null; // null = could not be fetched, so nothing may be marked as removed
    try {
      logger.info('syncGcr: fetching courseWork', { courseId: gcrCourse.id, name: gcrCourse.name });
      courseWork = await listAll(
        (p) => classroom.courses.courseWork.list(p),
        { courseId: gcrCourse.id, courseWorkStates: ["PUBLISHED"] },
        "courseWork"
      );
      logger.info('syncGcr: got courseWork', { courseId: gcrCourse.id, count: courseWork.length });
    } catch (err) {
      // May fail if user lacks permission for this course's work
      logger.warn('syncGcr: failed to fetch courseWork', { courseId: gcrCourse.id, message: err.message, status: err.response?.status });
    }

    if (courseWork) {
      const ids = courseWork.map((cw) => cw.id);
      const synced = { userId, courseId: courseDoc._id, gcrId: { $ne: null } };
      await Task.updateMany({ ...synced, gcrId: { $nin: ids, $ne: null } }, { state: "DELETED" });
      await Task.updateMany({ ...synced, gcrId: { $in: ids }, state: "DELETED" }, { state: "PENDING" });
    }

    for (const cw of courseWork || []) {
      // Merge GCR dueDate + dueTime → single Date in UTC
      if (!cw.dueDate) continue; // tasks need a deadline
      const { year, month, day } = cw.dueDate;
      // Google omits zero fields, so a missing part of dueTime means 0
      const deadline = cw.dueTime
        ? new Date(Date.UTC(year, month - 1, day, cw.dueTime.hours || 0, cw.dueTime.minutes || 0))
        : endOfDay(year, month, day, req.body.timeZone);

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
          deadline,
          alternateLink: cw.alternateLink || null,
          gcrCreatedAt: cw.creationTime ? new Date(cw.creationTime) : null,
          gcrUpdatedAt: cw.updateTime ? new Date(cw.updateTime) : null,
          $setOnInsert: { state: "PENDING" }, // keep DONE across syncs
        },
        { upsert: true, new: true, runValidators: false }
      );
      stats.tasksUpserted++;
    }
  }

  // Courses Classroom no longer lists as active
  await Course.updateMany(
    { userId, gcrId: { $ne: null, $nin: gcrCourses.map((c) => c.id) } },
    { courseState: "ARCHIVED" }
  );

  return res.json({
    success: true,
    message: "Google Classroom sync complete.",
    stats,
  });
}

/**
 * Internal helper — fetches recent announcements for an array of course objects.
 * Each course must have { _id (ObjectId), gcrId (string), name (string) }.
 * Returns { announcements, insufficientScopes } where insufficientScopes is true
 * when every course failed with a 403 "insufficient authentication scopes" error,
 * indicating the stored token is missing the announcements scope.
 */
async function getAnnouncementsForCourses(classroom, courses) {
  const results = [];
  let scopeErrorCount = 0;
  let eligibleCount = 0;

  for (const course of courses) {
    if (!course.gcrId) continue;
    eligibleCount++;
    try {
      const res = await classroom.courses.announcements.list({
        courseId: course.gcrId,
        announcementStates: ["PUBLISHED"],
        pageSize: 20,
        orderBy: "updateTime desc",
      });
      const items = res.data.announcements || [];
      for (const item of items) {
        const text = (item.text || "").trim();
        if (!text) continue;
        results.push({
          courseId:       String(course._id),
          courseName:     course.name,
          gcrCourseId:    course.gcrId,
          announcementId: item.id,
          postedAt:       item.creationTime || null,
          text,
        });
      }
    } catch (err) {
      const isScopeError =
        err.response?.status === 403 &&
        (err.message || "").toLowerCase().includes("insufficient authentication scopes");
      if (err.response?.status === 401) throw err;
      if (isScopeError) scopeErrorCount++;
      logger.warn("getAnnouncementsForCourses: failed for course", {
        courseId: course.gcrId,
        name: course.name,
        message: err.message,
        status: err.response?.status,
      });
    }
  }

  return {
    announcements: results,
    insufficientScopes: eligibleCount > 0 && scopeErrorCount === eligibleCount,
  };
}

/**
 * POST /api/gcr/extract-tasks
 * Fetches recent announcements from all visible GCR-connected courses,
 * sends them to Gemini, and returns a list of suggested tasks.
 * Nothing is written to the database — the frontend decides what to save.
 */
async function extractAnnouncementTasks(req, res) {
  const user = await User.findById(req.user.id).select("gcrAccessToken");
  const access_token = decrypt(user?.gcrAccessToken);

  if (!access_token) {
    return res.status(400).json({
      success: false,
      message: "No Google access token. Connect your Google Classroom account first.",
    });
  }

  const auth = buildOAuthClient(access_token);
  const classroom = google.classroom({ version: "v1", auth });

  // Only look at courses the user hasn't hidden
  // Use $ne: false so courses that existed before isVisible was added (field absent) are also included
  const visibleCourses = await Course.find({ userId: req.user.id, isVisible: { $ne: false }, gcrId: { $ne: null } }).lean();

  if (!visibleCourses.length) {
    return res.json({ success: true, suggestions: [], message: "No GCR courses are being tracked." });
  }

  let fetchResult;
  try {
    fetchResult = await getAnnouncementsForCourses(classroom, visibleCourses);
  } catch (err) {
    logger.error("extractAnnouncementTasks: failed to fetch announcements", { message: err.message });
    if (err.response?.status === 401) {
      return res.status(401).json({
        success: false,
        message: "Google session expired. Please reconnect your account.",
        code: "GCR_TOKEN_EXPIRED",
      });
    }
    return res.status(500).json({ success: false, message: "Failed to fetch announcements." });
  }

  const { announcements, insufficientScopes } = fetchResult;

  if (insufficientScopes) {
    logger.warn("extractAnnouncementTasks: all courses blocked by insufficient scopes");
    return res.status(403).json({
      success: false,
      message:
        "Your connected Google account hasn't granted the Classroom announcements permission. " +
        "Please disconnect and reconnect your account to allow announcement access.",
      code: "GCR_INSUFFICIENT_SCOPES",
    });
  }

  if (!announcements.length) {
    return res.json({ success: true, suggestions: [], message: "No announcements found in tracked courses." });
  }

  logger.info("extractAnnouncementTasks: sending to Gemini", { count: announcements.length });
  let suggestions;
  try {
    suggestions = await gemini.extractTasksFromAnnouncements(announcements);
  } catch (err) {
    logger.error("extractAnnouncementTasks: Gemini call threw", { message: err.message });
    return res.status(500).json({ success: false, message: "AI extraction failed. Check that GEMINI_API_KEY is set correctly." });
  }
  logger.info("extractAnnouncementTasks: Gemini returned", { count: suggestions.length });

  // Leave out what is already a task in that course
  const keyOf = (courseId, title) => `${courseId}|${String(title).trim().toLowerCase()}`;
  const existing = await Task.find({ userId: req.user.id, state: { $ne: "DELETED" } }).select("courseId title").lean();
  const known = new Set(existing.map((t) => keyOf(t.courseId, t.title)));
  suggestions = suggestions.filter((s) => s && !known.has(keyOf(s.courseId, s.title)));

  return res.json({ success: true, suggestions });
}

module.exports = { connectGcr, disconnectGcr, gcrStatus, listGcrCourses, syncGcr, extractAnnouncementTasks };
