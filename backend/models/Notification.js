const mongoose = require("mongoose");

/**
 * Notification types — only upcoming deadlines (1–3 days out):
 *   DUE_IN_1_DAY  — deadline is within the next 24 hours
 *   DUE_IN_2_DAYS — deadline is within the next 24–48 hours
 *   DUE_IN_3_DAYS — deadline is within the next 48–72 hours
 */
const NOTIF_TYPES = [
  "DUE_IN_1_DAY",
  "DUE_IN_2_DAYS",
  "DUE_IN_3_DAYS",
  "DUE_THIS_WEEK",
];

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
    },
    type: {
      type: String,
      enum: NOTIF_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    read: {
      type: Boolean,
      default: false,
    },
    // Kept after dismissal so the next poll does not recreate it
    dismissed: {
      type: Boolean,
      default: false,
    },
    // When this notification should become visible
    alertAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true, // createdAt & updatedAt
  }
);

// Index for efficient per-user queries sorted by newest first
notificationSchema.index({ userId: 1, createdAt: -1 });
// Unique compound index to prevent duplicate notifications for the same task+type
notificationSchema.index({ userId: 1, taskId: 1, type: 1 }, { unique: true });

module.exports = mongoose.model("Notification", notificationSchema);
