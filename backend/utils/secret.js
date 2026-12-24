// Encrypts values stored in the database. Changing JWT_SECRET means users reconnect Google Classroom.
const crypto = require("crypto");

const key = () => crypto.createHash("sha256").update(`db:${process.env.JWT_SECRET}`).digest();

function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Returns null for anything this key did not encrypt. */
function decrypt(value) {
  if (!value) return null;
  try {
    const raw = Buffer.from(value, "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

module.exports = { encrypt, decrypt };
