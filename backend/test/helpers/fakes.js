// Preloaded into the server process (node --require). Replaces only the outside world:
// Google, Gemini, SMTP, the clock and log files. The parent test drives it over IPC.
const fs = require("fs");

const world = {
  clockOffset: 0,
  mail: [], mailDown: false,
  tokens: {}, googleDown: false, // access_token -> tokeninfo answer
  classroom: { courses: [], courseWork: {}, announcements: {}, errors: {}, pageSize: 2 },
  gemini: "[]", prompts: [],
  logs: "",
};

const realNow = Date.now;
Date.now = () => realNow() + world.clockOffset;

const realAppend = fs.appendFileSync;
fs.appendFileSync = (file, data, ...rest) =>
  /[\\/]logs[\\/]/.test(String(file)) ? void (world.logs += data) : realAppend(file, data, ...rest);

require("nodemailer").createTransport = () => ({
  sendMail: async (message) => {
    if (world.mailDown) throw new Error("SMTP unavailable");
    world.mail.push(message);
    return { messageId: String(world.mail.length) };
  },
});

const realFetch = global.fetch;
global.fetch = async (input, init) => {
  const url = new URL(input.url || input);
  if (!url.hostname.endsWith("googleapis.com")) return realFetch(input, init);
  if (world.googleDown) throw new TypeError("fetch failed");
  const info = world.tokens[url.searchParams.get("access_token")];
  return Response.json(info || { error: "invalid_token" }, { status: info ? 200 : 400 });
};

// An ID token is faked as JSON; like the real library, the audience must match.
require("google-auth-library").OAuth2Client.prototype.verifyIdToken = async ({ idToken, audience }) => {
  const payload = JSON.parse(idToken);
  if (!audience || payload.aud !== audience) throw new Error("Wrong recipient");
  return { getPayload: () => payload };
};

const apiError = (status, message) => Object.assign(new Error(message), { response: { status } });
function page(kind, all, params) {
  const failure = world.classroom.errors[kind];
  if (failure) throw apiError(failure.status, failure.message);
  const start = Number(params.pageToken || 0);
  const end = start + world.classroom.pageSize;
  return { data: { [kind]: all.slice(start, end), ...(end < all.length && { nextPageToken: String(end) }) } };
}
require("googleapis").google.classroom = () => ({
  courses: {
    list: async (p) => page("courses", world.classroom.courses, p),
    courseWork: { list: async (p) => page("courseWork", world.classroom.courseWork[p.courseId] || [], p) },
    announcements: { list: async (p) => page("announcements", world.classroom.announcements[p.courseId] || [], p) },
  },
});

require("@google/generative-ai").GoogleGenerativeAI.prototype.getGenerativeModel = () => ({
  generateContent: async (prompt) => {
    world.prompts.push(prompt);
    return { response: { text: () => world.gemini } };
  },
});

process.on("message", ({ id, set, classroom }) => {
  if (set) Object.assign(world, set);
  if (classroom) Object.assign(world.classroom, { courses: [], courseWork: {}, announcements: {}, errors: {} }, classroom);
  process.send({ id, world });
});
