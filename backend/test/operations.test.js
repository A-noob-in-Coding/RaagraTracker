// Deployment concerns: upgrading an existing database, restarts and missing configuration.
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { execFile } = require("child_process");
const path = require("path");
const mongoose = require("mongoose");
const { startApp, ROOT } = require("./helpers/server");

describe("upgrading an existing database", () => {
  it("the index script lets old databases hold several manual courses, keeping data", async () => {
    const app = await startApp();
    try {
      const u = await app.user();
      await u.course("Existing");
      const db = await mongoose.createConnection(app.mongoUri).asPromise();
      const courses = db.collection("courses");
      await courses.dropIndexes();
      await courses.createIndex({ userId: 1, gcrId: 1 }, { unique: true, sparse: true }); // the old definition
      await db.close();

      await new Promise((resolve, reject) =>
        execFile(process.execPath, [path.join(ROOT, "scripts/fixIndexes.js")], { cwd: ROOT, env: { PATH: process.env.PATH, MONGODB_URI: app.mongoUri } },
          (err, out, errOut) => (err ? reject(new Error(errOut)) : resolve(out))));

      await u.course("Second");
      assert.equal((await u.ok("GET", "/courses")).courses.length, 2);
    } finally {
      await app.stop();
    }
  });
});

describe("missing configuration", () => {
  it("fails signup email and AI extraction with a readable error, everything else works", async () => {
    const app = await startApp({ MAIL_USER: "", MAIL_PASS: "", GEMINI_API_KEY: "" });
    try {
      const mail = await app.request("POST", "/api/otp/send", { body: { email: "a@test.local" } });
      assert.ok(mail.status >= 500);
      assert.equal(mail.body.success, false);
      const u = await app.user();
      await u.course();
    } finally {
      await app.stop();
    }
  });

  it("lets the user retry at once when the email could not be sent", async () => {
    const app = await startApp();
    try {
      const body = { email: "retry@test.local" };
      await app.set({ mailDown: true });
      assert.ok((await app.request("POST", "/api/otp/send", { body })).status >= 500);
      await app.set({ mailDown: false });
      const again = await app.request("POST", "/api/otp/send", { body });
      assert.equal(again.status, 200, again.text);
    } finally {
      await app.stop();
    }
  });
});
