const Task = require("../models/Task");
const Course = require("../models/Course");

// GET /api/tasks
// Query params: courseId, state, upcoming=true (deadline > now)
async function getTasks(req, res) {
  const filter = { userId: req.user.id };

  if (req.query.courseId) filter.courseId = req.query.courseId;
  filter.state = req.query.state || { $ne: "DELETED" }; // removed in Classroom
  if (req.query.upcoming === "true") filter.deadline = { $gte: new Date() };

  const tasks = await Task.find(filter)
    .populate("courseId", "name section subject courseState isVisible")
    .sort({ deadline: 1 });

  // Filter out tasks that belong to archived or hidden courses
  const filteredTasks = tasks.filter(t => t.courseId && t.courseId.courseState !== 'ARCHIVED' && t.courseId.isVisible !== false);

  return res.json({ success: true, count: filteredTasks.length, tasks: filteredTasks });
}

// POST /api/tasks
async function createTask(req, res) {
  const { courseId, title, description, workType, state, deadline } = req.body;

  if (!courseId || !title || !deadline) {
    return res.status(400).json({ success: false, message: "courseId, title, and deadline are required." });
  }

  // Verify the course belongs to this user
  const course = await Course.findOne({ _id: courseId, userId: req.user.id });
  if (!course) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }

  const task = await Task.create({
    userId: req.user.id,
    courseId,
    title,
    description,
    workType,
    state: state || "PENDING",
    deadline: new Date(deadline),
  });

  await task.populate("courseId", "name section subject");
  return res.status(201).json({ success: true, task });
}

// GET /api/tasks/:id
async function getTask(req, res) {
  const task = await Task.findOne({ _id: req.params.id, userId: req.user.id })
    .populate("courseId", "name section subject");
  if (!task) {
    return res.status(404).json({ success: false, message: "Task not found." });
  }
  return res.json({ success: true, task });
}

// PUT /api/tasks/:id
async function updateTask(req, res) {
  const ALLOWED = ["title", "description", "workType", "state", "deadline", "alternateLink", "courseId"];
  const updates = {};
  ALLOWED.forEach((f) => {
    if (req.body[f] !== undefined) {
      updates[f] = f === "deadline" ? new Date(req.body[f]) : req.body[f];
    }
  });

  if (updates.courseId !== undefined && !(await Course.exists({ _id: updates.courseId, userId: req.user.id }))) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    updates,
    { new: true, runValidators: true }
  ).populate("courseId", "name section subject");

  if (!task) {
    return res.status(404).json({ success: false, message: "Task not found." });
  }
  return res.json({ success: true, task });
}

// DELETE /api/tasks/:id
async function deleteTask(req, res) {
  const task = await Task.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
  if (!task) {
    return res.status(404).json({ success: false, message: "Task not found." });
  }
  return res.json({ success: true, message: "Task deleted." });
}

// PATCH /api/tasks/:id/state  — toggle PENDING ↔ DONE
async function updateTaskState(req, res) {
  const { state } = req.body;
  const VALID_STATES = ["PUBLISHED", "DRAFT", "DELETED", "PENDING", "DONE"];

  if (!state || !VALID_STATES.includes(state)) {
    return res.status(400).json({ success: false, message: `state must be one of: ${VALID_STATES.join(", ")}` });
  }

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { state },
    { new: true }
  );

  if (!task) {
    return res.status(404).json({ success: false, message: "Task not found." });
  }
  return res.json({ success: true, task });
}

module.exports = { getTasks, createTask, getTask, updateTask, deleteTask, updateTaskState };
