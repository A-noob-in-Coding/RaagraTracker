// Courses, tasks, notifications and study sessions.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startApp, HOUR, DAY } = require("./helpers/server");

let app;
before(async () => { app = await startApp(); });
after(() => app.stop());

const soon = (ms = DAY) => new Date(Date.now() + ms).toISOString();
const titles = async (u) => (await u.ok("GET", "/tasks")).tasks.map((t) => t.title);
const names = async (u, query = "") => (await u.ok("GET", "/courses" + query)).courses.map((c) => c.name);
const clientError = (res, what) => assert.ok(res.status >= 400 && res.status < 500, `${what} -> ${res.status} ${res.text}`);

describe("courses", () => {
  it("can be created (more than one), read, edited and deleted", async () => {
    const u = await app.user();
    const a = (await u.ok("POST", "/courses", { name: "Math", section: "A", description: "d" })).course;
    await u.course("Physics");
    assert.deepEqual((await names(u)).sort(), ["Math", "Physics"]);
    await u.ok("PUT", `/courses/${a._id}`, { name: "Maths II", section: "", description: "" });
    const read = (await u.ok("GET", `/courses/${a._id}`)).course;
    assert.equal(read.name, "Maths II");
    assert.ok(!read.section && !read.description, "optional fields could not be cleared");
    await u.ok("DELETE", `/courses/${a._id}`);
    assert.deepEqual(await names(u), ["Physics"]);
    assert.equal((await u.call("GET", `/courses/${a._id}`)).status, 404);
  });

  it("needs a name and a known state", async () => {
    const u = await app.user();
    clientError(await u.call("POST", "/courses", {}), "no name");
    clientError(await u.call("POST", "/courses", { name: "" }), "empty name");
    clientError(await u.call("POST", "/courses", { name: "x", courseState: "BOGUS" }), "bad state");
  });

  it("deleting a course removes its tasks only", async () => {
    const u = await app.user();
    const a = await u.course("A");
    const b = await u.course("B");
    await u.task(a._id, { title: "in A" });
    await u.task(b._id, { title: "in B" });
    await u.ok("DELETE", `/courses/${a._id}`);
    assert.deepEqual(await titles(u), ["in B"]);
  });

  it("hiding or archiving a course hides its tasks until it is restored", async () => {
    const u = await app.user();
    const c = await u.course("C");
    await u.task(c._id, { title: "t" });
    for (const [off, on] of [[{ isVisible: false }, { isVisible: true }], [{ courseState: "ARCHIVED" }, { courseState: "ACTIVE" }]]) {
      await u.ok("PUT", `/courses/${c._id}`, off);
      assert.deepEqual(await titles(u), [], JSON.stringify(off));
      await u.ok("PUT", `/courses/${c._id}`, on);
      assert.deepEqual(await titles(u), ["t"], JSON.stringify(on));
    }
    await u.ok("PUT", `/courses/${c._id}`, { isVisible: false });
    assert.deepEqual(await names(u), []);
    assert.deepEqual(await names(u, "?includeHidden=true"), ["C"]);
  });
});

describe("tasks", () => {
  it("keeps the exact deadline instant, whatever the timezone offset used", async () => {
    const u = await app.user();
    const c = await u.course();
    const made = await u.task(c._id, { deadline: "2030-03-10T23:30:00+05:00" });
    assert.equal(made.deadline, "2030-03-10T18:30:00.000Z");
  });

  it("is listed with its course, soonest deadline first", async () => {
    const u = await app.user();
    const c = await u.course("Biology");
    await u.task(c._id, { title: "later", deadline: soon(3 * DAY) });
    const made = await u.task(c._id, { title: "sooner", deadline: soon(DAY) });
    assert.equal(made.courseId.name, "Biology");
    assert.equal(made.state, "PENDING");
    assert.deepEqual(await titles(u), ["sooner", "later"]);
  });

  it("can be edited, moved to another course, completed, reopened and deleted", async () => {
    const u = await app.user();
    const a = await u.course("A");
    const b = await u.course("B");
    const { _id } = await u.task(a._id, { description: "old" });
    const deadline = soon(5 * DAY);
    await u.ok("PUT", `/tasks/${_id}`, { title: "New", description: "", courseId: b._id, deadline });
    let task = (await u.ok("GET", `/tasks/${_id}`)).task;
    assert.equal(task.title, "New");
    assert.ok(!task.description);
    assert.equal(task.courseId.name, "B");
    assert.equal(task.deadline, deadline);
    for (const state of ["DONE", "PENDING"]) {
      await u.ok("PATCH", `/tasks/${_id}/state`, { state });
      task = (await u.ok("GET", `/tasks/${_id}`)).task;
      assert.equal(task.state, state);
    }
    await u.ok("DELETE", `/tasks/${_id}`);
    assert.equal((await u.call("GET", `/tasks/${_id}`)).status, 404);
    assert.equal((await u.call("DELETE", `/tasks/${_id}`)).status, 404);
  });

  it("rejects missing or invalid values with a client error", async () => {
    const u = await app.user();
    const c = await u.course();
    const good = { courseId: c._id, title: "t", deadline: soon() };
    for (const [what, patch] of [
      ["no title", { title: undefined }], ["no deadline", { deadline: undefined }], ["no course", { courseId: undefined }],
      ["bad date", { deadline: "next tuesday" }], ["bad course id", { courseId: "123" }],
      ["bad state", { state: "HALF" }], ["bad type", { workType: "ESSAY?" }],
    ]) {
      clientError(await u.call("POST", "/tasks", { ...good, ...patch }), what);
    }
    const { _id } = await u.task(c._id);
    clientError(await u.call("PUT", `/tasks/${_id}`, { deadline: "nope" }), "edit bad date");
    clientError(await u.call("PATCH", `/tasks/${_id}/state`, { state: "HALF" }), "patch bad state");
    clientError(await u.call("GET", "/tasks/not-an-id"), "bad task id");
    assert.equal((await titles(u)).length, 1);
  });
});

describe("privacy between users", () => {
  it("never exposes or changes another user's data", async () => {
    const owner = await app.user();
    const intruder = await app.user();
    const course = await owner.course("Secret course");
    const task = await owner.task(course._id, { title: "Secret task" });
    const session = (await owner.ok("POST", "/study-sessions", { title: "Secret", durationMinutes: 5 })).session;
    const note = (await owner.ok("GET", "/notifications")).notifications[0];
    const mine = await intruder.course("Mine");
    const myTask = await intruder.task(mine._id);

    const attacks = [
      ["GET", `/courses/${course._id}`], ["PUT", `/courses/${course._id}`, { name: "x" }], ["DELETE", `/courses/${course._id}`],
      ["GET", `/tasks/${task._id}`], ["PUT", `/tasks/${task._id}`, { title: "x" }], ["DELETE", `/tasks/${task._id}`],
      ["PATCH", `/tasks/${task._id}/state`, { state: "DONE" }],
      ["POST", "/tasks", { courseId: course._id, title: "x", deadline: soon() }],
      ["PUT", `/tasks/${myTask._id}`, { courseId: course._id }],
      ["PATCH", `/study-sessions/${session._id}`, { state: "CANCELLED" }], ["DELETE", `/study-sessions/${session._id}`],
      ["PATCH", `/notifications/${note._id}/read`], ["DELETE", `/notifications/${note._id}`],
    ];
    for (const [method, url, body] of attacks) {
      const res = await intruder.call(method, url, body);
      assert.equal(res.status, 404, `${method} ${url} -> ${res.status}`);
    }
    await intruder.ok("PATCH", "/notifications/read-all");
    await intruder.ok("DELETE", "/notifications");

    for (const url of ["/courses", "/tasks", "/notifications", "/study-sessions"]) {
      assert.doesNotMatch((await intruder.call("GET", url)).text, /Secret/, url);
    }
    assert.equal((await owner.ok("GET", `/tasks/${task._id}`)).task.state, "PENDING");
    assert.equal((await owner.ok("GET", `/courses/${course._id}`)).course.name, "Secret course");
    assert.equal((await owner.ok("GET", "/notifications")).unreadCount, 1);
    assert.equal((await owner.ok("GET", "/study-sessions")).sessions[0].state, "ACTIVE");
  });
});

describe("deadline notifications", () => {
  const setup = async (deadlines) => {
    const u = await app.user();
    const c = await u.course("Chemistry");
    const tasks = [];
    for (const [title, ms] of deadlines) tasks.push(await u.task(c._id, { title, deadline: soon(ms) }));
    const list = async () => u.ok("GET", "/notifications");
    const tiers = async () =>
      Object.fromEntries((await list()).notifications.map((n) => [n.taskId.title, n.type]));
    return { u, c, tasks, list, tiers };
  };

  it("classifies by urgency and ignores overdue and far-off work", async () => {
    const { tiers, list } = await setup([["12h", 12 * HOUR], ["36h", 36 * HOUR], ["60h", 60 * HOUR], ["5d", 5 * DAY], ["10d", 10 * DAY], ["late", -HOUR]]);
    assert.deepEqual(await tiers(), { "12h": "DUE_IN_1_DAY", "36h": "DUE_IN_2_DAYS", "60h": "DUE_IN_3_DAYS", "5d": "DUE_THIS_WEEK" });
    const res = await list();
    assert.equal(res.unreadCount, 4);
    assert.match(res.notifications.find((n) => n.taskId.title === "12h").message, /12h.*Chemistry/);
  });

  it("does not duplicate on every poll, and remembers what was read", async () => {
    const { u, list } = await setup([["a", HOUR], ["b", HOUR]]);
    const [first] = (await list()).notifications;
    await u.ok("PATCH", `/notifications/${first._id}/read`);
    let res = await list();
    assert.equal(res.notifications.length, 2);
    assert.equal(res.unreadCount, 1);
    await u.ok("PATCH", "/notifications/read-all");
    res = await list();
    assert.equal(res.unreadCount, 0);
  });

  it("keeps dismissed and cleared alerts gone", async () => {
    const { u, list } = await setup([["a", HOUR], ["b", HOUR]]);
    const [first] = (await list()).notifications;
    await u.ok("DELETE", `/notifications/${first._id}`);
    assert.equal((await list()).notifications.length, 1);
    await u.ok("DELETE", "/notifications");
    const res = await list();
    assert.equal(res.notifications.length, 0);
    assert.equal(res.unreadCount, 0);
  });

  it("disappears when the task is done, deleted or its course hidden", async () => {
    const { u, c, tasks, tiers } = await setup([["done", HOUR], ["deleted", HOUR], ["kept", HOUR]]);
    await tiers();
    await u.ok("PATCH", `/tasks/${tasks[0]._id}/state`, { state: "DONE" });
    await u.ok("DELETE", `/tasks/${tasks[1]._id}`);
    assert.deepEqual(Object.keys(await tiers()), ["kept"]);
    await u.ok("PUT", `/courses/${c._id}`, { isVisible: false });
    assert.deepEqual(await tiers(), {});
  });

  it("replaces the old alert when urgency changes, and alerts again after escalation", async () => {
    const { u, tasks, list } = await setup([["moving", 60 * HOUR]]);
    const [old] = (await list()).notifications;
    await u.ok("DELETE", `/notifications/${old._id}`);
    await u.ok("PUT", `/tasks/${tasks[0]._id}`, { deadline: soon(2 * HOUR) });
    const res = await list();
    assert.deepEqual(res.notifications.map((n) => n.type), ["DUE_IN_1_DAY"]);
    assert.equal(res.unreadCount, 1);
    await u.ok("PUT", `/tasks/${tasks[0]._id}`, { deadline: soon(-HOUR) });
    assert.equal((await list()).notifications.length, 0);
  });
});

describe("study sessions", () => {
  const start = (u, fields = {}) => u.call("POST", "/study-sessions", { title: "Revise", durationMinutes: 25, ...fields });

  it("starts immediately, and only one can run at a time", async () => {
    const u = await app.user();
    const before = Date.now();
    const res = await start(u, { notes: "ch 3" });
    assert.equal(res.status, 201);
    const { session } = res.body;
    assert.equal(session.state, "ACTIVE");
    assert.equal(session.durationMinutes, 25);
    assert.ok(Math.abs(new Date(session.startedAt) - before) < 5000);
    clientError(await start(u), "second active session");
  });

  it("can be completed or cancelled once, then listed newest first and deleted", async () => {
    const u = await app.user();
    for (const [title, state] of [["one", "COMPLETED"], ["two", "CANCELLED"]]) {
      const { session } = (await start(u, { title })).body;
      const done = (await u.ok("PATCH", `/study-sessions/${session._id}`, { state })).session;
      assert.equal(done.state, state);
      assert.ok(done.endedAt);
      clientError(await u.call("PATCH", `/study-sessions/${session._id}`, { state: "ACTIVE" }), "reopen");
      clientError(await u.call("PATCH", `/study-sessions/${session._id}`, { state: "COMPLETED" }), "finish twice");
    }
    const { sessions } = await u.ok("GET", "/study-sessions");
    assert.deepEqual(sessions.map((s) => s.title), ["two", "one"]);
    await u.ok("DELETE", `/study-sessions/${sessions[0]._id}`);
    assert.equal((await u.ok("GET", "/study-sessions")).sessions.length, 1);
  });

  it("validates title and duration", async () => {
    const u = await app.user();
    for (const [what, fields] of [
      ["no title", { title: undefined }], ["blank title", { title: "   " }], ["numeric title", { title: 5 }],
      ["no duration", { durationMinutes: undefined }], ["zero", { durationMinutes: 0 }],
      ["negative", { durationMinutes: -5 }], ["text", { durationMinutes: "abc" }],
    ]) {
      clientError(await start(u, fields), what);
    }
  });
});

describe("HTTP behaviour", () => {
  it("answers health and unknown routes, and rejects malformed JSON", async () => {
    assert.equal((await app.request("GET", "/")).status, 200);
    assert.equal((await app.request("GET", "/api/nope")).status, 404);
    assert.equal((await app.request("POST", "/api/auth/login", { raw: "{oops" })).status, 400);
  });

  it("only grants cross-origin access to the frontend", async () => {
    const res = await app.request("GET", "/", { headers: { Origin: "http://evil.example" } });
    assert.notEqual(res.headers.get("access-control-allow-origin"), "*");
    assert.notEqual(res.headers.get("access-control-allow-origin"), "http://evil.example");
  });

  it("never logs secrets, and frontend logs cannot forge lines", async () => {
    await app.request("POST", "/api/auth/login", { body: { email: "z@test.local", password: "hunter2-secret" } });
    await app.request("POST", "/api/log", { body: { level: "INFO", message: "a\n[FAKE] line" } });
    assert.equal((await app.request("POST", "/api/log", { body: { level: 7, message: {} } })).status, 200);
    const { logs } = await app.world();
    assert.doesNotMatch(logs, /hunter2-secret/);
    assert.doesNotMatch(logs, /^\[FAKE\]/m);
  });

  it("throttles password guessing", async () => {
    let status;
    for (let i = 0; i < 40 && status !== 429; i++) {
      status = (await app.request("POST", "/api/auth/login", { body: { email: "z@test.local", password: "guess" + i } })).status;
    }
    assert.equal(status, 429);
  });
});
