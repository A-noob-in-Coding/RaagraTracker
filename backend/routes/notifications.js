const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlwares/authMiddleware");
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  dismissNotification,
  clearAll,
} = require("../controllers/notificationController");

router.use(authMiddleware); // all notification routes require auth

router.get("/", getNotifications);
router.patch("/read-all", markAllAsRead);
router.patch("/:id/read", markAsRead);
router.delete("/:id", dismissNotification);
router.delete("/", clearAll);

module.exports = router;
