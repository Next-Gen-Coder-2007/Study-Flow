# C. Database Specification — MongoDB & Mongoose

> **Owner**: Database Engineer  
> **Status**: Phase 1 Specification (Baseline)  
> **Scope**: All 16 StudyFlow domain modules across 24 MongoDB collections  
> **Related Docs**: [Tech Stack Decisions](../architecture/tech-stack-decisions.md), [Agent Ecosystem](../architecture/agent-ecosystem.md)

---

## 1. Global Database Standards & Conventions

1. **Mongoose Configuration**:
   - `strict: true` and `strictQuery: true` enabled globally to reject undeclared fields and prevent NoSQL operator injection on unindexed paths.
   - `timestamps: true` on all collections (`createdAt: Date`, `updatedAt: Date`, UTC ISO-8601).
   - Read-only queries MUST use `.lean<T>()` to avoid Mongoose document hydration overhead.
   - Optimistic concurrency (`optimisticConcurrency: true` using `__v`) enabled on concurrent-mutation collections: `study_plans`, `study_blocks`, `flashcards`, `topic_masteries`, `academic_tasks`.
2. **Tenant Isolation (`userId`)**:
   - Every user-owned collection includes `userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true }`.
   - Every user-scoped compound index MUST lead with `userId: 1` (ESR rule: Equality on `userId` first).
   - Repository methods MUST accept `userId` as an explicit parameter and include it in every filter predicate.
3. **Sensitive Field Protection**:
   - Secrets, password hashes, token hashes, and encrypted OAuth tokens MUST set `select: false` at the schema level.
   - OAuth tokens (`accessTokenEncrypted`, `refreshTokenEncrypted`) use **AES-256-GCM** envelope encryption at the application layer before persistence: `{ iv, authTag, ciphertext, keyVersion }`.
4. **Unbounded Array Prevention**:
   - Never embed unbounded growing arrays (sessions, messages, review logs, chunks, quiz attempts) inside parent documents. Reference them via foreign keys (`userId`, `subjectId`, `noteId`, `conversationId`, `flashcardId`).
5. **Index Design (ESR Rule)**:
   - Compound indexes follow **E**quality → **S**ort → **R**ange order to eliminate in-memory sorts (`SORT` stages) and collection scans (`COLLSCAN`).

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "has"
    USERS ||--o{ SUBJECTS : "owns"
    USERS ||--o{ ACADEMIC_TASKS : "owns"
    USERS ||--o{ STUDY_GOALS : "sets"
    USERS ||--o{ STUDY_PLANS : "owns"
    USERS ||--o{ STUDY_SESSIONS : "logs"
    USERS ||--o| CALENDAR_INTEGRATIONS : "connects"
    USERS ||--o| NOTIFICATION_PREFERENCES : "configures"
    USERS ||--o{ NOTIFICATION_LOGS : "receives"
    USERS ||--o{ TUTOR_CONVERSATIONS : "starts"
    USERS ||--o{ QUIZZES : "generates"
    USERS ||--o{ QUIZ_ATTEMPTS : "submits"
    USERS ||--o{ FLASHCARDS : "reviews"
    USERS ||--o{ NOTES : "creates"
    USERS ||--o{ TOPIC_MASTERIES : "tracks"
    USERS ||--o{ WEEKLY_REPORTS : "receives"

    SUBJECTS ||--o{ CHAPTERS : "contains"
    CHAPTERS ||--o{ TOPICS : "contains"
    TOPICS ||--o{ ACADEMIC_TASKS : "linked to"
    TOPICS ||--o{ FLASHCARDS : "tagged with"
    TOPICS ||--o{ QUIZZES : "assesses"
    TOPICS ||--o| TOPIC_MASTERIES : "measured by"

    STUDY_PLANS ||--o{ STUDY_BLOCKS : "schedules"
    CALENDAR_INTEGRATIONS ||--o{ CALENDAR_EVENTS_CACHE : "caches"
    TUTOR_CONVERSATIONS ||--o{ TUTOR_MESSAGES : "contains"
    QUIZZES ||--o{ QUIZ_ATTEMPTS : "attempted in"
    FLASHCARDS ||--o{ FLASHCARD_REVIEWS : "logged in"
    NOTES ||--o{ NOTE_CHUNKS : "chunked into"
```

---

## 3. Collection Specifications (All 16 Modules / 24 Collections)

### Module 1: Users & RefreshTokens (Auth & Profile)

#### 1.1 `users` (Model: `User`)
Root tenant entity storing identity, academic profile, and study preferences.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | Tenant root ID |
| `email` | `string` (`String`) | `required: true`, `lowercase: true`, `trim: true` | Unique partial index |
| `passwordHash` | `string` (`String`) | `select: false` | Argon2id / bcrypt hash; optional for OAuth-only |
| `authProviders` | `Array<{ provider: 'local' \| 'google', providerId: string }>` | `default: []` | Bounded (max 2 providers) |
| `role` | `'student' \| 'admin'` | `enum`, `default: 'student'` | RBAC role |
| `profile` | `{ fullName: string, avatarUrl?: string, institution?: string, academicLevel?: string, timezone: string }` | `fullName` required (`maxlength: 120`), `timezone` default `'UTC'` | Embedded 1:1 bounded object |
| `studyPreferences` | `{ dailyGoalMinutes: number, preferredSessionMinutes: number, defaultBreakMinutes: number, theme: 'light' \| 'dark' \| 'system' }` | `dailyGoalMinutes` min 15 max 720 (default 120) | Embedded 1:1 |
| `onboardingCompleted` | `boolean` | `default: false` | Onboarding gate |
| `emailVerifiedAt` | `Date \| null` | `default: null` | Verification timestamp |
| `lastLoginAt` | `Date \| null` | `default: null` | Audit field |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete marker |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

- **Embedding vs. Referencing**: `profile` and `studyPreferences` are strictly 1:1 bounded subdocuments, so embedding avoids extra joins on every authenticated request. Sessions, tokens, and subjects are referenced.
- **Indexes**:
  - `{ email: 1 }` — `unique: true`, `partialFilterExpression: { deletedAt: null }` (login & registration lookup).
  - `{ 'authProviders.provider': 1, 'authProviders.providerId': 1 }` — `sparse: true` (OAuth lookup).
- **Security & Cascade**: `passwordHash` has `select: false`. Soft-delete sets `deletedAt` and anonymizes PII after 30-day grace window via BullMQ purge job.

#### 1.2 `refresh_tokens` (Model: `RefreshToken`)
Rotating refresh token store supporting token-family revocation on reuse detection.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `tokenHash` | `string` (`String`) | `required: true`, `select: false` | SHA-256 hash of opaque token |
| `familyId` | `string` (`String`) | `required: true` | Rotation family UUID |
| `deviceInfo` | `{ platform?: string, deviceName?: string, ipAddress?: string }` | Bounded | Session audit |
| `expiresAt` | `Date` | `required: true` | TTL target |
| `revokedAt` | `Date \| null` | `default: null` | Set on logout or reuse |
| `replacedByTokenId` | `Types.ObjectId \| null` | `ref: 'RefreshToken'`, `default: null` | Rotation chain |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Embedding vs. Referencing**: Referenced collection because users accumulate multiple devices and rotated tokens over time, and TTL expiration is handled natively per document.
- **Indexes**:
  - `{ tokenHash: 1 }` — `unique: true` (O(1) refresh verification).
  - `{ userId: 1, familyId: 1, revokedAt: 1 }` — (family-wide revocation on theft detection).
  - `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (MongoDB TTL auto-cleanup).

---

### Module 2: Subjects, Chapters, Topics

#### 2.1 `subjects` (Model: `Subject`)
Top-level academic course or subject owned by a student.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `name` | `string` (`String`) | `required: true`, `trim: true`, `maxlength: 100` | e.g., "Data Structures" |
| `code` | `string` (`String`) | `trim: true`, `maxlength: 20` | Optional course code |
| `colorHex` | `string` (`String`) | `required: true`, `match: /^#[0-9A-Fa-f]{6}$/` | UI badge color |
| `icon` | `string` (`String`) | `default: 'book'` | Icon token |
| `targetWeeklyMinutes` | `number` | `min: 0`, `max: 4200`, `default: 180` | Planner weighting |
| `examDate` | `Date \| null` | `default: null` | Priority boost |
| `isArchived` | `boolean` | `default: false` | Soft-archive |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Embedding vs. Referencing**: Chapters and Topics are referenced (not embedded) because quizzes, flashcards, notes, sessions, and `TopicMastery` reference `topicId` and `chapterId` directly by ObjectId.
- **Indexes**:
  - `{ userId: 1, isArchived: 1, deletedAt: 1, name: 1 }` — (subject list screen).
  - `{ userId: 1, examDate: 1 }` — `partialFilterExpression: { deletedAt: null, isArchived: false }` (upcoming exams).

#### 2.2 `chapters` (Model: `Chapter`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId` | `ref: 'Subject'`, `required: true` | Parent subject |
| `title` | `string` (`String`) | `required: true`, `trim: true`, `maxlength: 140` | |
| `orderIndex` | `number` | `required: true`, `min: 0` | Display/syllabus order |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, subjectId: 1, deletedAt: 1, orderIndex: 1 }` — (ordered syllabus tree).

#### 2.3 `topics` (Model: `Topic`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId` | `ref: 'Subject'`, `required: true` | Denormalized for fast subject-level queries |
| `chapterId` | `Types.ObjectId` | `ref: 'Chapter'`, `required: true` | Parent chapter |
| `title` | `string` (`String`) | `required: true`, `trim: true`, `maxlength: 160` | |
| `difficulty` | `'beginner' \| 'intermediate' \| 'advanced'` | `enum`, `default: 'intermediate'` | Used by quiz/planner |
| `estimatedMinutes` | `number` | `min: 5`, `max: 600`, `default: 45` | Planner sizing |
| `orderIndex` | `number` | `required: true`, `min: 0` | |
| `isCompleted` | `boolean` | `default: false` | Syllabus progress |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, chapterId: 1, deletedAt: 1, orderIndex: 1 }` — (chapter topics list).
  - `{ userId: 1, subjectId: 1, isCompleted: 1 }` — (subject completion % aggregation).

---

### Module 3: AcademicTasks & StudyGoals (Daily/Weekly)

#### 3.1 `academic_tasks` (Model: `AcademicTask`)
Assignments, readings, problem sets, and revision tasks with deadlines and priority.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId \| null` | `ref: 'Subject'`, `default: null` | Optional subject link |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | Optional topic link |
| `title` | `string` (`String`) | `required: true`, `trim: true`, `maxlength: 200` | |
| `description` | `string` (`String`) | `maxlength: 2000`, `default: ''` | |
| `taskType` | `'assignment' \| 'exam_prep' \| 'reading' \| 'practice' \| 'project' \| 'other'` | `enum`, `default: 'assignment'` | |
| `priority` | `'low' \| 'medium' \| 'high' \| 'urgent'` | `enum`, `default: 'medium'` | |
| `status` | `'todo' \| 'in_progress' \| 'completed' \| 'cancelled'` | `enum`, `default: 'todo'` | |
| `dueAt` | `Date \| null` | `default: null` | Deadline |
| `estimatedMinutes` | `number` | `min: 5`, `max: 1200`, `default: 30` | |
| `completedAt` | `Date \| null` | `default: null` | |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Embedding vs. Referencing**: Standalone referenced collection so tasks can be queried across subjects by `dueAt` and `status` without scanning `subjects`.
- **Indexes**:
  - `{ userId: 1, status: 1, dueAt: 1 }` — `partialFilterExpression: { deletedAt: null }` (active tasks sorted by deadline).
  - `{ userId: 1, subjectId: 1, status: 1, dueAt: 1 }` — (subject task board).

#### 3.2 `study_goals` (Model: `StudyGoal`)
Daily and weekly quantitative study targets (minutes, sessions, or flashcards).

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId \| null` | `ref: 'Subject'`, `default: null` | Null = overall goal |
| `periodType` | `'daily' \| 'weekly'` | `enum`, `required: true` | |
| `metric` | `'study_minutes' \| 'sessions_count' \| 'flashcards_reviewed' \| 'quizzes_completed'` | `enum`, `required: true` | |
| `targetValue` | `number` | `required: true`, `min: 1` | |
| `currentValue` | `number` | `default: 0`, `min: 0` | Updated atomically via `$inc` |
| `periodStart` | `Date` | `required: true` | UTC start of day/week |
| `periodEnd` | `Date` | `required: true` | UTC end of day/week |
| `achievedAt` | `Date \| null` | `default: null` | |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, periodType: 1, periodStart: -1, subjectId: 1, metric: 1 }` — `unique: true` (prevents duplicate goals for the same period/metric/subject).

---

### Module 4: StudyPlans & StudyBlocks (Planner)

#### 4.1 `study_plans` (Model: `StudyPlan`)
AI-generated or user-edited daily/weekly study plan metadata and approval state.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `title` | `string` (`String`) | `required: true`, `maxlength: 140` | |
| `planType` | `'daily' \| 'weekly'` | `enum`, `required: true` | |
| `startDate` | `Date` | `required: true` | Plan window start |
| `endDate` | `Date` | `required: true` | Plan window end |
| `status` | `'draft_proposal' \| 'active' \| 'superseded' \| 'completed'` | `enum`, `default: 'draft_proposal'` | Approval gate state |
| `generatedBy` | `'user' \| 'ai_planner'` | `enum`, `required: true` | |
| `generationRationale` | `string` (`String`) | `maxlength: 1500`, `default: ''` | AI summary |
| `approvedAt` | `Date \| null` | `default: null` | Explicit user approval |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | `optimisticConcurrency: true` |

- **Embedding vs. Referencing**: `StudyBlocks` are stored in a separate `study_blocks` collection rather than embedded so calendar conflict detection, time-range queries (`startTime`–`endTime`), and individual block status updates (`missed`, `completed`, `rescheduled`) use targeted indexes without rewriting the whole plan document.
- **Indexes**:
  - `{ userId: 1, status: 1, startDate: -1 }` — (active/draft plans lookup).

#### 4.2 `study_blocks` (Model: `StudyBlock`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `planId` | `Types.ObjectId` | `ref: 'StudyPlan'`, `required: true` | Parent plan |
| `subjectId` | `Types.ObjectId \| null` | `ref: 'Subject'`, `default: null` | |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | |
| `taskId` | `Types.ObjectId \| null` | `ref: 'AcademicTask'`, `default: null` | |
| `title` | `string` (`String`) | `required: true`, `maxlength: 160` | |
| `blockType` | `'deep_study' \| 'flashcard_review' \| 'quiz_practice' \| 'break'` | `enum`, `default: 'deep_study'` | |
| `startTime` | `Date` | `required: true` | UTC |
| `endTime` | `Date` | `required: true` | UTC (`endTime > startTime`) |
| `status` | `'scheduled' \| 'in_progress' \| 'completed' \| 'missed' \| 'rescheduled'` | `enum`, `default: 'scheduled'` | |
| `googleCalendarEventId` | `string \| null` | `default: null` | Linked external event |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | `optimisticConcurrency: true` |

- **Indexes**:
  - `{ userId: 1, startTime: 1, endTime: 1 }` — (daily/weekly calendar view & conflict detection).
  - `{ userId: 1, planId: 1, startTime: 1 }` — (fetch all blocks for a plan).
  - `{ userId: 1, status: 1, endTime: 1 }` — (detect missed blocks for rescheduling proposals).

---

### Module 5: StudySessions (Focus Room & Timer)

#### 5.1 `study_sessions` (Model: `StudySession`)
Immutable-style log of focus timer / Pomodoro sessions with offline-sync idempotency.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `idempotencyKey` | `string` (`String`) | `required: true`, `immutable: true` | Client UUID v4 for offline reconciliation |
| `subjectId` | `Types.ObjectId \| null` | `ref: 'Subject'`, `default: null` | |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | |
| `studyBlockId` | `Types.ObjectId \| null` | `ref: 'StudyBlock'`, `default: null` | Optional planner link |
| `mode` | `'pomodoro' \| 'free_timer' \| 'stopwatch'` | `enum`, `required: true` | |
| `pomodoroConfig` | `{ focusMinutes: number, breakMinutes: number, completedCycles: number } \| null` | Bounded embedded config | Null if not Pomodoro |
| `startedAt` | `Date` | `required: true` | Client-recorded start |
| `endedAt` | `Date \| null` | `default: null` | Null while active |
| `durationSeconds` | `number` | `required: true`, `min: 0`, `max: 86400` | Net active focus seconds |
| `pausedSeconds` | `number` | `default: 0`, `min: 0` | Total paused time |
| `status` | `'active' \| 'paused' \| 'completed' \| 'abandoned'` | `enum`, `default: 'active'` | |
| `focusRating` | `number \| null` | `min: 1`, `max: 5`, `default: null` | Self-reported rating |
| `notes` | `string` (`String`) | `maxlength: 1000`, `default: ''` | Session reflection |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Embedding vs. Referencing**: `pomodoroConfig` is a small 3-field bounded subdocument, ideal for embedding. Sessions are referenced from `users` and `subjects` because a student logs hundreds/thousands of sessions.
- **Idempotency**: Unique compound index `{ userId: 1, idempotencyKey: 1 }` guarantees offline timer retries never create duplicate study sessions.
- **Indexes**:
  - `{ userId: 1, idempotencyKey: 1 }` — `unique: true` (idempotent offline sync).
  - `{ userId: 1, startedAt: -1 }` — (study history feed & streak aggregation).
  - `{ userId: 1, subjectId: 1, startedAt: -1 }` — (subject-filtered analytics).

---

### Module 6: CalendarIntegrations & CalendarEventsCache (Google Calendar)

#### 6.1 `calendar_integrations` (Model: `CalendarIntegration`)
Stores OAuth 2.0 connection state and encrypted credentials for Google Calendar.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `provider` | `'google'` | `enum`, `default: 'google'` | |
| `externalAccountEmail` | `string` (`String`) | `required: true` | Connected Google email |
| `primaryCalendarId` | `string` (`String`) | `default: 'primary'` | |
| `accessTokenEncrypted` | `string` (`String`) | `required: true`, `select: false` | AES-256-GCM envelope |
| `refreshTokenEncrypted` | `string` (`String`) | `required: true`, `select: false` | AES-256-GCM envelope |
| `tokenExpiresAt` | `Date` | `required: true` | Proactive refresh check |
| `scopes` | `string[]` | `required: true` | Granted OAuth scopes |
| `syncToken` | `string \| null` | `default: null`, `select: false` | Google incremental sync token |
| `syncStatus` | `'connected' \| 'syncing' \| 'error' \| 'revoked'` | `enum`, `default: 'connected'` | |
| `lastSyncedAt` | `Date \| null` | `default: null` | |
| `lastErrorMessage` | `string \| null` | `default: null`, `maxlength: 500` | Sanitized error |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Security**: `accessTokenEncrypted`, `refreshTokenEncrypted`, and `syncToken` all have `select: false` and are encrypted with AES-256-GCM. Never returned in API responses.
- **Indexes**:
  - `{ userId: 1, provider: 1 }` — `unique: true` (one Google Calendar integration per user).

#### 6.2 `calendar_events_cache` (Model: `CalendarEventsCache`)
Short-lived local cache of external Google Calendar events for conflict detection without hitting Google API on every planner render.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `integrationId` | `Types.ObjectId` | `ref: 'CalendarIntegration'`, `required: true` | |
| `externalEventId` | `string` (`String`) | `required: true` | Google Event ID |
| `calendarId` | `string` (`String`) | `required: true` | |
| `title` | `string` (`String`) | `required: true`, `maxlength: 300` | |
| `startTime` | `Date` | `required: true` | UTC |
| `endTime` | `Date` | `required: true` | UTC |
| `isAllDay` | `boolean` | `default: false` | |
| `status` | `'confirmed' \| 'tentative' \| 'cancelled'` | `enum`, `default: 'confirmed'` | |
| `isStudyFlowManaged` | `boolean` | `default: false` | Prevents echo loops |
| `expiresAt` | `Date` | `required: true` | TTL eviction (e.g. +14 days) |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, externalEventId: 1 }` — `unique: true` (idempotent incremental upsert).
  - `{ userId: 1, startTime: 1, endTime: 1 }` — (conflict detection range query).
  - `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (TTL auto-cleanup).

---

### Module 7: NotificationPreferences & NotificationLogs

#### 7.1 `notification_preferences` (Model: `NotificationPreference`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `pushEnabled` | `boolean` | `default: true` | |
| `emailEnabled` | `boolean` | `default: true` | |
| `expoPushTokens` | `Array<{ token: string, platform: 'ios' \| 'android', updatedAt: Date }>` | `default: []` | Bounded (max 5 devices) |
| `quietHours` | `{ enabled: boolean, startHour: number, endHour: number }` | `startHour`/`endHour` 0..23 | |
| `channels` | `{ studyReminders: boolean, flashcardDue: boolean, weeklyReport: boolean, deadlineAlerts: boolean }` | All default `true` | Embedded toggles |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1 }` — `unique: true` (1:1 per user).

#### 7.2 `notification_logs` (Model: `NotificationLog`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `channel` | `'push' \| 'email'` | `enum`, `required: true` | |
| `category` | `'study_reminder' \| 'flashcard_due' \| 'weekly_report' \| 'deadline_alert'` | `enum`, `required: true` | |
| `idempotencyKey` | `string` (`String`) | `required: true` | Prevents duplicate BullMQ sends |
| `title` | `string` (`String`) | `required: true`, `maxlength: 200` | |
| `bodyPreview` | `string` (`String`) | `maxlength: 500` | No sensitive PII |
| `status` | `'queued' \| 'sent' \| 'failed' \| 'read'` | `enum`, `default: 'queued'` | |
| `sentAt` | `Date \| null` | `default: null` | |
| `readAt` | `Date \| null` | `default: null` | |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, idempotencyKey: 1 }` — `unique: true` (BullMQ job deduplication).
  - `{ userId: 1, createdAt: -1 }` — (in-app notification feed).
  - `{ createdAt: 1 }` — `expireAfterSeconds: 7776000` (90-day TTL retention).

---

### Module 8: TutorConversations & TutorMessages

#### 8.1 `tutor_conversations` (Model: `TutorConversation`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId \| null` | `ref: 'Subject'`, `default: null` | Scoped context |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | |
| `title` | `string` (`String`) | `required: true`, `maxlength: 160` | Auto-titled from first turn |
| `rollingSummary` | `string` (`String`) | `maxlength: 4000`, `default: ''` | Compressed memory for context budget |
| `messageCount` | `number` | `default: 0`, `min: 0` | |
| `lastMessageAt` | `Date` | `default: Date.now` | |
| `isArchived` | `boolean` | `default: false` | |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Embedding vs. Referencing**: Messages are stored in `tutor_messages` (referenced) because multi-turn conversations can exceed hundreds of turns and 16MB limits if embedded.
- **Indexes**:
  - `{ userId: 1, deletedAt: 1, isArchived: 1, lastMessageAt: -1 }` — (conversation list).

#### 8.2 `tutor_messages` (Model: `TutorMessage`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `conversationId` | `Types.ObjectId` | `ref: 'TutorConversation'`, `required: true` | Parent thread |
| `role` | `'user' \| 'assistant' \| 'system' \| 'tool'` | `enum`, `required: true` | |
| `content` | `string` (`String`) | `required: true`, `maxlength: 32000` | |
| `citations` | `Array<{ noteId: Types.ObjectId, noteTitle: string, chunkId: Types.ObjectId, score: number }>` | `default: []` | Bounded RAG citations |
| `toolCalls` | `Array<{ toolName: string, status: 'pending_approval' \| 'approved' \| 'executed' \| 'rejected', argsSummary: string }>` | `default: []` | Approval-gated tool audit |
| `tokenUsage` | `{ promptTokens: number, completionTokens: number } \| null` | `default: null` | Cost telemetry |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, conversationId: 1, createdAt: -1 }` — (sliding-window context load & paginated chat history).

---

### Module 9: Quizzes & QuizAttempts (7 Question Formats)

#### 9.1 `quizzes` (Model: `Quiz`)
Supports all **7 StudyFlow question formats**: `mcq`, `multi_select`, `theoretical`, `numerical`, `programming`, `debugging`, `case_study`.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId` | `ref: 'Subject'`, `required: true` | |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | |
| `title` | `string` (`String`) | `required: true`, `maxlength: 180` | |
| `difficulty` | `'beginner' \| 'intermediate' \| 'advanced' \| 'mixed'` | `enum`, `default: 'mixed'` | |
| `source` | `'ai_generated' \| 'note_derived' \| 'manual'` | `enum`, `required: true` | |
| `timeLimitSeconds` | `number \| null` | `min: 60`, `max: 10800`, `default: null` | |
| `questions` | `Array<QuizQuestionSubdoc>` | `required: true`, bounded (1..50 questions) | Embedded discriminated subdocs |
| `totalPoints` | `number` | `required: true`, `min: 1` | |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

**Embedded `QuizQuestionSubdoc` structure** (common fields + format-specific fields):
- Common: `questionId: string`, `format: 'mcq' | 'multi_select' | 'theoretical' | 'numerical' | 'programming' | 'debugging' | 'case_study'`, `prompt: string`, `points: number`, `explanation: string`, `topicId?: ObjectId`.
- `mcq`: `options: [{ id: string, text: string }]`, `correctOptionId: string` (`select: false` or stripped in student DTO).
- `multi_select`: `options: [{ id: string, text: string }]`, `correctOptionIds: string[]`.
- `theoretical`: `rubricCriteria: [{ criterion: string, maxPoints: number, keywords: string[] }]`, `modelAnswer: string`.
- `numerical`: `expectedValue: number`, `tolerance: number`, `toleranceType: 'absolute' | 'percentage'`, `unit?: string`, `significantFigures?: number`.
- `programming`: `language: string`, `starterCode: string`, `testCases: [{ input: string, expectedOutput: string, isHidden: boolean, weight: number }]`, `timeLimitMs: number`, `memoryLimitMb: number`.
- `debugging`: `language: string`, `buggyCode: string`, `errorContext: string`, `testCases: [...]`, `expectedRootCause: string`.
- `case_study`: `scenarioText: string`, `rubricCriteria: [...]`, `modelAnswer: string`.

- **Embedding vs. Referencing**: `questions` are embedded inside `Quiz` because a quiz is bounded (≤ 50 questions) and always loaded as a cohesive unit for taking or grading. `QuizAttempts` are referenced separately.
- **Indexes**:
  - `{ userId: 1, subjectId: 1, deletedAt: 1, createdAt: -1 }` — (subject quiz library).

#### 9.2 `quiz_attempts` (Model: `QuizAttempt`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `quizId` | `Types.ObjectId` | `ref: 'Quiz'`, `required: true` | |
| `subjectId` | `Types.ObjectId` | `ref: 'Subject'`, `required: true` | Denormalized for analytics |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | |
| `idempotencyKey` | `string` (`String`) | `required: true`, `immutable: true` | Prevents double-submission |
| `status` | `'in_progress' \| 'submitted' \| 'graded'` | `enum`, `default: 'in_progress'` | |
| `startedAt` | `Date` | `required: true` | |
| `submittedAt` | `Date \| null` | `default: null` | |
| `answers` | `Array<QuizAnswerSubdoc>` | `default: []` | Bounded to quiz question count |
| `totalScore` | `number` | `default: 0`, `min: 0` | |
| `maxScore` | `number` | `required: true`, `min: 1` | |
| `percentageScore` | `number` | `default: 0`, `min: 0`, `max: 100` | |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

`QuizAnswerSubdoc`: `{ questionId, format, selectedOptionId?, selectedOptionIds?, textResponse?, numericResponse?, submittedUnit?, submittedCode?, executionResults?, scoreAwarded, maxPoints, isCorrect, gradedBy: 'deterministic' | 'ai_rubric' | 'sandbox', feedback }`.

- **Indexes**:
  - `{ userId: 1, idempotencyKey: 1 }` — `unique: true` (submission idempotency).
  - `{ userId: 1, quizId: 1, createdAt: -1 }` — (attempt history per quiz).
  - `{ userId: 1, subjectId: 1, submittedAt: -1 }` — (score trend analytics).

---

### Module 10: Flashcards & FlashcardReviews (SM-2 / FSRS State)

#### 10.1 `flashcards` (Model: `Flashcard`)
Stores card content and current spaced-repetition scheduling state (SM-2 / FSRS compatible).

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId` | `ref: 'Subject'`, `required: true` | |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | |
| `front` | `string` (`String`) | `required: true`, `maxlength: 2000` | Question / prompt |
| `back` | `string` (`String`) | `required: true`, `maxlength: 4000` | Answer / explanation |
| `algorithm` | `'fsrs' \| 'sm2'` | `enum`, `default: 'fsrs'` | Scheduler algorithm |
| `srsState` | `{ state: 'new' \| 'learning' \| 'review' \| 'relearning', stability: number, difficulty: number, easeFactor: number, intervalDays: number, repetitions: number, lapses: number }` | Embedded 1:1 | `easeFactor` default 2.5 |
| `dueAt` | `Date` | `required: true`, `default: Date.now` | Next scheduled review |
| `lastReviewedAt` | `Date \| null` | `default: null` | |
| `isArchived` | `boolean` | `default: false` | |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | `optimisticConcurrency: true` |

- **Embedding vs. Referencing**: `srsState` is embedded 1:1 on `Flashcard` for atomic updates and single-query due-queue fetching. Historical review logs are referenced in `flashcard_reviews` to avoid unbounded growth.
- **Indexes (Critical Due-Queue ESR)**:
  - `{ userId: 1, isArchived: 1, deletedAt: 1, dueAt: 1 }` — (global due flashcards queue: Equality on `userId/isArchived/deletedAt`, Range on `dueAt <= now`).
  - `{ userId: 1, subjectId: 1, isArchived: 1, deletedAt: 1, dueAt: 1 }` — (subject-filtered due queue).
  - `{ userId: 1, topicId: 1, dueAt: 1 }` — (topic-filtered due queue).

#### 10.2 `flashcard_reviews` (Model: `FlashcardReview`)
Append-only audit log of every flashcard review for retention analytics and offline sync.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `flashcardId` | `Types.ObjectId` | `ref: 'Flashcard'`, `required: true` | |
| `subjectId` | `Types.ObjectId` | `ref: 'Subject'`, `required: true` | |
| `idempotencyKey` | `string` (`String`) | `required: true`, `immutable: true` | Offline review sync key |
| `rating` | `1 \| 2 \| 3 \| 4` | `enum: [1, 2, 3, 4]`, `required: true` | Again / Hard / Good / Easy |
| `elapsedMs` | `number` | `min: 0`, `max: 600000` | Recall latency |
| `scheduledDaysBefore` | `number` | `min: 0` | |
| `scheduledDaysAfter` | `number` | `min: 0` | |
| `reviewedAt` | `Date` | `required: true` | Client review timestamp |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, idempotencyKey: 1 }` — `unique: true` (offline review deduplication).
  - `{ userId: 1, reviewedAt: -1 }` — (daily review count & retention analytics).
  - `{ userId: 1, flashcardId: 1, reviewedAt: -1 }` — (per-card history).

---

### Module 11: Notes & NoteChunks (RAG Embeddings + Metadata)

#### 11.1 `notes` (Model: `Note`)

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId \| null` | `ref: 'Subject'`, `default: null` | |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | |
| `title` | `string` (`String`) | `required: true`, `trim: true`, `maxlength: 200` | |
| `contentMarkdown` | `string` (`String`) | `default: ''`, `maxlength: 200000` | Rich markdown note |
| `sourceType` | `'markdown' \| 'pdf_upload' \| 'ai_summary'` | `enum`, `default: 'markdown'` | |
| `attachments` | `Array<{ fileName: string, mimeType: string, storageKey: string, sizeBytes: number }>` | `default: []` | Bounded (max 10 files) |
| `ingestionStatus` | `'pending' \| 'processing' \| 'indexed' \| 'failed'` | `enum`, `default: 'pending'` | RAG pipeline state |
| `contentHash` | `string` (`String`) | `required: true` | SHA-256 to skip re-embedding unchanged notes |
| `deletedAt` | `Date \| null` | `default: null` | Soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Embedding vs. Referencing**: `NoteChunks` are stored in a dedicated `note_chunks` collection rather than embedded inside `Note` because: (1) large PDFs produce hundreds of chunks with 768-dim/1536-dim float arrays that would breach the 16MB document limit, and (2) MongoDB Atlas Vector Search operates directly on top-level chunk documents.
- **Indexes**:
  - `{ userId: 1, deletedAt: 1, updatedAt: -1 }` — (notes list).
  - `{ userId: 1, subjectId: 1, topicId: 1, deletedAt: 1 }` — (subject/topic notes).

#### 11.2 `note_chunks` (Model: `NoteChunk`)
Vector-indexed chunks for user-scoped RAG retrieval.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Mandatory pre-filter |
| `noteId` | `Types.ObjectId` | `ref: 'Note'`, `required: true` | Parent note |
| `subjectId` | `Types.ObjectId \| null` | `ref: 'Subject'`, `default: null` | Optional RAG pre-filter |
| `topicId` | `Types.ObjectId \| null` | `ref: 'Topic'`, `default: null` | Optional RAG pre-filter |
| `chunkIndex` | `number` | `required: true`, `min: 0` | Order in source |
| `text` | `string` (`String`) | `required: true`, `maxlength: 4000` | Chunk text |
| `tokenCount` | `number` | `required: true`, `min: 1` | |
| `embedding` | `number[]` (`[Number]`) | `required: true` | Gemini `text-embedding-004` (768 dims) |
| `embeddingModel` | `string` (`String`) | `required: true`, `default: 'text-embedding-004'` | |
| `isDeleted` | `boolean` | `default: false` | Synced with Note soft-delete |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - **Atlas Vector Search Index (`note_chunks_vector_idx`)**:
    - `embedding`: `vector` (768 dimensions, `cosine` similarity).
    - `filter` fields: `userId` (mandatory equality filter on every `$vectorSearch`), `subjectId`, `topicId`, `isDeleted`.
  - `{ userId: 1, noteId: 1, chunkIndex: 1 }` — `unique: true` (deterministic chunk upsert & cascade cleanup).

---

### Module 12: TopicMastery

#### 12.1 `topic_masteries` (Model: `TopicMastery`)
Tracks per-topic student mastery, confidence decay, and weak-area detection.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `subjectId` | `Types.ObjectId` | `ref: 'Subject'`, `required: true` | |
| `topicId` | `Types.ObjectId` | `ref: 'Topic'`, `required: true` | |
| `masteryScore` | `number` | `required: true`, `min: 0`, `max: 100`, `default: 0` | Composite 0–100 score |
| `confidenceLevel` | `number` | `required: true`, `min: 0`, `max: 1`, `default: 0` | Decays over time |
| `quizAccuracyAvg` | `number` | `min: 0`, `max: 100`, `default: 0` | |
| `flashcardRetentionRate` | `number` | `min: 0`, `max: 100`, `default: 0` | |
| `totalStudyMinutes` | `number` | `min: 0`, `default: 0` | |
| `attemptsCount` | `number` | `min: 0`, `default: 0` | |
| `status` | `'unstarted' \| 'weak' \| 'developing' \| 'proficient' \| 'mastered'` | `enum`, `default: 'unstarted'` | Derived band |
| `lastAssessedAt` | `Date \| null` | `default: null` | Used for time-decay |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | `optimisticConcurrency: true` |

- **Indexes (Weak-Topic Detection ESR)**:
  - `{ userId: 1, topicId: 1 }` — `unique: true` (1:1 per user-topic).
  - `{ userId: 1, masteryScore: 1, lastAssessedAt: 1 }` — (weakest topics query & decay batch job).
  - `{ userId: 1, subjectId: 1, masteryScore: 1 }` — (subject-level weak areas).

---

### Module 13: WeeklyReports

#### 13.1 `weekly_reports` (Model: `WeeklyReport`)
AI-synthesized weekly academic digest combining deterministic metrics and Gemini action items.

| Field | TypeScript / Mongoose Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Auto | |
| `userId` | `Types.ObjectId` | `ref: 'User'`, `required: true`, `immutable: true` | Tenant owner |
| `weekStartDate` | `Date` | `required: true` | Normalized UTC Monday 00:00 |
| `weekEndDate` | `Date` | `required: true` | Normalized UTC Sunday 23:59 |
| `metrics` | `{ totalStudyMinutes: number, sessionsCompleted: number, streakDays: number, flashcardsReviewed: number, quizzesCompleted: number, avgQuizScore: number, subjectBreakdown: Array<{ subjectId: Types.ObjectId, minutes: number }> }` | Embedded snapshot | Deterministic analytics |
| `aiInsights` | `{ summary: string, strengths: string[], weakAreas: string[], nextWeekActionItems: Array<{ title: string, priority: 'high' \| 'medium' \| 'low', topicId?: Types.ObjectId }> }` | Bounded embedded subdoc | Gemini structured JSON |
| `status` | `'generating' \| 'ready' \| 'failed'` | `enum`, `default: 'generating'` | |
| `generatedAt` | `Date \| null` | `default: null` | |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | |

- **Indexes**:
  - `{ userId: 1, weekStartDate: -1 }` — `unique: true` (idempotent weekly report generation + chronological list).

---

## 4. Consolidated Index Catalog & Query Verification Targets

| Collection | Index Definition | Type | Query Pattern Served (ESR) |
| :--- | :--- | :--- | :--- |
| `users` | `{ email: 1 }` | Unique Partial | Login/signup lookup (`deletedAt: null`) |
| `refresh_tokens` | `{ tokenHash: 1 }` | Unique | Refresh token verification |
| `refresh_tokens` | `{ expiresAt: 1 }` | TTL (`0s`) | Expired token eviction |
| `subjects` | `{ userId: 1, isArchived: 1, deletedAt: 1, name: 1 }` | Compound | Active subject list sorted by name |
| `chapters` | `{ userId: 1, subjectId: 1, deletedAt: 1, orderIndex: 1 }` | Compound | Ordered syllabus chapters |
| `topics` | `{ userId: 1, chapterId: 1, deletedAt: 1, orderIndex: 1 }` | Compound | Ordered chapter topics |
| `academic_tasks` | `{ userId: 1, status: 1, dueAt: 1 }` | Compound Partial | Active tasks sorted by deadline |
| `study_goals` | `{ userId: 1, periodType: 1, periodStart: -1, subjectId: 1, metric: 1 }` | Unique | Period goal lookup & upsert |
| `study_plans` | `{ userId: 1, status: 1, startDate: -1 }` | Compound | Active/draft planner retrieval |
| `study_blocks` | `{ userId: 1, startTime: 1, endTime: 1 }` | Compound | Daily/weekly schedule & conflict check |
| `study_sessions` | `{ userId: 1, idempotencyKey: 1 }` | Unique | Offline timer reconciliation |
| `study_sessions` | `{ userId: 1, startedAt: -1 }` | Compound | Study history feed & streaks |
| `calendar_integrations` | `{ userId: 1, provider: 1 }` | Unique | OAuth integration lookup |
| `calendar_events_cache` | `{ userId: 1, startTime: 1, endTime: 1 }` | Compound | External event conflict check |
| `calendar_events_cache` | `{ expiresAt: 1 }` | TTL (`0s`) | Stale cache eviction |
| `notification_logs` | `{ userId: 1, idempotencyKey: 1 }` | Unique | BullMQ notification deduplication |
| `notification_logs` | `{ createdAt: 1 }` | TTL (`90d`) | Log retention cleanup |
| `tutor_conversations` | `{ userId: 1, deletedAt: 1, isArchived: 1, lastMessageAt: -1 }` | Compound | Recent AI tutor threads |
| `tutor_messages` | `{ userId: 1, conversationId: 1, createdAt: -1 }` | Compound | Sliding-window context & chat pagination |
| `quizzes` | `{ userId: 1, subjectId: 1, deletedAt: 1, createdAt: -1 }` | Compound | Subject quiz list |
| `quiz_attempts` | `{ userId: 1, idempotencyKey: 1 }` | Unique | Double-submission prevention |
| `quiz_attempts` | `{ userId: 1, subjectId: 1, submittedAt: -1 }` | Compound | Quiz score trend analytics |
| `flashcards` | `{ userId: 1, isArchived: 1, deletedAt: 1, dueAt: 1 }` | Compound | Global spaced-repetition due queue |
| `flashcards` | `{ userId: 1, subjectId: 1, isArchived: 1, deletedAt: 1, dueAt: 1 }` | Compound | Subject-filtered due queue |
| `flashcard_reviews` | `{ userId: 1, idempotencyKey: 1 }` | Unique | Offline review deduplication |
| `notes` | `{ userId: 1, deletedAt: 1, updatedAt: -1 }` | Compound | Notes library sorted by recency |
| `note_chunks` | `note_chunks_vector_idx` (`embedding` + `userId` filter) | Vector Search | User-scoped RAG similarity search |
| `note_chunks` | `{ userId: 1, noteId: 1, chunkIndex: 1 }` | Unique | Deterministic chunk upsert & deletion |
| `topic_masteries` | `{ userId: 1, topicId: 1 }` | Unique | 1:1 mastery lookup & upsert |
| `topic_masteries` | `{ userId: 1, masteryScore: 1, lastAssessedAt: 1 }` | Compound | Weak-topic detection & decay job |
| `weekly_reports` | `{ userId: 1, weekStartDate: -1 }` | Unique | Weekly digest idempotency & feed |

> **Explain Plan Gate**: Before Phase 2 sign-off, `study_sessions` history, `flashcards` due queue, `topic_masteries` weak-topics, and `study_blocks` conflict queries MUST be verified with `.explain("executionStats")` confirming `IXSCAN` (zero `COLLSCAN`) and `totalDocsExamined ≈ nReturned`.

---

## 5. Soft-Delete, Cascade & Data Retention Rules

1. **Soft-Delete Collections**: `users`, `subjects`, `chapters`, `topics`, `academic_tasks`, `tutor_conversations`, `quizzes`, `flashcards`, `notes` use `deletedAt: Date | null`. All read queries filter `{ deletedAt: null }` (except audit/trash recovery).
2. **Cascade Rules**:
   - **Subject deleted** → MongoDB transaction / BullMQ cascade marks child `chapters`, `topics`, `flashcards`, `notes` with `deletedAt`, and marks `note_chunks.isDeleted = true` (immediately excluding them from RAG `$vectorSearch`).
   - **Note deleted** → Synchronously sets `note_chunks.isDeleted = true` and enqueues BullMQ job to hard-delete `note_chunks` after 30 days.
   - **User account deletion** → Revokes all `refresh_tokens`, revokes Google OAuth tokens, sets `users.deletedAt`, and enqueues 30-day GDPR/hard-purge worker across all 24 collections.
3. **Hard-Delete / TTL Collections**: `refresh_tokens`, `calendar_events_cache`, and `notification_logs` auto-expire via MongoDB TTL indexes.
