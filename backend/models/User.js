const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    googleId: {
      type: String,
      default: null,
      sparse: true, // allows null for email/password users
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
    },
    password: {
      type: String,
      default: null, // null for Google OAuth users
    },
    avatar: {
      type: String,
      default: null,
    },
    // Stored Google Classroom access token (set via POST /api/gcr/connect)
    gcrAccessToken: {
      type: String,
      default: null,
      select: false, // never returned in queries unless explicitly projected
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);
