const Course = require("../models/Course");
const Task = require("../models/Task");

// GET /api/courses
// Query params:
//   ?state=ACTIVE|ARCHIVED|...   — filter by courseState
//   ?includeHidden=true          — include courses with isVisible=false (for GCR page)
async function getCourses(req, res) {
  const filter = { userId: req.user.id };
  if (req.query.state) filter.courseState = req.query.state;
  // By default, exclude hidden courses; GCR page passes ?includeHidden=true
  if (req.query.includeHidden !== "true") {
    filter.isVisible = { $ne: false };
  }

  const courses = await Course.find(filter).sort({ createdAt: -1 });
  return res.json({ success: true, count: courses.length, courses });
}

// POST /api/courses
async function createCourse(req, res) {
  const { name, section, description, courseState } = req.body;

  if (!name) {
    return res.status(400).json({ success: false, message: "name is required." });
  }

  const course = await Course.create({
    userId: req.user.id,
    name,
    section: section || undefined,
    description: description || undefined,
    courseState: courseState || "ACTIVE",
  });

  return res.status(201).json({ success: true, course });
}

// GET /api/courses/:id
async function getCourse(req, res) {
  const course = await Course.findOne({ _id: req.params.id, userId: req.user.id });
  if (!course) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }
  return res.json({ success: true, course });
}

// PUT /api/courses/:id
async function updateCourse(req, res) {
  const ALLOWED = ["name", "section", "description", "courseState", "isVisible"];
  const updates = {};
  ALLOWED.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

  const course = await Course.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    updates,
    { new: true, runValidators: true }
  );

  if (!course) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }
  return res.json({ success: true, course });
}

// DELETE /api/courses/:id
async function deleteCourse(req, res) {
  const course = await Course.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
  if (!course) {
    return res.status(404).json({ success: false, message: "Course not found." });
  }

  // Cascade delete tasks belonging to this course
  await Task.deleteMany({ courseId: course._id, userId: req.user.id });

  return res.json({ success: true, message: "Course and its tasks deleted." });
}

module.exports = { getCourses, createCourse, getCourse, updateCourse, deleteCourse };

