const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlwares/authMiddleware");
const { register, login, getMe, updateMe, deleteMe, googleAuth, googleAuthToken } = require("../controllers/authController");

router.post("/register", register);
router.post("/login", login);
router.post("/google", googleAuth);
router.post("/google-token", googleAuthToken);
router.get("/me", authMiddleware, getMe);
router.put("/me", authMiddleware, updateMe);
router.delete("/me", authMiddleware, deleteMe);

module.exports = router;
