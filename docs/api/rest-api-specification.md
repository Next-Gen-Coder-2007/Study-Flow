# StudyFlow — REST API Specification (`/api/v1`)

> **Document ID**: D. API Specification  
> **Owner**: Backend Architect (`backend-architect`)  
> **Consumers**: Mobile Frontend Engineer (`mobile-frontend-engineer`), AI Agent Architect (`ai-agent-architect`), QA Testing Engineer (`qa-testing-engineer`), Security Engineer (`security-engineer`)  
> **Status**: Phase 1 Contract Baseline  

---

## 1. Global Conventions

### 1.1 Base URLs & Versioning
- **API Prefix**: `/api/v1` (URI path versioning; breaking changes require `/api/v2`).
- **Environments**:
  - Local: `http://localhost:4000/api/v1`
  - Staging: `https://staging-api.studyflow.app/api/v1`
  - Production: `https://api.studyflow.app/api/v1`
- **Content-Type**: `application/json; charset=utf-8` for all JSON requests/responses. `multipart/form-data` or pre-signed URL upload is used only where explicitly noted (e.g., `POST /notes/:id/upload`).
- **Timestamps**: All dates/times are ISO-8601 UTC strings (`YYYY-MM-DDTHH:mm:ss.sssZ`). Calendar-only dates use `YYYY-MM-DD`.
- **Identifiers**: External IDs are 24-character hex MongoDB ObjectId strings (`^[a-fA-F0-9]{24}$`), exposed as `id` (never `_id` or `__v`).

### 1.2 Authentication & Authorization
- **Header**: `Authorization: Bearer <accessToken>`
- **Token Lifecycle**:
  - `accessToken`: Short-lived JWT (15 minutes TTL), signed with `HS256`/`RS256`, containing `{ sub: userId, role: "student", jti, iat, exp }`.
  - `refreshToken`: Opaque or signed rotating token (30 days TTL), stored hashed server-side; single-use rotation with reuse detection (revokes token family on replay).
- **Tenant Isolation**: Every authenticated endpoint derives `userId` exclusively from the verified JWT `sub` claim—never from request body/query—and enforces `userId` ownership on all resource queries and mutations.

### 1.3 Correlation & Request Tracing
- Clients may send `X-Request-Id: <uuid-v4>`. If omitted, the API gateway/Express middleware generates a UUIDv4.
- Every response includes `X-Request-Id` in headers, and every error response includes `error.requestId`.

### 1.4 Standard Response Envelopes

#### Success Envelope
```ts
type SuccessResponse<T, M = PaginationMeta | undefined> = {
  success: true;
  data: T;
  meta?: M;
};
```
- `200 OK`: Standard read/update success.
- `201 Created`: Resource created synchronously.
- `202 Accepted`: Asynchronous job/AI pipeline queued (returns job/resource status handle).
- `204 No Content`: Successful deletion or logout with empty body.

#### Error Envelope
```ts
type ErrorResponse = {
  success: false;
  error: {
    code: ErrorCode;        // Machine-readable UPPER_SNAKE_CASE code
    message: string;        // Safe, human-readable summary (no stack traces/PII)
    details?: Array<{
      field?: string;       // Dot-path e.g. "body.email" or "query.limit"
      issue: string;
    }>;
    requestId: string;      // Correlation UUID
  };
};
```

#### Standard Error Code Taxonomy
| HTTP Status | `error.code` | Meaning |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Zod schema validation failed for params, query, or body |
| `401` | `UNAUTHORIZED` | Missing, malformed, expired, or revoked JWT / invalid credentials |
| `403` | `FORBIDDEN` | Authenticated user lacks permission or does not own the resource |
| `404` | `NOT_FOUND` | Requested resource does not exist (or is not owned by user) |
| `409` | `CONFLICT` | Duplicate unique key, invalid state transition, or idempotency payload mismatch |
| `422` | `UNPROCESSABLE_ENTITY` | Syntactically valid input that violates domain rules (e.g., end < start, unapproved plan) |
| `429` | `RATE_LIMIT_EXCEEDED` | Rate-limit quota exceeded; check `Retry-After` header |
| `500` | `INTERNAL_ERROR` | Unexpected server failure |

### 1.5 Pagination & Filtering
All list (`GET`) endpoints are bounded and paginated. Unbounded arrays are forbidden.
- **Cursor-based pagination** (preferred for feeds/timelines/messages/sessions):
  - Query: `cursor?: string` (opaque base64url token), `limit?: number` (int, min `1`, max `100`, default `20`).
  - `meta`: `{ limit: number, nextCursor: string | null, hasMore: boolean }`
- **Page-based pagination** (for structured catalogs/tables):
  - Query: `page?: number` (int, min `1`, default `1`), `limit?: number` (int, min `1`, max `100`, default `20`).
  - `meta`: `{ page: number, limit: number, total: number, totalPages: number, hasMore: boolean }`

### 1.6 Offline-Sync Idempotency
Mutations that may be retried by the mobile offline sync queue (sessions, flashcard reviews, task updates, quiz submissions, study plan actions) accept:
- **Header**: `Idempotency-Key: <uuid-v4>` (or `body.idempotencyKey` where explicitly supported in offline batch/sync payloads).
- **Behavior**:
  - Keys are scoped per `(userId, method, path, key)` with a 24-hour Redis TTL.
  - Identical retry within 24h returns the original HTTP status and JSON body with `Idempotency-Replayed: true`.
  - Reusing the same key with a different payload hash returns `409 CONFLICT` (`IDEMPOTENCY_CONFLICT`).

### 1.7 Rate-Limiting Tiers
All responses include `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset` headers. Exceeding limits returns `429 RATE_LIMIT_EXCEEDED` with `Retry-After` (seconds).

| Tier | Scope | Limit |
| --- | --- | --- |
| `TIER_PUBLIC_AUTH` | Unauthenticated auth endpoints (`/auth/register`, `/auth/login`, `/auth/refresh`) | 10 req / min per IP (+ account lockout backoff) |
| `TIER_STANDARD` | Standard CRUD & reads | 120 req / min per `userId` |
| `TIER_AI_COMPUTE` | Gemini AI endpoints (tutor messages, quiz generation, study plan generation, weekly report generation) | 20 req / min per `userId` |
| `TIER_UPLOAD_SYNC` | File uploads & external calendar sync | 15 req / min per `userId` |
| `TIER_CALLBACK` | OAuth callbacks | 60 req / min per IP |

### 1.8 Shared Zod Primitives
```ts
const ObjectIdSchema = z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid resource ID");
const IsoDateTimeSchema = z.string().datetime({ offset: true });
const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const PaginationLimitSchema = z.coerce.number().int().min(1).max(100).default(20);
const PaginationPageSchema = z.coerce.number().int().min(1).default(1);
```

---

## 2. Endpoint Catalog (16 Modules, 88 Endpoints)

### Module 1: Authentication (`/auth`)
Rate-limit tier: `TIER_PUBLIC_AUTH` (except `/auth/logout`: `TIER_STANDARD`).

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a new student account |
| `POST` | `/auth/login` | Public | Authenticate with email/password |
| `POST` | `/auth/refresh` | Public (Refresh Token) | Rotate refresh token and issue new access token |
| `POST` | `/auth/logout` | Bearer JWT | Revoke current refresh token / session |

#### `POST /auth/register`
- **Body (Zod)**:
  ```ts
  z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().toLowerCase().max(254),
    password: z.string().min(8).max(128), // must include upper, lower, digit
    timezone: z.string().min(1).max(64).default("UTC"),
  }).strict()
  ```
- **Response (`201 Created`)**:
  `{ user: UserProfileDTO, tokens: { accessToken: string, refreshToken: string, expiresIn: number } }`
- **Errors**: `400 VALIDATION_ERROR`, `409 CONFLICT` (`EMAIL_ALREADY_EXISTS`), `429 RATE_LIMIT_EXCEEDED`.

#### `POST /auth/login`
- **Body (Zod)**:
  ```ts
  z.object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1).max(128),
    deviceId: z.string().trim().max(128).optional(),
  }).strict()
  ```
- **Response (`200 OK`)**:
  `{ user: UserProfileDTO, tokens: { accessToken: string, refreshToken: string, expiresIn: number } }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (`INVALID_CREDENTIALS`), `429 RATE_LIMIT_EXCEEDED`.

#### `POST /auth/refresh`
- **Body (Zod)**: `z.object({ refreshToken: z.string().min(20).max(512) }).strict()`
- **Response (`200 OK`)**: `{ accessToken: string, refreshToken: string, expiresIn: number }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (`TOKEN_EXPIRED` | `TOKEN_REVOKED`), `429 RATE_LIMIT_EXCEEDED`.

#### `POST /auth/logout`
- **Auth**: Bearer JWT
- **Body (Zod)**: `z.object({ refreshToken: z.string().min(20).max(512).optional(), allDevices: z.boolean().default(false) }).strict()`
- **Response (`204 No Content`)**
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `429 RATE_LIMIT_EXCEEDED`.

---

### Module 2: User Profile & Preferences (`/users`)
Rate-limit tier: `TIER_STANDARD`. All endpoints require Bearer JWT.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/users/me` | Bearer JWT | Fetch authenticated student profile and study preferences |
| `PATCH` | `/users/me` | Bearer JWT | Update profile, timezone, daily study target, or theme |
| `DELETE` | `/users/me` | Bearer JWT | Soft-delete/schedule account & data erasure |

#### `GET /users/me`
- **Response (`200 OK`)**:
  ```ts
  type UserProfileDTO = {
    id: string;
    name: string;
    email: string;
    timezone: string;
    avatarUrl: string | null;
    preferences: {
      dailyStudyGoalMinutes: number;
      pomodoroFocusMinutes: number;
      pomodoroBreakMinutes: number;
      preferredStudyWindow: "morning" | "afternoon" | "evening" | "flexible";
      theme: "system" | "light" | "dark";
    };
    googleCalendarConnected: boolean;
    createdAt: string;
    updatedAt: string;
  };
  ```
- **Errors**: `401 UNAUTHORIZED`, `429 RATE_LIMIT_EXCEEDED`.

#### `PATCH /users/me`
- **Body (Zod)**:
  ```ts
  z.object({
    name: z.string().trim().min(2).max(80).optional(),
    timezone: z.string().min(1).max(64).optional(),
    preferences: z.object({
      dailyStudyGoalMinutes: z.number().int().min(15).max(720).optional(),
      pomodoroFocusMinutes: z.number().int().min(10).max(120).optional(),
      pomodoroBreakMinutes: z.number().int().min(3).max(45).optional(),
      preferredStudyWindow: z.enum(["morning", "afternoon", "evening", "flexible"]).optional(),
      theme: z.enum(["system", "light", "dark"]).optional(),
    }).strict().optional(),
  }).strict().refine(d => Object.keys(d).length > 0, "At least one field required")
  ```
- **Response (`200 OK`)**: `UserProfileDTO`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `422 UNPROCESSABLE_ENTITY` (`INVALID_TIMEZONE`), `429 RATE_LIMIT_EXCEEDED`.

#### `DELETE /users/me`
- **Body (Zod)**: `z.object({ confirmEmail: z.string().email().toLowerCase() }).strict()`
- **Response (`204 No Content`)**
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `422 UNPROCESSABLE_ENTITY` (`EMAIL_CONFIRMATION_MISMATCH`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 3: Dashboard (`/dashboard`)
Rate-limit tier: `TIER_STANDARD`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/dashboard/summary` | Bearer JWT | Aggregated home screen snapshot (today's blocks, due tasks/cards, streak, active session) |

#### `GET /dashboard/summary`
- **Query (Zod)**: `z.object({ date: IsoDateSchema.optional() }).strict()` (defaults to user's local today)
- **Response (`200 OK`)**:
  ```ts
  type DashboardSummaryDTO = {
    date: string;
    streak: { currentDays: number; longestDays: number; studiedTodayMinutes: number; dailyGoalMinutes: number };
    activeSession: StudySessionDTO | null;
    todayBlocks: StudyPlanBlockDTO[];
    upcomingTasks: TaskDTO[];       // bounded top 5 due/overdue
    dueFlashcardsCount: number;
    weakTopics: TopicMasteryDTO[];  // bounded top 3 lowest mastery
    unreadNotificationsCount: number;
  };
  ```
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `429 RATE_LIMIT_EXCEEDED`.

---

### Module 4: Subjects, Chapters & Topics (`/subjects`, `/chapters`, `/topics`)
Rate-limit tier: `TIER_STANDARD`. All endpoints require Bearer JWT and enforce `userId` ownership.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/subjects` | Bearer JWT | List student's subjects (paginated) |
| `POST` | `/subjects` | Bearer JWT | Create a subject |
| `GET` | `/subjects/:id` | Bearer JWT | Get single subject with chapter count |
| `PATCH` | `/subjects/:id` | Bearer JWT | Update subject metadata/color/examDate |
| `DELETE` | `/subjects/:id` | Bearer JWT | Delete subject (cascades chapters/topics or rejects if active) |
| `GET` | `/subjects/:subjectId/chapters` | Bearer JWT | List chapters in a subject |
| `POST` | `/subjects/:subjectId/chapters` | Bearer JWT | Create a chapter under a subject |
| `PATCH` | `/chapters/:id` | Bearer JWT | Update chapter title/orderIndex |
| `DELETE` | `/chapters/:id` | Bearer JWT | Delete chapter and its topics |
| `GET` | `/topics` | Bearer JWT | Search/list topics across subjects/chapters |
| `GET` | `/chapters/:chapterId/topics` | Bearer JWT | List topics in a chapter |
| `POST` | `/chapters/:chapterId/topics` | Bearer JWT | Create a topic under a chapter |
| `GET` | `/topics/:id` | Bearer JWT | Get topic detail with mastery summary |
| `PATCH` | `/topics/:id` | Bearer JWT | Update topic title/difficulty/estimatedMinutes |
| `DELETE` | `/topics/:id` | Bearer JWT | Delete a topic |

#### Subjects Schemas & DTOs
- **`GET /subjects` Query**: `z.object({ page: PaginationPageSchema, limit: PaginationLimitSchema, archived: z.coerce.boolean().optional(), search: z.string().trim().max(80).optional() }).strict()`
- **`POST /subjects` Body**:
  ```ts
  z.object({
    name: z.string().trim().min(1).max(100),
    code: z.string().trim().max(24).optional(),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    examDate: IsoDateSchema.optional(),
    targetGrade: z.string().trim().max(16).optional(),
  }).strict()
  ```
- **`SubjectDTO`**: `{ id, name, code, colorHex, examDate, targetGrade, archived, chapterCount, topicCount, averageMastery, createdAt, updatedAt }`
- **`PATCH /subjects/:id` Body**: Partial of `POST` + `archived?: boolean`.

#### Chapters Schemas & DTOs
- **`GET /subjects/:subjectId/chapters` Params/Query**: `params: { subjectId: ObjectIdSchema }`, `query: { page, limit }`
- **`POST /subjects/:subjectId/chapters` Body**: `z.object({ title: z.string().trim().min(1).max(120), orderIndex: z.number().int().min(0).optional(), description: z.string().trim().max(500).optional() }).strict()`
- **`ChapterDTO`**: `{ id, subjectId, title, description, orderIndex, topicCount, createdAt, updatedAt }`

#### Topics Schemas & DTOs
- **`GET /topics` Query**: `z.object({ subjectId: ObjectIdSchema.optional(), chapterId: ObjectIdSchema.optional(), search: z.string().trim().max(80).optional(), page: PaginationPageSchema, limit: PaginationLimitSchema }).strict()`
- **`POST /chapters/:chapterId/topics` Body**:
  ```ts
  z.object({
    title: z.string().trim().min(1).max(140),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("intermediate"),
    estimatedMinutes: z.number().int().min(5).max(600).default(45),
    orderIndex: z.number().int().min(0).optional(),
  }).strict()
  ```
- **`TopicDTO`**: `{ id, subjectId, chapterId, title, difficulty, estimatedMinutes, orderIndex, masteryScore, createdAt, updatedAt }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (`DUPLICATE_SUBJECT_NAME`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 5: Academic Tasks & Daily/Weekly Goals (`/tasks`, `/goals`)
Rate-limit tier: `TIER_STANDARD`. Offline-sync mutations support `Idempotency-Key`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/tasks` | Bearer JWT | List/filter academic tasks |
| `POST` | `/tasks` | Bearer JWT | Create an academic task (idempotent) |
| `GET` | `/tasks/:id` | Bearer JWT | Get task detail |
| `PATCH` | `/tasks/:id` | Bearer JWT | Update task status, priority, dueDate (idempotent) |
| `DELETE` | `/tasks/:id` | Bearer JWT | Delete a task |
| `GET` | `/goals` | Bearer JWT | List daily/weekly study goals |
| `POST` | `/goals` | Bearer JWT | Create a daily or weekly goal |
| `PATCH` | `/goals/:id` | Bearer JWT | Update goal target or status |
| `DELETE` | `/goals/:id` | Bearer JWT | Delete a goal |

#### Tasks Schemas & DTOs
- **`GET /tasks` Query**:
  ```ts
  z.object({
    status: z.enum(["todo", "in_progress", "completed", "cancelled"]).optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    subjectId: ObjectIdSchema.optional(),
    dueBefore: IsoDateTimeSchema.optional(),
    dueAfter: IsoDateTimeSchema.optional(),
    page: PaginationPageSchema,
    limit: PaginationLimitSchema,
  }).strict()
  ```
- **`POST /tasks` Body**:
  ```ts
  z.object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(2000).optional(),
    subjectId: ObjectIdSchema.optional(),
    topicId: ObjectIdSchema.optional(),
    type: z.enum(["assignment", "exam_prep", "reading", "practice", "project"]).default("assignment"),
    priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
    dueAt: IsoDateTimeSchema.optional(),
    estimatedMinutes: z.number().int().min(5).max(1440).optional(),
  }).strict()
  ```
- **`TaskDTO`**: `{ id, title, description, subjectId, topicId, type, priority, status, dueAt, estimatedMinutes, completedAt, createdAt, updatedAt }`

#### Goals Schemas & DTOs
- **`GET /goals` Query**: `z.object({ period: z.enum(["daily", "weekly"]).optional(), activeOnly: z.coerce.boolean().default(true), page: PaginationPageSchema, limit: PaginationLimitSchema }).strict()`
- **`POST /goals` Body**:
  ```ts
  z.object({
    title: z.string().trim().min(1).max(120),
    period: z.enum(["daily", "weekly"]),
    metric: z.enum(["study_minutes", "tasks_completed", "flashcards_reviewed", "quizzes_completed"]),
    targetValue: z.number().int().min(1).max(10000),
    subjectId: ObjectIdSchema.optional(),
    startDate: IsoDateSchema,
    endDate: IsoDateSchema,
  }).strict() // endDate >= startDate validated
  ```
- **`GoalDTO`**: `{ id, title, period, metric, targetValue, currentValue, subjectId, startDate, endDate, status, createdAt, updatedAt }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `422 UNPROCESSABLE_ENTITY` (`INVALID_DATE_RANGE`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 6: Study Planner (`/study-plans`)
Rate-limit tier: `TIER_AI_COMPUTE` for `/generate` and `/reschedule-propose`; `TIER_STANDARD` for reads/approve/block updates.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/study-plans` | Bearer JWT | List study plans (active/draft/archived) |
| `POST` | `/study-plans/generate` | Bearer JWT | Generate AI personalized daily/weekly study plan (draft) |
| `POST` | `/study-plans/:id/approve` | Bearer JWT | **Approval Gate**: Commit draft plan as active schedule |
| `POST` | `/study-plans/reschedule-propose` | Bearer JWT | Propose AI rescheduling for missed/conflicting blocks (non-destructive) |
| `PATCH` | `/study-plans/blocks/:blockId` | Bearer JWT | Update a single block (complete, skip, adjust time) (idempotent) |

#### Schemas & DTOs
- **`GET /study-plans` Query**: `z.object({ status: z.enum(["draft", "active", "archived"]).optional(), page: PaginationPageSchema, limit: PaginationLimitSchema }).strict()`
- **`POST /study-plans/generate` Body**:
  ```ts
  z.object({
    horizon: z.enum(["daily", "weekly"]),
    startDate: IsoDateSchema,
    endDate: IsoDateSchema,
    subjectIds: z.array(ObjectIdSchema).min(1).max(20).optional(),
    availableHoursPerDay: z.number().min(0.5).max(16),
    respectCalendarConflicts: z.boolean().default(true),
    focusWeakTopics: z.boolean().default(true),
  }).strict()
  ```
- **Response (`202 Accepted` or `201 Created`)**: `StudyPlanDTO` with `status: "draft"` (never overwrites active plan without `/approve`).
- **`POST /study-plans/:id/approve` Body**:
  `z.object({ replaceActivePlan: z.boolean().default(true), syncToGoogleCalendar: z.boolean().default(false) }).strict()`
- **Response (`200 OK`)**: `StudyPlanDTO` (`status: "active"`).
- **`POST /study-plans/reschedule-propose` Body**:
  `z.object({ planId: ObjectIdSchema, missedBlockIds: z.array(ObjectIdSchema).min(1).max(20), reason: z.string().trim().max(300).optional() }).strict()`
- **Response (`200 OK`)**: `{ proposalId: string, originalPlanId: string, proposedChanges: Array<{ blockId: string, newStartAt: string, newEndAt: string, rationale: string }>, requiresApproval: true }`
- **`PATCH /study-plans/blocks/:blockId` Body**:
  `z.object({ status: z.enum(["scheduled", "in_progress", "completed", "skipped"]).optional(), startAt: IsoDateTimeSchema.optional(), endAt: IsoDateTimeSchema.optional(), notes: z.string().trim().max(500).optional() }).strict()`
- **`StudyPlanBlockDTO`**: `{ id, planId, subjectId, topicId, taskId, title, startAt, endAt, durationMinutes, status, rationale }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (`PLAN_ALREADY_APPROVED`), `422 UNPROCESSABLE_ENTITY` (`SCHEDULE_CONFLICT` | `INVALID_TIME_RANGE`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 7: Focus Room & Timer (`/study-sessions`)
Rate-limit tier: `TIER_STANDARD`. Supports `Idempotency-Key` for offline timer reconciliation.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/study-sessions` | Bearer JWT | List historical study sessions (cursor-paginated) |
| `POST` | `/study-sessions` | Bearer JWT | Start a live session or log a completed offline session (idempotent) |
| `GET` | `/study-sessions/active` | Bearer JWT | Get currently running/paused study session (if any) |
| `GET` | `/study-sessions/:id` | Bearer JWT | Get session detail |
| `PATCH` | `/study-sessions/:id` | Bearer JWT | Pause, resume, complete, or edit session notes (idempotent) |
| `DELETE` | `/study-sessions/:id` | Bearer JWT | Delete a logged study session |

#### Schemas & DTOs
- **`GET /study-sessions` Query**: `z.object({ subjectId: ObjectIdSchema.optional(), from: IsoDateTimeSchema.optional(), to: IsoDateTimeSchema.optional(), cursor: z.string().optional(), limit: PaginationLimitSchema }).strict()`
- **`POST /study-sessions` Body**:
  ```ts
  z.object({
    mode: z.enum(["pomodoro", "stopwatch", "countdown"]),
    subjectId: ObjectIdSchema.optional(),
    topicId: ObjectIdSchema.optional(),
    planBlockId: ObjectIdSchema.optional(),
    plannedMinutes: z.number().int().min(1).max(480).optional(),
    startedAt: IsoDateTimeSchema,
    endedAt: IsoDateTimeSchema.optional(), // provided when syncing offline completed session
    status: z.enum(["active", "paused", "completed"]).default("active"),
    focusScore: z.number().int().min(1).max(5).optional(),
    notes: z.string().trim().max(1000).optional(),
  }).strict()
  ```
- **`PATCH /study-sessions/:id` Body**:
  ```ts
  z.object({
    action: z.enum(["pause", "resume", "complete", "abandon"]).optional(),
    endedAt: IsoDateTimeSchema.optional(),
    pausedDurationSeconds: z.number().int().min(0).max(86400).optional(),
    focusScore: z.number().int().min(1).max(5).optional(),
    notes: z.string().trim().max(1000).optional(),
  }).strict()
  ```
- **`StudySessionDTO`**: `{ id, mode, status, subjectId, topicId, planBlockId, startedAt, endedAt, plannedMinutes, actualDurationSeconds, pausedDurationSeconds, focusScore, notes, createdAt, updatedAt }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (`ACTIVE_SESSION_ALREADY_EXISTS`), `422 UNPROCESSABLE_ENTITY` (`ENDED_BEFORE_STARTED`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 8: Google Calendar Integration (`/integrations/google-calendar`)
Rate-limit tier: `TIER_UPLOAD_SYNC` for `/sync`, `TIER_CALLBACK` for `/callback`, `TIER_STANDARD` for others.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/integrations/google-calendar/connect` | Bearer JWT | Initiate OAuth 2.0 flow and return signed state + consent URL |
| `GET` | `/integrations/google-calendar/callback` | Public (Signed OAuth State) | Handle Google OAuth callback, encrypt & store tokens |
| `POST` | `/integrations/google-calendar/sync` | Bearer JWT | Trigger incremental two-way/pull calendar sync job |
| `DELETE` | `/integrations/google-calendar/disconnect` | Bearer JWT | Revoke Google tokens and disconnect integration |
| `GET` | `/integrations/google-calendar/events` | Bearer JWT | List cached/synced calendar events for conflict detection |

#### Schemas & DTOs
- **`POST /integrations/google-calendar/connect` Body**: `z.object({ redirectUri: z.string().url().optional() }).strict()`
  - **Response (`200 OK`)**: `{ authorizationUrl: string, stateExpiresAt: string }`
- **`GET /integrations/google-calendar/callback` Query**: `z.object({ code: z.string().min(1), state: z.string().min(1), error: z.string().optional() }).strict()`
  - **Response (`200 OK` or `302 Redirect` to mobile deep link)**: `{ connected: true, calendarEmail: string }`
- **`POST /integrations/google-calendar/sync` Body**: `z.object({ fullResync: z.boolean().default(false) }).strict()`
  - **Response (`202 Accepted`)**: `{ syncJobId: string, status: "queued" }`
- **`DELETE /integrations/google-calendar/disconnect`**: **Response (`204 No Content`)**
- **`GET /integrations/google-calendar/events` Query**: `z.object({ from: IsoDateTimeSchema, to: IsoDateTimeSchema, page: PaginationPageSchema, limit: PaginationLimitSchema }).strict()`
  - **Response (`200 OK`)**: `Array<{ id, externalEventId, title, startAt, endAt, isAllDay, busyStatus: "busy" | "free", source: "google" | "studyflow" }>`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` (`INTEGRATION_NOT_CONNECTED`), `409 CONFLICT` (`SYNC_ALREADY_IN_PROGRESS`), `422 UNPROCESSABLE_ENTITY` (`OAUTH_STATE_INVALID`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 9: Notifications & Device Tokens (`/notifications`, `/device-tokens`)
Rate-limit tier: `TIER_STANDARD`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/notifications/preferences` | Bearer JWT | Get push & email notification settings |
| `PATCH` | `/notifications/preferences` | Bearer JWT | Update reminder channels and quiet hours |
| `POST` | `/device-tokens` | Bearer JWT | Register/refresh Expo push token for current device |
| `DELETE` | `/device-tokens/:token` | Bearer JWT | Unregister push token on logout/disable |
| `GET` | `/notifications` | Bearer JWT | List in-app notification feed (cursor-paginated) |
| `PATCH` | `/notifications/:id/read` | Bearer JWT | Mark notification as read |

#### Schemas & DTOs
- **`PATCH /notifications/preferences` Body**:
  ```ts
  z.object({
    pushEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    studyReminders: z.boolean().optional(),
    taskDeadlineReminders: z.boolean().optional(),
    weeklyReportDigest: z.boolean().optional(),
    quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(), // HH:mm
    quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  }).strict()
  ```
- **`POST /device-tokens` Body**:
  `z.object({ token: z.string().min(10).max(256), platform: z.enum(["ios", "android"]), deviceName: z.string().max(80).optional() }).strict()`
  - **Response (`201 Created`)**: `{ id, token, platform, updatedAt }`
- **`GET /notifications` Query**: `z.object({ unreadOnly: z.coerce.boolean().optional(), cursor: z.string().optional(), limit: PaginationLimitSchema }).strict()`
  - **Response (`200 OK`)**: `Array<{ id, type, title, body, deepLink: string | null, readAt: string | null, createdAt: string }>`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `429 RATE_LIMIT_EXCEEDED`.

---

### Module 10: AI Study Tutor (`/tutor`)
Rate-limit tier: `TIER_AI_COMPUTE` for sending messages; `TIER_STANDARD` for listing/reading.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/tutor/conversations` | Bearer JWT | List AI tutor chat sessions |
| `POST` | `/tutor/conversations` | Bearer JWT | Create a new tutor conversation scoped to subject/topic/note |
| `GET` | `/tutor/conversations/:id` | Bearer JWT | Get conversation metadata |
| `DELETE` | `/tutor/conversations/:id` | Bearer JWT | Delete conversation history |
| `GET` | `/tutor/conversations/:id/messages` | Bearer JWT | List messages in conversation (cursor-paginated) |
| `POST` | `/tutor/conversations/:id/messages` | Bearer JWT | Send student prompt and receive grounded AI tutor response |

#### Schemas & DTOs
- **`POST /tutor/conversations` Body**:
  `z.object({ title: z.string().trim().min(1).max(120).optional(), subjectId: ObjectIdSchema.optional(), topicId: ObjectIdSchema.optional(), noteIds: z.array(ObjectIdSchema).max(5).optional() }).strict()`
- **`POST /tutor/conversations/:id/messages` Body**:
  ```ts
  z.object({
    content: z.string().trim().min(1).max(4000),
    mode: z.enum(["explain", "socratic", "hint", "summarize"]).default("explain"),
    useRagContext: z.boolean().default(true),
  }).strict()
  ```
- **Response (`201 Created`)**:
  ```ts
  {
    userMessage: TutorMessageDTO;
    assistantMessage: TutorMessageDTO & {
      citations: Array<{ noteId: string; noteTitle: string; pageOrSection: string | null; excerpt: string }>;
      suggestedFollowUps: string[];
    };
  }
  ```
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 UNPROCESSABLE_ENTITY` (`SAFETY_POLICY_BLOCK`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 11: AI Quiz Engine & Attempts (`/quizzes`, `/quiz-attempts`)
Rate-limit tier: `TIER_AI_COMPUTE` for `/quizzes/generate` and `/quiz-attempts/:id/submit` (AI-graded theoretical/code); `TIER_STANDARD` for reads.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/quizzes` | Bearer JWT | List student's generated quizzes |
| `POST` | `/quizzes/generate` | Bearer JWT | Generate multi-format AI quiz (MCQ, multi-select, theory, numerical, code) |
| `GET` | `/quizzes/:id` | Bearer JWT | Fetch quiz questions (without answer keys for active attempt) |
| `POST` | `/quizzes/:id/attempts` | Bearer JWT | Start a new quiz attempt |
| `POST` | `/quiz-attempts/:id/submit` | Bearer JWT | Submit answers for deterministic + AI evaluation (idempotent) |
| `GET` | `/quiz-attempts/:id` | Bearer JWT | Get graded attempt results, per-question feedback, and mastery delta |

#### Schemas & DTOs
- **`POST /quizzes/generate` Body**:
  ```ts
  z.object({
    subjectId: ObjectIdSchema,
    topicIds: z.array(ObjectIdSchema).min(1).max(10),
    noteIds: z.array(ObjectIdSchema).max(5).optional(),
    questionCount: z.number().int().min(3).max(30).default(10),
    difficulty: z.enum(["easy", "medium", "hard", "adaptive"]).default("adaptive"),
    formats: z.array(z.enum(["mcq", "multi_select", "theoretical", "numerical", "programming", "debugging", "case_study"])).min(1),
  }).strict()
  ```
- **Response (`201 Created` or `202 Accepted`)**: `QuizDTO` (`{ id, title, subjectId, topicIds, status: "ready" | "generating", questionCount, questions: QuizQuestionPublicDTO[] }`)
- **`POST /quiz-attempts/:id/submit` Body**:
  ```ts
  z.object({
    answers: z.array(z.object({
      questionId: z.string().min(1),
      selectedOptionIds: z.array(z.string()).optional(), // mcq / multi_select
      textAnswer: z.string().max(8000).optional(),       // theoretical / case_study
      numericValue: z.string().max(64).optional(),       // numerical (supports sci notation + unit)
      codeSubmission: z.object({ language: z.string(), source: z.string().max(20000) }).optional(),
    }).strict()).min(1),
    timeSpentSeconds: z.number().int().min(1).max(14400),
  }).strict()
  ```
- **Response (`200 OK`)**: `QuizAttemptResultDTO` (`{ id, quizId, status: "graded", scorePercentage, earnedPoints, maxPoints, questionResults: Array<{ questionId, isCorrect, earnedPoints, maxPoints, feedback, correctAnswer }>, masteryUpdates: Array<{ topicId, previousScore, newScore }> }`)
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (`ATTEMPT_ALREADY_SUBMITTED`), `422 UNPROCESSABLE_ENTITY`, `429 RATE_LIMIT_EXCEEDED`.

---

### Module 12: Flashcards (`/flashcards`)
Rate-limit tier: `TIER_STANDARD`. `POST /flashcards/:id/review` supports `Idempotency-Key` for offline queue sync.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/flashcards` | Bearer JWT | List/filter flashcards by subject/topic |
| `POST` | `/flashcards` | Bearer JWT | Create a flashcard (manual or from note/quiz) |
| `GET` | `/flashcards/due` | Bearer JWT | Fetch due flashcards for SM-2/FSRS review queue |
| `PATCH` | `/flashcards/:id` | Bearer JWT | Edit flashcard front/back/tags |
| `DELETE` | `/flashcards/:id` | Bearer JWT | Delete a flashcard |
| `POST` | `/flashcards/:id/review` | Bearer JWT | Submit spaced-repetition rating (`1-4`) and recompute next due date (idempotent) |

#### Schemas & DTOs
- **`POST /flashcards` Body**: `z.object({ subjectId: ObjectIdSchema, topicId: ObjectIdSchema.optional(), front: z.string().trim().min(1).max(2000), back: z.string().trim().min(1).max(4000), tags: z.array(z.string().trim().max(32)).max(10).default([]) }).strict()`
- **`GET /flashcards/due` Query**: `z.object({ subjectId: ObjectIdSchema.optional(), topicId: ObjectIdSchema.optional(), limit: PaginationLimitSchema }).strict()`
- **`POST /flashcards/:id/review` Body**:
  `z.object({ rating: z.enum(["again", "hard", "good", "easy"]), responseTimeMs: z.number().int().min(100).max(300000).optional(), reviewedAt: IsoDateTimeSchema.optional() }).strict()`
- **`FlashcardDTO`**: `{ id, subjectId, topicId, front, back, tags, scheduling: { intervalDays, easeFactor, repetitions, nextReviewAt, lastReviewedAt }, createdAt, updatedAt }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `429 RATE_LIMIT_EXCEEDED`.

---

### Module 13: Notes & Learning Materials (`/notes`)
Rate-limit tier: `TIER_UPLOAD_SYNC` for `/upload`; `TIER_STANDARD` for others.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/notes` | Bearer JWT | List student notes & uploaded materials |
| `POST` | `/notes` | Bearer JWT | Create a text/markdown note or initialize material metadata |
| `GET` | `/notes/:id` | Bearer JWT | Get note content and attachment metadata |
| `PATCH` | `/notes/:id` | Bearer JWT | Update note title, body, or subject/topic links |
| `DELETE` | `/notes/:id` | Bearer JWT | Delete note, file object, and vector embeddings |
| `POST` | `/notes/:id/upload` | Bearer JWT | Upload PDF/image attachment and queue RAG ingestion |
| `GET` | `/notes/:id/status` | Bearer JWT | Poll ingestion/embedding pipeline status |

#### Schemas & DTOs
- **`GET /notes` Query**: `z.object({ subjectId: ObjectIdSchema.optional(), topicId: ObjectIdSchema.optional(), search: z.string().trim().max(80).optional(), page: PaginationPageSchema, limit: PaginationLimitSchema }).strict()`
- **`POST /notes` Body**: `z.object({ title: z.string().trim().min(1).max(160), contentMarkdown: z.string().max(100000).default(""), subjectId: ObjectIdSchema.optional(), topicId: ObjectIdSchema.optional() }).strict()`
- **`POST /notes/:id/upload`**: `multipart/form-data` (`file`: PDF/PNG/JPEG, max 25 MB) -> **Response (`202 Accepted`)**: `{ noteId: string, ingestionStatus: "queued", fileName: string, sizeBytes: number }`
- **`GET /notes/:id/status` Response (`200 OK`)**: `{ noteId: string, ingestionStatus: "none" | "queued" | "processing" | "indexed" | "failed", chunkCount: number, errorMessage: string | null, updatedAt: string }`
- **Errors**: `400 VALIDATION_ERROR` (`UNSUPPORTED_FILE_TYPE` | `FILE_TOO_LARGE`), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `429 RATE_LIMIT_EXCEEDED`.

---

### Module 14: Topic Mastery (`/mastery`)
Rate-limit tier: `TIER_STANDARD`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/mastery` | Bearer JWT | List topic mastery scores (filterable by subject) |
| `GET` | `/mastery/weak-areas` | Bearer JWT | Get prioritized weak topics requiring revision |
| `GET` | `/mastery/:topicId` | Bearer JWT | Get detailed mastery breakdown for a topic |

#### Schemas & DTOs
- **`GET /mastery` Query**: `z.object({ subjectId: ObjectIdSchema.optional(), minScore: z.coerce.number().min(0).max(100).optional(), maxScore: z.coerce.number().min(0).max(100).optional(), page: PaginationPageSchema, limit: PaginationLimitSchema }).strict()`
- **`GET /mastery/weak-areas` Query**: `z.object({ subjectId: ObjectIdSchema.optional(), threshold: z.coerce.number().min(0).max(100).default(65), limit: PaginationLimitSchema }).strict()`
- **`TopicMasteryDTO`**: `{ topicId, topicTitle, subjectId, masteryScore: number, confidence: number, decayedAt: string, signals: { quizAccuracy: number, flashcardRetention: number, studyMinutes: number }, recommendedAction: "quiz" | "flashcards" | "review_notes" }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `429 RATE_LIMIT_EXCEEDED`.

---

### Module 15: Progress Analytics (`/analytics`)
Rate-limit tier: `TIER_STANDARD`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/analytics/overview` | Bearer JWT | Study time, velocity, quiz accuracy, and subject breakdown for a date range |
| `GET` | `/analytics/streaks` | Bearer JWT | Consistency streaks and daily heatmap calendar data |
| `GET` | `/analytics/subjects` | Bearer JWT | Per-subject time allocation vs. mastery trend |

#### Schemas & DTOs
- **`GET /analytics/overview` Query**: `z.object({ range: z.enum(["7d", "30d", "90d", "custom"]).default("7d"), from: IsoDateSchema.optional(), to: IsoDateSchema.optional(), subjectId: ObjectIdSchema.optional() }).strict()`
- **Response (`200 OK`)**: `{ totalStudyMinutes, averageDailyMinutes, sessionsCompleted, tasksCompleted, flashcardsReviewed, averageQuizScore, dailyBreakdown: Array<{ date, minutes }>, subjectBreakdown: Array<{ subjectId, subjectName, minutes, percentage }> }`
- **`GET /analytics/streaks` Query**: `z.object({ months: z.coerce.number().int().min(1).max(12).default(3) }).strict()`
- **Response (`200 OK`)**: `{ currentStreakDays, longestStreakDays, activeDaysCount, heatmap: Array<{ date: string, minutes: number, goalMet: boolean }> }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `422 UNPROCESSABLE_ENTITY` (`INVALID_DATE_RANGE`), `429 RATE_LIMIT_EXCEEDED`.

---

### Module 16: Weekly AI Reports (`/reports`)
Rate-limit tier: `TIER_AI_COMPUTE` for `/generate`; `TIER_STANDARD` for reads.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/reports/weekly` | Bearer JWT | List generated weekly AI progress reports (paginated) |
| `GET` | `/reports/weekly/:id` | Bearer JWT | Get full weekly report with deterministic metrics + AI insights |
| `POST` | `/reports/weekly/generate` | Bearer JWT | Trigger on-demand weekly report generation (queued) |

#### Schemas & DTOs
- **`GET /reports/weekly` Query**: `z.object({ page: PaginationPageSchema, limit: PaginationLimitSchema }).strict()`
- **`POST /reports/weekly/generate` Body**: `z.object({ weekStartDate: IsoDateSchema.optional() }).strict()` -> **Response (`202 Accepted`)**: `{ reportId: string, status: "generating" }`
- **`WeeklyReportDTO`**: `{ id, weekStartDate, weekEndDate, status: "generating" | "ready" | "failed", metrics: { totalMinutes, tasksCompleted, quizzesTaken, averageQuizScore, streakDays }, aiInsights: { summary: string, wins: string[], bottlenecks: string[], nextWeekActionItems: string[] }, createdAt }`
- **Errors**: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (`REPORT_ALREADY_GENERATING`), `429 RATE_LIMIT_EXCEEDED`.
