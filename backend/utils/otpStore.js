/**
 * In-memory OTP store.
 * Key  : email (lower-cased)
 * Value: { code: string, expiresAt: number (ms timestamp) }
 *
 * TTL  : 5 minutes
 * Digits: 4
 */

const STORE = new Map();
const TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Generate a 4-digit OTP string, store it, and return it.
 * Calling this again for the same email overwrites the previous OTP.
 */
function generateOtp(email) {
  const code = String(Math.floor(1000 + Math.random() * 9000)); // "1000"–"9999"
  const expiresAt = Date.now() + TTL_MS;
  STORE.set(email.toLowerCase(), { code, expiresAt });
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

  if (entry.code !== String(code).trim()) {
    return { valid: false, reason: "Incorrect OTP. Please try again." };
  }

  // Valid — delete so it cannot be replayed
  STORE.delete(key);
  return { valid: true };
}

module.exports = { generateOtp, verifyOtp };
