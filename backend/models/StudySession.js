const mongoose = require("mongoose");

const SESSION_STATES = ["ACTIVE", "COMPLETED", "CANCELLED"];

const studySessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    // Duration in minutes (set by user when creating)
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
    },
    // Optional note / what will be studied
    notes: {
      type: String,
      default: null,
    },
    // When the session timer was started
    startedAt: {
      type: Date,
      default: null,
    },
    // When the session was completed or cancelled
    endedAt: {
      type: Date,
      default: null,
    },
    state: {
      type: String,
      enum: SESSION_STATES,
      default: "ACTIVE",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("StudySession", studySessionSchema);
