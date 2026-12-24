const express = require("express");
const router = express.Router();
const rateLimit = require("../middlwares/rateLimit");
const { sendOtp, verifyOtpHandler } = require("../controllers/otpController");

// POST /api/otp/send    – request an OTP
router.post("/send", rateLimit(10, 15 * 60_000), sendOtp);

// POST /api/otp/verify  – verify the OTP
router.post("/verify", rateLimit(30, 15 * 60_000), verifyOtpHandler);

module.exports = router;
