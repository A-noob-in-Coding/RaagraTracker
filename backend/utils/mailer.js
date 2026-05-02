const nodemailer = require("nodemailer");

/**
 * Nodemailer transporter.
 * Uses SMTP credentials from environment variables.
 * For Gmail, enable "App Passwords" (2FA required) and set:
 *   MAIL_USER=you@gmail.com
 *   MAIL_PASS=your-16-char-app-password
 */
const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST || "smtp.gmail.com",
  port: Number(process.env.MAIL_PORT) || 587,
  secure: false, // STARTTLS
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

/**
 * Send an email.
 * @param {object} options - { to, subject, html }
 */
async function sendMail({ to, subject, html }) {
  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
    throw new Error("Mail credentials not configured (MAIL_USER / MAIL_PASS missing in .env).");
  }

  const info = await transporter.sendMail({
    from: `"Raagra Tracker" <${process.env.MAIL_USER}>`,
    to,
    subject,
    html,
  });

  return info;
}

module.exports = { sendMail };
