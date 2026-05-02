const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlwares/authMiddleware");
const {
  getTasks,
  createTask,
  getTask,
  updateTask,
  deleteTask,
  updateTaskState,
} = require("../controllers/taskController");

router.use(authMiddleware); // all task routes require auth

router.get("/", getTasks);
router.post("/", createTask);
router.get("/:id", getTask);
router.put("/:id", updateTask);
router.delete("/:id", deleteTask);
router.patch("/:id/state", updateTaskState);

module.exports = router;
