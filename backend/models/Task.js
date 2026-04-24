const mongoose = require("mongoose");

const WORK_TYPES = ["ASSIGNMENT", "SHORT_ANSWER_QUESTION", "MULTIPLE_CHOICE_QUESTION"];
const TASK_STATES = ["PUBLISHED", "DRAFT", "DELETED", "PENDING", "DONE"];

const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    gcrCourseId: {
      type: String, // GCR course ID — used for sync lookups
      default: null,
    },
    gcrId: {
      type: String, // GCR courseWork ID — null if manually added
      default: null,
    },

    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: null,
    },
    workType: {
      type: String,
      enum: WORK_TYPES,
      default: null,
    },
    state: {
      type: String,
      enum: TASK_STATES,
      default: "PENDING",
    },

    // --- Deadline (GCR dueDate + dueTime collapsed into one field) ---
    deadline: {
      type: Date,
      required: true,
    },

    // --- App-specific ---

    alternateLink: {
      type: String, // Direct GCR URL to the assignment
      default: null,
    },

    // --- GCR Timestamps ---
    gcrCreatedAt: {
      type: Date,
      default: null,
    },
    gcrUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // auto-manages createdAt & updatedAt
  }
);

module.exports = mongoose.model("Task", taskSchema);
