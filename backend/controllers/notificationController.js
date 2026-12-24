const Notification = require("../models/Notification");
const Task = require("../models/Task");

/**
 * Classify a deadline into an urgency tier (1–3 days only).
 * Returns null if the task is overdue or more than 3 days away.
 */
function classifyDeadline(deadline) {
  const now = new Date();
  const dl = new Date(deadline);
  const diffMs = dl - now;
  const diffDays = diffMs / 86400000; // ms → days

  // Skip overdue tasks (past deadline) and tasks > 3 days away
  if (diffMs < 0) return null;
  if (diffDays <= 1) return "DUE_IN_1_DAY";
  if (diffDays <= 2) return "DUE_IN_2_DAYS";
  if (diffDays <= 3) return "DUE_IN_3_DAYS";
  if (diffDays <= 7) return "DUE_THIS_WEEK";
  return null; // more than 7 days away
}

/**
 * Build a human-readable message for each notification type.
 */
function buildMessage(type, taskTitle, courseName, deadline) {
  const dlStr = new Date(deadline).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  switch (type) {
    case "DUE_IN_1_DAY":
      return `"${taskTitle}" in ${courseName} is due within 24 hours (${dlStr}).`;
    case "DUE_IN_2_DAYS":
      return `"${taskTitle}" in ${courseName} is due in 2 days (${dlStr}).`;
    case "DUE_IN_3_DAYS":
      return `"${taskTitle}" in ${courseName} is due in 3 days (${dlStr}).`;
    case "DUE_THIS_WEEK":
      return `"${taskTitle}" in ${courseName} is due this week (${dlStr}).`;
    default:
      return `"${taskTitle}" deadline: ${dlStr}.`;
  }
}

/**
 * Build a short title for the notification.
 */
function buildTitle(type) {
  switch (type) {
    case "DUE_IN_1_DAY":
      return "🔴 Due in 1 Day";
    case "DUE_IN_2_DAYS":
      return "🟡 Due in 2 Days";
    case "DUE_IN_3_DAYS":
      return "📅 Due in 3 Days";
    case "DUE_THIS_WEEK":
      return "📆 Due This Week";
    default:
      return "Notification";
  }
}

// ── GET /api/notifications ──────────────────────────────────────────
// Generates fresh notifications from task deadlines, then returns them.
async function getNotifications(req, res) {
  const userId = req.user.id;

  // 1. Fetch all non-done tasks for this user
  const tasks = await Task.find({
    userId,
    state: { $nin: ["DONE", "DELETED"] },
    deadline: { $ne: null },
  }).populate("courseId", "name courseState isVisible");

  // Filter out tasks from archived or hidden courses
  const activeTasks = tasks.filter(
    (t) => t.courseId && t.courseId.courseState !== "ARCHIVED" && t.courseId.isVisible !== false
  );

  // 2. Upsert notifications for each qualifying task
  const bulkOps = [];

  for (const task of activeTasks) {
    const type = classifyDeadline(task.deadline);
    if (!type) continue; // deadline > 7 days away

    const courseName = task.courseId?.name || "Unknown Course";
    const title = buildTitle(type);
    const message = buildMessage(type, task.title, courseName, task.deadline);

    bulkOps.push({
      updateOne: {
        filter: { userId, taskId: task._id, type },
        update: {
          $setOnInsert: {
            userId,
            taskId: task._id,
            type,
            read: false,
            alertAt: new Date(),
          },
          $set: { title, message },
        },
        upsert: true,
      },
    });
  }

  if (bulkOps.length > 0) {
    await Notification.bulkWrite(bulkOps);
  }

  // 3. Drop everything that is not current: done, deleted, overdue or old urgency tier
  const current = bulkOps.map(({ updateOne: { filter } }) => ({ taskId: filter.taskId, type: filter.type }));
  await Notification.deleteMany(current.length ? { userId, $nor: current } : { userId });

  // 4. Fetch and return notifications (newest first, limit 50)
  const notifications = await Notification.find({ userId, dismissed: { $ne: true } })
    .populate({
      path: "taskId",
      select: "title deadline state courseId",
      populate: { path: "courseId", select: "name" },
    })
    .sort({ createdAt: -1 })
    .limit(50);

  const unreadCount = await Notification.countDocuments({ userId, read: false, dismissed: { $ne: true } });

  return res.json({
    success: true,
    count: notifications.length,
    unreadCount,
    notifications,
  });
}

// ── PATCH /api/notifications/:id/read ───────────────────────────────
async function markAsRead(req, res) {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { read: true },
    { new: true }
  );
  if (!notif) {
    return res
      .status(404)
      .json({ success: false, message: "Notification not found." });
  }
  return res.json({ success: true, notification: notif });
}

// ── PATCH /api/notifications/read-all ───────────────────────────────
async function markAllAsRead(req, res) {
  await Notification.updateMany(
    { userId: req.user.id, read: false },
    { read: true }
  );
  return res.json({ success: true, message: "All notifications marked as read." });
}

// ── DELETE /api/notifications/:id ───────────────────────────────────
async function dismissNotification(req, res) {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { dismissed: true }
  );
  if (!notif) {
    return res
      .status(404)
      .json({ success: false, message: "Notification not found." });
  }
  return res.json({ success: true, message: "Notification dismissed." });
}

// ── DELETE /api/notifications ───────────────────────────────────────
async function clearAll(req, res) {
  await Notification.updateMany({ userId: req.user.id }, { dismissed: true });
  return res.json({ success: true, message: "All notifications cleared." });
}

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  dismissNotification,
  clearAll,
};
