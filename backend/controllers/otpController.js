const { generateOtp, verifyOtp, discardOtp } = require("../utils/otpStore");
const { sendMail } = require("../utils/mailer");
const { otpEmailTemplate } = require("../utils/otpTemplate");

/**
 * POST /api/otp/send
 * Body: { email, name? }
 *
 * Generates a 4-digit OTP, stores it with a 5-minute TTL, and emails it.
 */
async function sendOtp(req, res) {
  const { email, name } = req.body;

  if (typeof email !== "string" || !/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(email)) {
    return res.status(400).json({ success: false, message: "email is required." });
  }

  const code = generateOtp(email);
  if (!code) {
    return res.status(429).json({ success: false, message: "Please wait a minute before requesting another code." });
  }
  const safeName = String(name || "there").slice(0, 40).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const html = otpEmailTemplate(code, safeName);

  try {
    await sendMail({
      to: email,
      subject: `${code} is your Raagra Tracker verification code`,
      html,
    });
  } catch (err) {
    discardOtp(email);
    console.error("[OTP] Mail send error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to send OTP email. Check server mail configuration.",
    });
  }

  return res.json({
    success: true,
    message: "OTP sent successfully. Check your inbox.",
  });
}

/**
 * POST /api/otp/verify
 * Body: { email, code }
 *
 * Validates the OTP. On success the OTP is consumed (single-use).
 */
async function verifyOtpHandler(req, res) {
  const { email, code } = req.body;

  if (typeof email !== "string" || !email || !code) {
    return res.status(400).json({ success: false, message: "email and code are required." });
  }

  const result = verifyOtp(email, code);

  if (!result.valid) {
    return res.status(400).json({ success: false, message: result.reason });
  }

  return res.json({ success: true, message: "OTP verified successfully." });
}

module.exports = { sendOtp, verifyOtpHandler };
