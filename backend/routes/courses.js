const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlwares/authMiddleware");
const {
  getCourses,
  createCourse,
  getCourse,
  updateCourse,
  deleteCourse,
} = require("../controllers/courseController");

router.use(authMiddleware); // all course routes require auth

router.get("/", getCourses);
router.post("/", createCourse);
router.get("/:id", getCourse);
router.put("/:id", updateCourse);
router.delete("/:id", deleteCourse);

module.exports = router;
