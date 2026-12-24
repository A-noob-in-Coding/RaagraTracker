/**
 * In-memory OTP store.
 * Key  : email (lower-cased)
 * Value: { code: string, expiresAt: number (ms timestamp) }
 *
 * TTL  : 5 minutes
 * Digits: 4
 */

const crypto = require("crypto");

const STORE = new Map();
const VERIFIED = new Map(); // email -> expiry, proof for /auth/register
const MAX_ATTEMPTS = 5;
const RESEND_MS = 55 * 1000;
const TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Generate a 4-digit OTP string, store it, and return it.
 * Calling this again for the same email overwrites the previous OTP.
 */
function generateOtp(email) {
  const previous = STORE.get(email.toLowerCase());
  if (previous && Date.now() - previous.sentAt < RESEND_MS) return null;
  const code = String(crypto.randomInt(1000, 10000)); // "1000"–"9999"
  const expiresAt = Date.now() + TTL_MS;
  STORE.set(email.toLowerCase(), { code, expiresAt, attempts: 0, sentAt: Date.now() });
  return code;
}

/**
 * Verify the OTP for a given email.
 * Returns { valid: true } on success, { valid: false, reason } on failure.
 * On success the entry is deleted so the OTP can't be reused.
 */
function verifyOtp(email, code) {
  const key = email.toLowerCase();
  const entry = STORE.get(key);

  if (!entry) {
    return { valid: false, reason: "No OTP was requested for this email." };
  }

  if (Date.now() > entry.expiresAt) {
    STORE.delete(key);
    return { valid: false, reason: "OTP has expired. Please request a new one." };
  }

  // the entry stays after the cap so the resend cooldown still applies
  if (entry.attempts >= MAX_ATTEMPTS) {
    return { valid: false, reason: "Too many attempts. Please request a new code." };
  }

  if (entry.code !== String(code).trim()) {
    entry.attempts++;
    return { valid: false, reason: "Incorrect OTP. Please try again." };
  }

  // Valid — delete so it cannot be replayed
  STORE.delete(key);
  VERIFIED.set(key, Date.now() + 10 * 60 * 1000);
  return { valid: true };
}

// a code that never reached the user must not start the resend cooldown
const discardOtp = (email) => STORE.delete(email.toLowerCase());

setInterval(() => {
  const now = Date.now();
  for (const [email, entry] of STORE) if (now > entry.expiresAt) STORE.delete(email);
  for (const [email, expiry] of VERIFIED) if (now > expiry) VERIFIED.delete(email);
}, TTL_MS).unref();

const isVerified = (email) => VERIFIED.get(email.toLowerCase()) > Date.now();
const clearVerified = (email) => VERIFIED.delete(email.toLowerCase());

module.exports = { generateOtp, verifyOtp, discardOtp, isVerified, clearVerified };
