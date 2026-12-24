const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startApp, DAY, CLIENT_ID } = require("./helpers/server");

let app;
before(async () => { app = await startApp(); });
after(() => app.stop());

const idToken = (claims) => JSON.stringify({ aud: CLIENT_ID, email_verified: true, ...claims });
const register = (email, password = "correct-horse", name = "Sam") =>
  app.request("POST", "/api/auth/register", { body: { name, email, password } });
const login = (email, password = "correct-horse") =>
  app.request("POST", "/api/auth/login", { body: { email, password } });
const verify = (email, code) => app.request("POST", "/api/otp/verify", { body: { email, code } });
// The app limits codes per IP; tests that are not about that limit move to a later window.
let windows = 0;
const laterWindow = () => app.set({ clockOffset: ++windows * 16 * 60_000 });
const wrong = (code) => (code === "1111" ? "2222" : "1111");

describe("email signup and login", () => {
  it("lets a user sign up with the emailed code, then log in and see their profile", async () => {
    const email = "new@test.local";
    const code = await app.emailCode(email);
    assert.match(code, /^\d{4}$/);
    assert.equal((await verify(email, code)).status, 200);
    const created = await register(email);
    assert.equal(created.status, 201, created.text);
    assert.ok(created.body.token);

    const session = await login(email);
    assert.equal(session.status, 200);
    const me = await app.ok("GET", "/api/auth/me", { token: session.body.token });
    assert.equal(me.user.email, email);
    assert.equal(me.user.name, "Sam");

    for (const res of [created, session, { text: JSON.stringify(me) }]) {
      assert.doesNotMatch(res.text, /password|correct-horse|\$2[aby]\$/, "password or hash leaked");
    }
    assert.equal((await register(email)).status >= 400, true, "same email registered twice");
  });

  it("refuses to create an account for an email that was never verified", async () => {
    assert.ok((await register("unverified@test.local")).status >= 400);
    assert.equal((await login("unverified@test.local")).status, 401);
  });

  it("rejects a wrong code, and a code cannot be used twice", async () => {
    const email = "codes@test.local";
    const code = await app.emailCode(email);
    assert.equal((await verify(email, wrong(code))).status, 400);
    assert.equal((await verify(email, code)).status, 200);
    assert.equal((await verify(email, code)).status, 400);
  });

  it("expires a code after five minutes", async () => {
    const email = "slow@test.local";
    const code = await app.emailCode(email);
    await app.set({ clockOffset: 5 * 60_000 + 1000 });
    assert.equal((await verify(email, code)).status, 400);
    await app.set({ clockOffset: 0 });
  });

  it("stops brute forcing: after many wrong guesses even the right code fails", async () => {
    const email = "brute@test.local";
    const code = await app.emailCode(email);
    for (let i = 0; i < 10; i++) await verify(email, wrong(code));
    assert.notEqual((await verify(email, code)).status, 200);
  });

  it("does not let one address be flooded with codes", async () => {
    const email = "flood@test.local";
    for (let i = 0; i < 3; i++) await app.request("POST", "/api/otp/send", { body: { email } });
    assert.equal((await app.mailTo(email)).length, 1);
  });

  it("does not let a name inject markup into the email", async () => {
    const email = "inject@test.local";
    await app.ok("POST", "/api/otp/send", { body: { email, name: '<a href="http://evil">click</a>' } });
    assert.doesNotMatch((await app.mailTo(email))[0].html, /<a href="http:\/\/evil/);
  });

  it("rejects bad input without a server error", async () => {
    const bad = [
      ["/api/auth/register", {}],
      ["/api/auth/register", { name: "x", email: "x@test.local" }],
      ["/api/auth/login", {}],
      ["/api/auth/login", { email: { $ne: null }, password: { $ne: null } }],
      ["/api/otp/send", {}],
      ["/api/otp/send", { email: "a@b.c, other@b.c" }],
      ["/api/otp/verify", { email: "x@test.local" }],
      ["/api/auth/google", {}],
      ["/api/auth/google-token", {}],
    ];
    for (const [url, body] of bad) {
      const { status } = await app.request("POST", url, { body });
      assert.ok(status >= 400 && status < 500, `${url} ${JSON.stringify(body)} -> ${status}`);
    }
  });

  it("answers a wrong password and an unknown email identically", async () => {
    await laterWindow();
    const email = "known@test.local";
    await verify(email, await app.emailCode(email));
    assert.equal((await register(email)).status, 201);
    const a = await login(email, "wrong-password");
    const b = await login("nobody@test.local", "wrong-password");
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.body.message, b.body.message);
  });

  it("treats capital letters in an email as the same account", async () => {
    await laterWindow();
    const email = "Mixed.Case@test.local";
    await verify(email, await app.emailCode(email));
    const created = await register(email);
    assert.equal(created.status, 201, created.text);
    assert.equal((await login("mixed.case@TEST.local")).body.user.id, created.body.user.id);
    const viaGoogle = await app.ok("POST", "/api/auth/google", { body: { credential: idToken({ sub: "mc", email: "mixed.case@test.local" }) } });
    assert.equal(viaGoogle.user.id, created.body.user.id);
  });
});

describe("Google sign-in", () => {
  const google = (credential) => app.request("POST", "/api/auth/google", { body: { credential } });
  const byToken = (body) => app.request("POST", "/api/auth/google-token", { body });

  it("creates the account once and returns the same one next time", async () => {
    const credential = idToken({ sub: "g1", email: "g1@test.local", name: "Gee" });
    const first = await google(credential);
    const second = await google(credential);
    assert.equal(first.status, 200);
    assert.equal(second.body.user.id, first.body.user.id);
  });

  it("links to an existing email account with the same address", async () => {
    const email = "link@test.local";
    await laterWindow();
    await verify(email, await app.emailCode(email));
    const created = await register(email);
    const res = await google(idToken({ sub: "g-link", email }));
    assert.equal(res.body.user.id, created.body.user.id);
    assert.equal((await login(email)).status, 200, "password login stopped working after linking");
  });

  it("rejects tokens for another app, unverified emails and garbage", async () => {
    for (const credential of [
      idToken({ aud: "another-app", sub: "x", email: "x1@test.local" }),
      idToken({ sub: "y", email: "y1@test.local", email_verified: false }),
      "not-a-token",
    ]) {
      const res = await google(credential);
      assert.ok(res.status >= 400 && res.status < 500, `${credential} -> ${res.status}`);
      assert.equal(res.body.token, undefined);
    }
  });

  it("signs in with an access token issued to this app", async () => {
    await app.set({ tokens: { good: { aud: CLIENT_ID, sub: "a1", email: "a1@test.local", email_verified: "true" } } });
    const res = await byToken({ access_token: "good", email: "a1@test.local", googleId: "a1" });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, "a1@test.local");
  });

  it("cannot be tricked into someone else's account", async () => {
    const victim = await app.user("victim@test.local");
    await app.set({
      tokens: {
        foreign: { aud: "evil-app", sub: `sub-${victim.email}`, email: victim.email, email_verified: "true" },
        mine: { aud: CLIENT_ID, sub: "attacker", email: "attacker@test.local", email_verified: "true" },
      },
    });
    const attempts = [
      { access_token: "foreign", email: victim.email },
      { access_token: "unknown", email: victim.email },
      { access_token: "mine", email: victim.email, googleId: `sub-${victim.email}` },
    ];
    for (const body of attempts) {
      const res = await byToken(body);
      assert.notEqual(res.body.user?.id, victim.profile.id, `took over with ${body.access_token}`);
    }
  });

  it("refuses to sign anyone in when Google cannot be reached", async () => {
    await app.set({ googleDown: true });
    const res = await byToken({ access_token: "good", email: "a1@test.local" });
    await app.set({ googleDown: false });
    assert.ok(res.status >= 400);
    assert.equal(res.body.token, undefined);
  });
});

describe("sessions and profile", () => {
  it("protects every private endpoint", async () => {
    const u = await app.user();
    const [h, p] = u.token.split(".");
    const tokens = [undefined, "junk", `${h}.${p}.forged`];
    const routes = [
      ["GET", "/auth/me"], ["PUT", "/auth/me"], ["DELETE", "/auth/me"], ["GET", "/courses"], ["POST", "/courses"],
      ["GET", "/tasks"], ["POST", "/tasks"], ["GET", "/notifications"], ["DELETE", "/notifications"],
      ["GET", "/study-sessions"], ["POST", "/study-sessions"], ["GET", "/gcr/status"], ["POST", "/gcr/connect"],
      ["POST", "/gcr/sync"], ["POST", "/gcr/extract-tasks"], ["GET", "/gcr/courses"],
    ];
    for (const [method, url] of routes) {
      for (const token of tokens) {
        const { status } = await app.request(method, "/api" + url, { token });
        assert.equal(status, 401, `${method} ${url} with ${token ?? "no token"}`);
      }
    }
  });

  it("ends a session when its lifetime is over", async () => {
    const u = await app.user();
    await app.set({ clockOffset: DAY });
    assert.equal((await u.call("GET", "/auth/me")).status, 401);
    await app.set({ clockOffset: 0 });
  });

  it("updates name and avatar, including an uploaded photo", async () => {
    const u = await app.user();
    const avatar = "data:image/png;base64," + Buffer.alloc(900_000, 1).toString("base64");
    await u.ok("PUT", "/auth/me", { name: "Renamed", avatar });
    const { user } = await u.ok("GET", "/auth/me");
    assert.equal(user.name, "Renamed");
    assert.equal(user.avatar, avatar);
  });

  it("does not allow changing the email or injecting a script URL as avatar", async () => {
    const u = await app.user();
    await u.call("PUT", "/auth/me", { email: "stolen@test.local" });
    await u.call("PUT", "/auth/me", { avatar: "javascript:alert(1)" });
    const { user } = await u.ok("GET", "/auth/me");
    assert.equal(user.email, u.email);
    assert.doesNotMatch(String(user.avatar), /^javascript:/);
  });

  it("deletes the account with all of its data, and nobody else's", async () => {
    const gone = await app.user("gone@test.local");
    const kept = await app.user("kept@test.local");
    for (const u of [gone, kept]) {
      const course = await u.course();
      await u.task(course._id);
      await u.ok("GET", "/notifications");
      await u.ok("POST", "/study-sessions", { title: "read", durationMinutes: 10 });
    }
    await gone.ok("DELETE", "/auth/me");

    const again = await app.user("gone@test.local");
    assert.equal((await again.ok("GET", "/courses")).courses.length, 0);
    assert.equal((await again.ok("GET", "/tasks")).tasks.length, 0);
    assert.equal((await again.ok("GET", "/notifications")).notifications.length, 0);
    assert.equal((await again.ok("GET", "/study-sessions")).sessions.length, 0);
    assert.equal((await kept.ok("GET", "/tasks")).tasks.length, 1);
  });
});
