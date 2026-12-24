// Black-box harness: a real mongod and the real app, spoken to over HTTP only.
const { spawn } = require("child_process");
const fs = require("fs");
const net = require("net");
const os = require("os");
const path = require("path");
const assert = require("node:assert/strict");

const ROOT = path.join(__dirname, "..", "..");
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const CLIENT_ID = "test-client-id";

const freePort = () =>
  new Promise((resolve) => {
    const srv = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });

async function until(check, what, ms = 20_000) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    try { if (await check()) return; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Timed out waiting for ${what}`);
}

async function startMongo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "raagra-mongo-"));
  const port = await freePort();
  const proc = spawn(process.env.MONGOD_BIN || "mongod", ["--dbpath", dir, "--port", String(port), "--bind_ip", "127.0.0.1"], { stdio: "ignore" });
  let failed;
  proc.on("error", (err) => (failed = err));
  await until(() => {
    if (failed) throw failed;
    return new Promise((resolve) => {
      const s = net.connect(port, "127.0.0.1", () => { s.end(); resolve(true); });
      s.on("error", () => resolve(false));
    });
  }, "mongod (install MongoDB or set MONGOD_BIN)");
  return {
    uri: `mongodb://127.0.0.1:${port}/raagra_test`,
    stop: async () => {
      await new Promise((r) => { proc.once("exit", r); proc.kill(); });
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Starts app + database. `env` overrides; set a key to "" to leave it unconfigured. */
async function startApp(env = {}) {
  const mongo = await startMongo();
  const port = await freePort();
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "raagra-cwd-")); // so the developer's .env is never read
  const child = spawn(process.execPath, ["--require", path.join(__dirname, "fakes.js"), path.join(ROOT, "app.js")], {
    cwd,
    stdio: ["ignore", "ignore", "pipe", "ipc"],
    env: {
      PATH: process.env.PATH, TZ: "UTC", PORT: String(port),
      MONGO_URI: mongo.uri, JWT_SECRET: "test-secret-0123456789", JWT_EXPIRES_IN: "1h",
      GOOGLE_CLIENT_ID: CLIENT_ID, MAIL_USER: "app@test.local", MAIL_PASS: "pw", GEMINI_API_KEY: "k",
      ...env,
    },
  });
  let stderr = "";
  child.stderr.on("data", (d) => (stderr += d));
  const base = `http://127.0.0.1:${port}`;
  await until(async () => (await fetch(base)).ok, "the app").catch((e) => { throw new Error(`${e.message}\n${stderr}`); });

  let seq = 0;
  const ipc = (message) =>
    new Promise((resolve) => {
      const id = ++seq;
      const on = (reply) => { if (reply.id === id) { child.off("message", on); resolve(reply.world); } };
      child.on("message", on);
      child.send({ id, ...message });
    });

  async function request(method, url, { body, token, raw, headers } = {}) {
    const res = await fetch(base + url, {
      method,
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }), ...headers },
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
      ...(typeof window === "undefined" && { signal: AbortSignal.timeout(10_000) }), // jsdom's AbortSignal breaks Node fetch
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = {}; }
    return { status: res.status, body: data, text, headers: res.headers };
  }

  /** Request that must succeed; returns the body. */
  async function ok(method, url, opts) {
    const res = await request(method, url, opts);
    assert.ok(res.status >= 200 && res.status < 300, `${method} ${url} -> ${res.status} ${res.text}`);
    return res.body;
  }

  let users = 0;
  /** A signed-in user with their own API helpers. Uses Google sign-in, which has no rate limit. */
  async function user(email = `user${++users}@test.local`) {
    const credential = JSON.stringify({ aud: CLIENT_ID, sub: `sub-${email}`, email, email_verified: true, name: "Test User" });
    const { token, user: profile } = await ok("POST", "/api/auth/google", { body: { credential } });
    const call = (method, url, body) => request(method, "/api" + url, { token, body });
    const must = (method, url, body) => ok(method, "/api" + url, { token, body });
    const course = async (name = "Algorithms") => (await must("POST", "/courses", { name })).course;
    const task = async (courseId, fields = {}) =>
      (await must("POST", "/tasks", { courseId, title: "Homework", deadline: new Date(Date.now() + DAY).toISOString(), ...fields })).task;
    return { token, profile, email, call, ok: must, course, task };
  }

  const mailTo = async (email) => (await ipc({})).mail.filter((m) => m.to === email);
  const codeIn = (message) => message.subject.match(/\d{4}/)[0];

  return {
    base, request, ok, user, mailTo, codeIn, mongoUri: mongo.uri,
    set: (set) => ipc({ set }),
    classroom: (classroom) => ipc({ classroom }),
    world: () => ipc({}),
    /** Requests a signup code and reads it from the delivered email. */
    async emailCode(email) {
      await ok("POST", "/api/otp/send", { body: { email, name: "Sam" } });
      return codeIn((await mailTo(email)).at(-1));
    },
    async stop() {
      await new Promise((r) => { child.once("exit", r); child.kill(); });
      await mongo.stop();
      fs.rmSync(cwd, { recursive: true, force: true });
    },
  };
}

module.exports = { startApp, startMongo, HOUR, DAY, CLIENT_ID, ROOT };
