// Google Classroom connect/sync and AI task extraction.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { startApp } = require("./helpers/server");

let app;
before(async () => { app = await startApp(); });
after(() => app.stop());

const due = (title, id, dueDate, dueTime) => ({ id, title, state: "PUBLISHED", workType: "ASSIGNMENT", dueDate, dueTime });
const DATE = { year: 2031, month: 5, day: 20 };
const course = (id, name) => ({ id, name, courseState: "ACTIVE" });

async function connected() {
  const u = await app.user();
  await u.ok("POST", "/gcr/connect", { access_token: "secret-gcr-token" });
  const sync = () => u.ok("POST", "/gcr/sync");
  const tasks = async () => (await u.ok("GET", "/tasks")).tasks;
  return { u, sync, tasks };
}

describe("connection", () => {
  it("can be connected and disconnected, without ever returning the token", async () => {
    const u = await app.user();
    const status = async () => (await u.ok("GET", "/gcr/status")).connected;
    assert.equal(await status(), false);
    await u.ok("POST", "/gcr/connect", { access_token: "secret-gcr-token" });
    assert.equal(await status(), true);
    for (const url of ["/auth/me", "/gcr/status"]) assert.doesNotMatch((await u.call("GET", url)).text, /secret-gcr-token/);
    await u.ok("DELETE", "/gcr/connect");
    assert.equal(await status(), false);
    for (const url of ["/gcr/sync", "/gcr/extract-tasks"]) assert.equal((await u.call("POST", url)).status, 400, url);
    assert.equal((await u.call("POST", "/gcr/connect", {})).status, 400);
  });
});

describe("sync", () => {
  it("imports every course and assignment across pages, with correct deadlines", async () => {
    const { u, sync, tasks } = await connected();
    await app.classroom({
      courses: [course("c1", "One"), course("c2", "Two"), course("c3", "Three")],
      courseWork: {
        c1: [
          due("no time", "w1", DATE),
          due("on the hour", "w2", DATE, { hours: 19 }),
          due("after midnight", "w3", DATE, { minutes: 30 }),
          due("full", "w4", DATE, { hours: 8, minutes: 15 }),
          { id: "w5", title: "no due date", state: "PUBLISHED" },
        ],
      },
    });
    await sync();
    assert.equal((await u.ok("GET", "/courses")).courses.length, 3);
    assert.deepEqual(Object.fromEntries((await tasks()).map((t) => [t.title, t.deadline])), {
      "no time": "2031-05-20T23:59:00.000Z",
      "on the hour": "2031-05-20T19:00:00.000Z",
      "after midnight": "2031-05-20T00:30:00.000Z",
      full: "2031-05-20T08:15:00.000Z",
    });
  });

  it("can be repeated: updates changes, duplicates nothing, keeps the user's choices", async () => {
    const { u, sync, tasks } = await connected();
    const data = { courses: [course("k1", "Keep"), course("k2", "Hide")], courseWork: { k1: [due("Essay", "e1", DATE)] } };
    await app.classroom(data);
    await sync();
    const [essay] = await tasks();
    await u.ok("PATCH", `/tasks/${essay._id}/state`, { state: "DONE" });
    const hide = (await u.ok("GET", "/courses")).courses.find((c) => c.name === "Hide");
    await u.ok("PUT", `/courses/${hide._id}`, { isVisible: false });
    const manual = await u.course("Manual");

    await app.classroom({ ...data, courseWork: { k1: [due("Essay v2", "e1", DATE)] } });
    await sync();
    await sync();
    const after = await tasks();
    assert.equal(after.length, 1);
    assert.equal(after[0].title, "Essay v2");
    assert.equal(after[0].state, "DONE");
    const all = (await u.ok("GET", "/courses?includeHidden=true")).courses;
    assert.deepEqual(all.map((c) => c.name).sort(), ["Hide", "Keep", "Manual"]);
    assert.equal(all.find((c) => c.name === "Hide").isVisible, false);
    assert.ok(all.some((c) => c._id === manual._id));
  });

  it("keeps each user's import separate", async () => {
    const a = await connected();
    const b = await connected();
    await app.classroom({ courses: [course("s1", "Shared")], courseWork: { s1: [due("x", "x1", DATE)] } });
    await a.sync();
    await b.sync();
    const [mine] = await a.tasks();
    await a.u.ok("PATCH", `/tasks/${mine._id}/state`, { state: "DONE" });
    assert.equal((await b.tasks())[0].state, "PENDING");
  });

  it("asks to reconnect only when the Google session has expired", async () => {
    const { u } = await connected();
    await app.classroom({ errors: { courses: { status: 401, message: "Invalid Credentials" } } });
    const expired = await u.call("POST", "/gcr/sync");
    assert.equal(expired.status, 401);
    assert.equal(expired.body.code, "GCR_TOKEN_EXPIRED");

    await app.classroom({ errors: { courses: { status: 500, message: "Backend Error" } } });
    const outage = await u.call("POST", "/gcr/sync");
    assert.ok(outage.status >= 500);
    assert.notEqual(outage.body.code, "GCR_TOKEN_EXPIRED");
  });
});

describe("keeping in step with Classroom", () => {
  it("reads a missing due time as the end of the day where the user is", async () => {
    const { u, tasks } = await connected();
    await app.classroom({ courses: [course("z1", "Z")], courseWork: { z1: [due("x", "zw", DATE)] } });
    await u.ok("POST", "/gcr/sync", { timeZone: "Asia/Karachi" });
    assert.equal((await tasks())[0].deadline, "2031-05-20T18:59:00.000Z");
  });

  it("hides removed assignments and archived courses, and restores them if they return", async () => {
    const { u, sync, tasks } = await connected();
    const full = { courses: [course("r1", "Stays"), course("r2", "Ends")], courseWork: { r1: [due("a", "ra", DATE), due("b", "rb", DATE)], r2: [due("c", "rc", DATE)] } };
    const titles = async () => (await tasks()).map((t) => t.title).sort();
    await app.classroom(full);
    await sync();
    await app.classroom({ courses: [course("r1", "Stays")], courseWork: { r1: [due("a", "ra", DATE)] } });
    await sync();
    assert.deepEqual(await titles(), ["a"]);
    await app.classroom({ ...full, errors: { courseWork: { status: 500, message: "down" } } });
    await sync();
    assert.deepEqual(await titles(), ["a", "c"], "the returned course shows again; a failed fetch changes no task");
    await app.classroom(full);
    await sync();
    assert.deepEqual(await titles(), ["a", "b", "c"]);
  });

  it("shows as disconnected once the Google token has expired, and stores it unreadable", async () => {
    const { u } = await connected();
    const db = await mongoose.createConnection(app.mongoUri).asPromise();
    assert.doesNotMatch(JSON.stringify(await db.collection("users").find().toArray()), /secret-gcr-token/);
    await db.collection("users").updateMany({}, { $set: { gcrTokenExpiresAt: new Date(Date.now() - 1000) } });
    await db.close();
    assert.equal((await u.ok("GET", "/gcr/status")).connected, false);
  });

  it("does not suggest a task the user already added", async () => {
    const { u, sync } = await connected();
    await app.classroom({ courses: [course("d1", "D")], announcements: { d1: [{ id: "a", text: "read" }] } });
    await sync();
    const [{ _id }] = (await u.ok("GET", "/courses")).courses;
    await app.set({ gemini: JSON.stringify([{ title: "Read ", courseId: _id }, { title: "Write", courseId: _id }]) });
    await u.task(_id, { title: "read" });
    assert.deepEqual((await u.ok("POST", "/gcr/extract-tasks")).suggestions.map((s) => s.title), ["Write"]);
  });
});

describe("task extraction from announcements", () => {
  const suggestion = { title: "Read ch. 4", description: null, deadline: null, courseName: "News", sourceText: "read chapter 4" };
  const withNews = async () => {
    const ctx = await connected();
    await app.classroom({
      courses: [course("n1", "News"), course("n2", "Hidden")],
      announcements: {
        n1: [{ id: "a1", text: "Please read chapter 4" }],
        n2: [{ id: "a2", text: "HIDDEN-COURSE-TEXT" }],
      },
    });
    await ctx.sync();
    const hidden = (await ctx.u.ok("GET", "/courses")).courses.find((c) => c.name === "Hidden");
    await ctx.u.ok("PUT", `/courses/${hidden._id}`, { isVisible: false });
    await app.set({ prompts: [], gemini: "```json\n" + JSON.stringify([suggestion]) + "\n```" });
    return ctx;
  };

  it("suggests tasks from tracked courses only, and saves nothing by itself", async () => {
    const { u, tasks } = await withNews();
    const res = await u.ok("POST", "/gcr/extract-tasks");
    assert.equal(res.suggestions[0].title, "Read ch. 4");
    const { prompts } = await app.world();
    assert.match(prompts[0], /chapter 4/);
    assert.doesNotMatch(prompts[0], /HIDDEN-COURSE-TEXT|secret-gcr-token/);
    assert.equal((await tasks()).length, 0);
  });

  it("never stores or logs announcement text", async () => {
    const { u } = await withNews();
    await app.set({ logs: "" });
    await u.ok("POST", "/gcr/extract-tasks");
    const db = await mongoose.createConnection(app.mongoUri).asPromise();
    for (const { name } of await db.db.listCollections().toArray()) {
      const docs = JSON.stringify(await db.collection(name).find().toArray());
      assert.doesNotMatch(docs, /read chapter 4|HIDDEN-COURSE-TEXT/i, name);
    }
    await db.close();
    assert.doesNotMatch((await app.world()).logs, /read chapter 4|HIDDEN-COURSE-TEXT/i);
  });

  it("reports missing permission, expired session and AI failure distinctly", async () => {
    const { u } = await withNews();
    const fail = (status, message) => app.classroom({ errors: { announcements: { status, message } } });

    await fail(403, "Request had insufficient authentication scopes.");
    let res = await u.call("POST", "/gcr/extract-tasks");
    assert.equal(res.body.code, "GCR_INSUFFICIENT_SCOPES");

    await fail(401, "Invalid Credentials");
    res = await u.call("POST", "/gcr/extract-tasks");
    assert.equal(res.body.code, "GCR_TOKEN_EXPIRED", res.text);

    await app.classroom({ announcements: { n1: [{ id: "a1", text: "read" }] } });
    await app.set({ gemini: "sorry, I cannot" });
    res = await u.call("POST", "/gcr/extract-tasks");
    assert.ok(res.status >= 500);
    assert.equal(res.body.success, false);
  });
});
