import mongoose from "mongoose"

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

    // --- Core display fields (GCR-aligned) ---
    name: {
      type: String,
      required: true,
    },
    section: {
      type: String,
      default: null,
    },
    subject: {
      type: String,
      default: null,
    },


    alternateLink: {
      type: String, // Direct GCR URL (read-only from GCR)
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

module.exports = mongoose.model("Course", courseSchema);
