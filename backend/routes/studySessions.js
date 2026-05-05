const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlwares/authMiddleware");
const {
  getSessions,
  createSession,
  updateSession,
  deleteSession,
} = require("../controllers/studySessionController");

router.use(authMiddleware); // all routes require auth

router.get("/", getSessions);
router.post("/", createSession);
router.patch("/:id", updateSession);
router.delete("/:id", deleteSession);

module.exports = router;
