# MongoDB Schema — Raagra Tracker v2

> Minimal, scalable schema aligned with Google Classroom API (GCR) data format.

---

## Collections

### 1. `users`

One document per authenticated user.

```js
{
  _id:        ObjectId,           // MongoDB auto-generated
  googleId:   String,             // [Required] Google OAuth sub / UID — unique index
  email:      String,             // [Required] User's Google email
  name:        String,             // [Required] Display name
  avatar:     String,             // URL to profile photo (from Google OAuth)
  createdAt:  Date,               // Auto-set on insert
  updatedAt:  Date                // Auto-set on update
}
```

**Indexes:**
- `{ googleId: 1 }` — unique

---

### 2. `courses`

One document per course per user. Mirrors GCR `Course` resource.
Only GCR fields surfaced in the UI or needed for sync are stored; heavy/unused fields are omitted.

```js
{
  _id:              ObjectId,     // MongoDB auto-generated
  userId:           ObjectId,     // [Required] ref → users._id — owner of this record
  gcrId:            String,       // GCR course ID (null if manually added)

  // --- Core display fields (GCR-aligned) ---
  name:             String,       // [Required] Course title e.g. "Data Structures"
  section:          String,       // e.g. "CS-301 / Section A"
  subject:          String,       // e.g. "Computer Science"
  room:             String,       // Physical room label
  description:      String,       // Full description
  descriptionHeading: String,     // Short heading above description
  ownerId:          String,       // Teacher email / GCR ownerId / "me"
  enrollmentCode:   String,       // GCR enrollment code

  // --- State & links ---
  courseState:      String,       // Enum: ACTIVE | ARCHIVED | PROVISIONED | DECLINED | SUSPENDED
  alternateLink:    String,       // Direct GCR URL (read-only from GCR)

  // --- Timestamps ---
  gcrCreatedAt:     Date,         // GCR creationTime (from GCR sync)
  gcrUpdatedAt:     Date,         // GCR updateTime  (from GCR sync)
  createdAt:        Date,         // Local insert time
  updatedAt:        Date          // Local update time
}
```

**Indexes:**
- `{ userId: 1, gcrId: 1 }` — unique sparse (sparse allows null gcrId for manual courses)
- `{ userId: 1, courseState: 1 }` — for filtered list queries

**Design notes:**
- `gcrId` is null for manually created courses; set to GCR's `id` on sync.
- Fields `teacherGroupEmail`, `courseGroupEmail`, `calendarId`, `gradebookSettings` are **not stored** — unused by UI and low value for now.

---

### 3. `tasks`

One document per task/assignment per user. Mirrors GCR `CourseWork` resource.

```js
{
  _id:          ObjectId,         // MongoDB auto-generated
  userId:       ObjectId,         // [Required] ref → users._id
  courseId:     ObjectId,         // [Required] ref → courses._id (local ref)
  gcrCourseId:  String,           // GCR course ID (for sync lookups)
  gcrId:        String,           // GCR courseWork ID (null if manually added)

  // --- Core fields ---
  title:        String,           // [Required] Task/assignment title
  description:  String,           // Task details / instructions
  workType:     String,           // GCR enum: ASSIGNMENT | SHORT_ANSWER_QUESTION | MULTIPLE_CHOICE_QUESTION
  state:        String,           // GCR enum: PUBLISHED | DRAFT | DELETED  — or app enum: PENDING | DONE

  // --- Deadline (GCR dueDate + dueTime collapsed into one field) ---
  deadline:     Date,             // [Required] Combined due date+time (UTC)

  // --- App-specific ---
  maxPoints:    Number,           // Max grade points (from GCR maxPoints)
  alternateLink: String,          // Direct GCR URL to the assignment

  // --- Timestamps ---
  gcrCreatedAt: Date,             // GCR creationTime
  gcrUpdatedAt: Date,             // GCR updateTime
  createdAt:    Date,
  updatedAt:    Date
}
```

**Indexes:**
- `{ userId: 1, courseId: 1, deadline: 1 }` — primary query pattern (tasks by course, sorted by deadline)
- `{ userId: 1, gcrId: 1 }` — unique sparse (for GCR sync deduplication)
- `{ userId: 1, deadline: 1 }` — for cross-course "upcoming tasks" view

**Design notes:**
- GCR's `dueDate` (`{ year, month, day }`) + `dueTime` (`{ hours, minutes }`) are merged into a single `deadline: Date` for simplicity.
- `state` covers both GCR states (PUBLISHED, DRAFT) and app-level completion tracking (PENDING, DONE). Keep as a single string enum, extend as needed.
- `workType` is kept for filtering/display (e.g. distinguish quiz vs assignment).

---

### 4. `notifications`

One document per deadline-alert per task per user. Auto-generated when tasks approach their deadlines.

```js
{
  _id:       ObjectId,            // MongoDB auto-generated
  userId:    ObjectId,            // [Required] ref → users._id
  taskId:    ObjectId,            // [Required] ref → tasks._id
  type:      String,              // [Required] Enum: DUE_IN_1_DAY | DUE_IN_2_DAYS | DUE_IN_3_DAYS | DUE_THIS_WEEK
  title:     String,              // [Required] Short title e.g. "🔴 Due in 1 Day"
  message:   String,              // [Required] Human-readable alert message
  read:      Boolean,             // Default: false
  alertAt:   Date,                // When notification became visible (default: now)
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `{ userId: 1, createdAt: -1 }` — for fetching user's notifications newest-first
- `{ userId: 1, taskId: 1, type: 1 }` — unique compound (prevents duplicate alerts)

**Design notes:**
- Notifications are **upserted** on each poll: the `type` field acts as a tier (one notification per tier per task).
- When a task is marked DONE or deleted, its notifications are cleaned up automatically.
- Only **upcoming** deadlines generate notifications. Overdue tasks do not.
- `type` urgency tiers: `DUE_IN_1_DAY` (< 24h) → `DUE_IN_2_DAYS` (< 48h) → `DUE_IN_3_DAYS` (< 72h) → `DUE_THIS_WEEK` (< 7d).

---

## Relationships

```
users  ──< courses  ──< tasks
(1:N)          (1:N)
```

Both `courses` and `tasks` carry a `userId` for direct, index-efficient queries without joins.

---

## GCR Sync Mapping

| GCR Field (`courses`)  | MongoDB Field     |
|------------------------|-------------------|
| `id`                   | `gcrId`           |
| `name`                 | `name`            |
| `section`              | `section`         |
| `subject`              | `subject`         |
| `room`                 | `room`            |
| `description`          | `description`     |
| `descriptionHeading`   | `descriptionHeading` |
| `ownerId`              | `ownerId`         |
| `enrollmentCode`       | `enrollmentCode`  |
| `courseState`          | `courseState`     |
| `alternateLink`        | `alternateLink`   |
| `creationTime`         | `gcrCreatedAt`    |
| `updateTime`           | `gcrUpdatedAt`    |

| GCR Field (`courseWork`) | MongoDB Field     |
|--------------------------|-------------------|
| `id`                     | `gcrId`           |
| `courseId`               | `gcrCourseId`     |
| `title`                  | `title`           |
| `description`            | `description`     |
| `workType`               | `workType`        |
| `state`                  | `state`           |
| `dueDate` + `dueTime`    | `deadline`        |
| `maxPoints`              | `maxPoints`       |
| `alternateLink`          | `alternateLink`   |
| `creationTime`           | `gcrCreatedAt`    |
| `updateTime`             | `gcrUpdatedAt`    |

---

## What's Intentionally Omitted

| Field | Reason |
|-------|--------|
| `teacherGroupEmail` / `courseGroupEmail` | Not used in UI, low value |
| `calendarId` | Google Calendar integration not in scope |
| `gradebookSettings` | Complex nested object; deferred to future |
| `materials` (courseWork) | Attachment/Drive links — defer to future |
| `submission` data | Separate GCR resource; out of scope |
