const { GoogleGenerativeAI } = require("@google/generative-ai");
const logger = require("./logger");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Given a batch of announcement objects, asks Gemini to identify any implied
 * tasks/assignments and return them as a structured JSON array.
 *
 * Each announcement input looks like:
 *   { courseId, courseName, gcrCourseId, announcementId, text, postedAt }
 *
 * Each returned suggestion looks like:
 *   {
 *     title:       string,
 *     description: string | null,
 *     deadline:    ISO-8601 string | null,
 *     courseId:    string,   // our DB ObjectId
 *     courseName:  string,
 *     sourceText:  string,   // excerpt from the announcement
 *   }
 *
 * Returns an empty array if no tasks are detected or the API call fails.
 */
async function extractTasksFromAnnouncements(announcements) {
  if (!announcements.length) return [];

  const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD

  const prompt = `
You are a helpful assistant that reads Google Classroom announcements written by teachers and extracts any informal task assignments they contain.

Today's date is ${today}.

Below is a JSON array of classroom announcements. Each item has:
- courseId: the internal database ID of the course
- courseName: human-readable course name
- announcementId: Google Classroom announcement ID
- postedAt: when the announcement was posted (ISO-8601)
- text: the full text of the announcement

Your job:
1. Read each announcement carefully.
2. Identify any text that implies a task, assignment, homework, reading, quiz preparation, or deliverable for students.
3. For each implied task found, produce one JSON object with exactly these keys:
   - "title": a concise task name (max 80 chars)
   - "description": any additional detail about the task (null if none)
   - "deadline": the due date/time as an ISO-8601 string if mentioned (null if not mentioned)
   - "courseId": copy the courseId from the source announcement
   - "courseName": copy the courseName from the source announcement
   - "sourceText": the minimal excerpt from the announcement text that implies the task (max 300 chars)
4. Return ONLY a valid JSON array (no markdown, no code fences, no explanation). If no tasks are found in any announcement, return an empty array [].

Announcements:
${JSON.stringify(announcements, null, 2)}
`.trim();

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Strip markdown code fences if the model wraps output despite instructions
    const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (err) {
    logger.error("gemini.extractTasksFromAnnouncements failed", { message: err.message });
    throw err; // let the controller surface this as a proper HTTP error
  }
}

module.exports = { extractTasksFromAnnouncements };
