const mongoose = require("mongoose");

const COURSE_STATES = ["ACTIVE", "ARCHIVED", "PROVISIONED", "DECLINED", "SUSPENDED"];

const courseSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    gcrId: {
      type: String,
      default: null, // null for manually created courses
    },

    // --- Core display fields ---
    name: {
      type: String,
      required: true,
    },
    section: {
      type: String,
      default: null,
    },
    description: {
      type: String,
      default: null,
    },

    // --- State & links ---
    courseState: {
      type: String,
      enum: [...COURSE_STATES, null],
      default: "ACTIVE",
    },
    alternateLink: {
      type: String,
      default: null,
    },

    isVisible: {
      type: Boolean,
      default: true,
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
    timestamps: true,
  }
);

// Unique per user+gcrId pair; manual courses (gcrId null) are not indexed
courseSchema.index({ userId: 1, gcrId: 1 }, { unique: true, partialFilterExpression: { gcrId: { $type: "string" } } });
courseSchema.index({ userId: 1, courseState: 1 });

module.exports = mongoose.model("Course", courseSchema);
