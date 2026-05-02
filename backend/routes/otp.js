const express = require("express");
const router = express.Router();
const { sendOtp, verifyOtpHandler } = require("../controllers/otpController");

// POST /api/otp/send    – request an OTP
router.post("/send", sendOtp);

// POST /api/otp/verify  – verify the OTP
router.post("/verify", verifyOtpHandler);

module.exports = router;
