# StudyFlow — Product Requirements Document (PRD)

**Version**: 1.0  
**Owner**: Mobile App Architect  
**Status**: Implementation-Ready Specification  

---

## 1. Product Vision & Target Users

### 1.1 Product Vision
**StudyFlow** is an AI-powered personal study management mobile companion that unifies planning, deep-focus execution, active recall, and adaptive assessment into one cohesive loop. Rather than acting as a passive student to-do list, StudyFlow closes the **Plan → Focus → Learn → Assess → Adapt** cycle:
1. Students organize subjects, syllabus topics, notes, and deadlines.
2. StudyFlow generates realistic daily/weekly study plans that respect calendar commitments and topic mastery.
3. Students execute sessions in an offline-resilient Focus Room & Pomodoro Timer.
4. Students learn from their own materials via a grounded AI Study Tutor, practice with FSRS/SM-2 flashcards, and test themselves with a multi-format AI Quiz Engine.
5. Every session, flashcard review, and quiz attempt updates per-topic mastery and feeds weekly progress analytics.

### 1.2 Target User Personas
| Persona | Academic Context | Primary Needs | Key StudyFlow Modules |
| :--- | :--- | :--- | :--- |
| **High School Student** | AP/IB/A-Level, juggling 6–8 classes + extracurriculars | Simple daily structure, deadline reminders, flashcard memorization, guided concept explanations | Dashboard, Tasks, Goals, Focus Timer, Flashcards, AI Tutor |
| **Undergraduate Student** | Semester-based, heavy lecture PDFs, midterms/finals, lab deadlines | Lecture note RAG Q&A, multi-format quizzes (MCQ, numerical, coding), calendar conflict detection | Subjects & Topics, Notes, AI Tutor, AI Quiz Engine, Study Planner, Google Calendar |
| **Graduate / Researcher** | Dense papers, thesis milestones, self-directed deep work | Long-form deep focus tracking, rubric-graded theoretical/case-study self-tests, weak-area detection | Focus Room, Notes & Materials, Theoretical/Case-Study Quizzes, Topic Mastery, Analytics |
| **Competitive-Exam Candidate** | MCAT, JEE, GATE, Bar, USMLE, GRE (6–18 month horizon) | High-volume timed practice, streak & velocity tracking, spaced repetition, adaptive weak-topic prioritization | Study Planner, Goals, Flashcards, Quiz Engine, Topic Mastery, Weekly Reports |

---

## 2. End-to-End User Journeys

### Journey 1: Onboarding & First Study Plan
1. Student signs up via Email/Password or Google OAuth (PKCE).
2. Student sets timezone (auto-detected, editable), academic level, daily study capacity (e.g., 3 hrs/day), and preferred Pomodoro lengths.
3. Student creates 1+ Subjects (e.g., *Organic Chemistry*, *Data Structures*) and adds Topics (manually or via syllabus/notes).
4. Optional: Student connects Google Calendar (OAuth 2.0) to import busy blocks.
5. Student taps **Generate Study Plan** → AI Study Planner inspects tasks, deadlines, topic mastery, and calendar busy slots → returns a proposed weekly schedule → Student reviews and **explicitly approves** before sessions are committed.

### Journey 2: Deep Focus & Offline Session Reconciliation
1. Student opens Focus Room, selects a Subject/Topic (or planned session), and starts a 25/5 Pomodoro or custom countdown/stopwatch.
2. Student locks phone or loses Wi-Fi/cellular connectivity. Local timer continues using monotonic/wall-clock timestamps + scheduled local notifications.
3. When the timer finishes (or student ends early), the session is persisted locally in the offline sync queue with an idempotency key.
4. Upon reconnection, the mobile app reconciles the session with the backend, updates Daily/Weekly Goals, Topic Mastery time-on-task, and Dashboard streaks.

### Journey 3: Grounded Learning → Quiz → Mastery Update
1. Student uploads a PDF lecture or creates Markdown notes under a Subject/Topic. Backend chunks and embeds the document (user-scoped).
2. Student opens **AI Study Tutor** scoped to that Topic, asks a question (Standard or Socratic mode), and receives a response with inline citations to their notes.
3. Student taps **Quiz Me on This Topic** → AI Quiz Engine generates a calibrated quiz (e.g., 5 MCQs + 2 numerical + 1 debugging/theoretical).
4. Student submits answers → Deterministic evaluators grade MCQs/numerical/code; rubric-based Gemini evaluator grades theoretical/case-study answers.
5. Quiz Attempt results display per-question feedback, score breakdown, and updated **Topic Mastery** score (with weak-area flags and recommended next review).

### Journey 4: Weekly Review & Adaptive Rescheduling
1. Every Sunday evening (user's local timezone), BullMQ aggregates deterministic study velocity, streak, subject time, and quiz accuracy, then generates an AI Weekly Report.
2. Student receives a push/email digest (respecting quiet hours).
3. If the student missed planned sessions during the week, StudyFlow detects the backlog and proposes a **Reschedule Plan** requiring explicit user approval before modifying the planner or Google Calendar.

---

## 3. Feature & Functional Requirements (All 16 Modules)

### Module 1: Authentication & Profile
- **Auth Methods**: Email + password (Argon2id/bcrypt), Google Sign-In (OAuth 2.0 + PKCE).
- **Token Lifecycle**: Short-lived JWT access tokens (15 min) + rotating opaque/JWT refresh tokens (30 days) with reuse detection and family revocation.
- **Profile & Preferences**: Display name, academic level, IANA timezone, default Pomodoro config (focus/short break/long break/cycles), quiet hours window, notification channel toggles, Light/Dark/System theme.
- **Account Actions**: Password change, active session revocation, account deletion (with confirmation + cascading cleanup).

### Module 2: Dashboard
- **Real-Time Academic Snapshot**: Today's planned study blocks, active/paused timer banner, due flashcards count, upcoming task deadlines (next 72h), daily goal progress ring, and current study streak.
- **Empty State**: Guided onboarding checklist (Create first subject → Add a topic or note → Start first focus session) with zero fake/placeholder metrics.
- **Quick Actions**: Start Focus, Quick Add Task, Ask AI Tutor, Review Due Flashcards.

### Module 3: Subjects & Topics
- **Subjects**: CRUD with name, color token, icon, target exam/semester date, archive/restore.
- **Topics**: Hierarchical or flat list under a Subject, difficulty tag (`beginner | intermediate | advanced`), syllabus weight/priority, estimated study hours, and linked mastery score (read-only computed).
- **Constraints**: Archiving a subject hides it from active planner generation without deleting historical sessions/analytics.

### Module 4: Academic Tasks
- **Task Types**: Assignment, Exam, Reading, Lab, Project, Revision.
- **Fields**: Title, description, subjectId, optional topicId, dueDate (ISO UTC + user timezone display), priority (`low | medium | high | critical`), estimatedMinutes, status (`todo | in_progress | completed | overdue`).
- **Views**: Filter by status, subject, priority, and due window (Today, This Week, Overdue).

### Module 5: Daily & Weekly Goals
- **Daily Goals**: Target focus minutes (e.g., 120 min) and/or target tasks/cards completed.
- **Weekly Goals**: Target focus hours, minimum active study days/week, subject-specific hour targets.
- **Streak Engine**: Tracks consecutive days meeting minimum daily threshold (e.g., >= 15 min or daily goal met), evaluated in the user's IANA timezone with optional streak-freeze/grace-day rules.

### Module 6: Study Planner
- **AI & Deterministic Hybrid Planning**: Generates daily/weekly time-blocked study sessions based on available hours, Google Calendar busy events, task deadlines, topic mastery (prioritizing weak/decaying topics), and workload balance (preventing burnout spikes).
- **Approval Gate (Mandatory)**: Generated plans and rescheduling proposals are returned as `draft` / `proposed` diffs. No existing planner blocks or calendar events are overwritten until the student taps **Approve & Apply**.
- **Manual Overrides**: Drag/edit/delete individual planned blocks, mark block `completed | skipped`.

### Module 7: Focus Room & Timer
- **Modes**: Pomodoro (configurable work/short-break/long-break), Countdown, Open Stopwatch.
- **Session Binding**: Link session to a Subject, optional Topic, optional Task, or Planned Block.
- **Background & Offline Survival**: Persists `startedAt`, `pausedAt`, `accumulatedPauseMs`, and `targetDurationMs` locally; survives app backgrounding, OS termination, and network loss.
- **Completion & Interruption**: Prompts to log completed or partial sessions (>= 1 min), optional session reflection note, and automatic sync when online.

### Module 8: Google Calendar
- **OAuth 2.0 Integration**: Incremental consent for calendar read/write scopes; encrypted refresh/access token storage at rest (AES-256-GCM).
- **Two-Way / Controlled Sync**:
  - *Inbound*: Incremental sync (`syncToken`) fetches busy blocks to prevent StudyFlow from scheduling over classes/events.
  - *Outbound*: Export approved StudyFlow planned blocks to a dedicated "StudyFlow" secondary calendar (only with user opt-in and approval).
- **Disconnect**: Cleanly revokes tokens and removes external event references without deleting local study history.

### Module 9: Notifications
- **Channels**:
  - *Local Scheduled Notifications*: Timer phase completion (Work → Break), offline-safe.
  - *Expo Push Notifications*: Upcoming planned session reminders, task due alerts, due flashcard nudges, weekly report ready.
  - *Transactional Email*: Welcome, password reset, weekly progress digest (opt-in).
- **Quiet Hours & Deduplication**: Respects user-configured quiet hours (e.g., 22:00–07:00 local time) for non-critical push/email; idempotent job keys prevent duplicate alerts.

### Module 10: AI Study Tutor
- **Modes**:
  - *Explain*: Clear, structured explanations adapted to academic level.
  - *Socratic*: Guides the student with leading questions instead of giving away the final answer.
  - *Step-by-Step*: Worked solutions for numerical, derivation, or code problems.
- **RAG Grounding**: Retrieves top-K chunks from the user's own Notes & PDFs (filtered strictly by `userId` and optional `subjectId`/`topicId`), returning inline source citations.
- **Context Management**: Sliding-window conversation history + rolling summary + academic state injection (current topic mastery & recent errors).
- **Tool Calling**: Read-only or approval-gated user-scoped tools (e.g., `getTopicMastery`, `createFlashcardsDraft`).

### Module 11: AI Quiz Engine
- **Multi-Format Generation**: Generates calibrated quizzes across 7 formats:
  1. Single-correct MCQ
  2. Multiple-correct MCQ
  3. Theoretical (short/long open-ended)
  4. Numerical (with units, tolerance, significant figures)
  5. Programming (problem statement, starter code, hidden & visible test cases)
  6. Debugging (buggy snippet + expected behavior + test cases)
  7. Case Study (scenario + multi-part analysis)
- **Configuration**: Subject/Topic scope, difficulty (`easy | medium | hard | adaptive`), question count, optional time limit, source grounding (from user notes or general curriculum).
- **Validation**: Strict Gemini `responseSchema` + server-side Zod validation before persisting or serving to the client.

### Module 12: Quiz Attempts & Evaluation
- **Attempt Lifecycle**: `in_progress` → `submitted` → `graded` (supports auto-save of draft answers per question).
- **Evaluation Pipeline**:
  - *MCQ / Multi-Select*: Deterministic grading with distractor-level explanations.
  - *Numerical*: Deterministic parser supporting scientific notation, tolerance bands, significant figures, and unit conversion.
  - *Programming / Debugging*: Sandboxed test-case execution (timeout/memory capped) + complexity/style AI feedback.
  - *Theoretical / Case Study*: Rubric-based Gemini evaluation awarding partial credit and constructive feedback.
- **Review UX**: Full question-by-question breakdown, earned vs. max points, rubric criteria, and one-tap "Create Flashcard from Mistake".

### Module 13: Flashcards
- **Card Types**: Front/Back, Cloze deletion, Optional code/formula formatting.
- **Spaced Repetition**: FSRS (or SM-2 baseline—see ADR policy) scheduling with 4 ratings (`Again`, `Hard`, `Good`, `Easy`).
- **Offline Review**: Due deck pre-fetched; review ratings queued offline and reconciled chronologically on reconnect.
- **AI Assistance**: Generate draft flashcards from Notes, Tutor answers, or Quiz mistakes (user reviews before saving).

### Module 14: Notes & Learning Materials
- **Supported Inputs**: Rich Markdown notes created in-app, uploaded PDFs, and plain-text/code files (size-capped, MIME-validated).
- **Ingestion Pipeline**: Async BullMQ job extracts text, chunks with overlap, generates Gemini embeddings, and stores user-scoped vectors for RAG.
- **Status Tracking**: `uploading | processing | indexed | failed` with clear retry UX if extraction fails.

### Module 15: Topic Mastery
- **Mastery Model**: Per-topic score (`0–100`) and confidence level (`low | medium | high`) computed from:
  - Quiz accuracy & difficulty weighting
  - Flashcard retention/stability
  - Verified focus time-on-task
  - Time-based confidence decay (forgetting curve when a topic is unreviewed)
- **Outputs**: Weak-area detection, mastery trend, and input signals into Study Planner & Adaptive Quiz difficulty.

### Module 16: Analytics & Weekly Reports
- **Analytics Dashboard**: Study velocity (hours/week), consistency heatmap, subject time distribution, quiz score trends, flashcard retention rate, and planned vs. actual adherence.
- **Weekly Reports**: Scheduled BullMQ pipeline combining deterministic MongoDB aggregations with Gemini-generated insights, strengths, weak spots, and concrete next-week action items.
- **Empty State**: Clear zero-state messaging until at least one session or quiz attempt exists.

---

## 4. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Performance** | Mobile cold start < 2.5s; 60fps UI/animations (Reanimated worklets on UI thread); list virtualization (`FlashList`/`FlatList`) for large decks/notes; P95 non-AI API latency < 300ms; AI streaming/async job feedback < 1.5s to first status/token. |
| **Offline Resilience** | Focus Timer, Flashcard reviews, and Markdown note drafts must function 100% offline. Mutations queue in persistent local storage with idempotency keys and exponential backoff sync. |
| **Security** | TLS 1.2+ everywhere; JWT access (15m) + rotating refresh tokens; tokens stored in `expo-secure-store` (never AsyncStorage); strict `userId` ownership check on every DB query and AI tool; OAuth tokens encrypted at rest; sandboxed code execution; rate limiting per user/IP. |
| **Accessibility** | Minimum 44×44pt touch targets; WCAG AA contrast in both Light and Dark themes; `accessibilityLabel`/`accessibilityRole` on all interactive elements; dynamic font scaling support. |
| **Observability** | Structured JSON logs with correlation IDs (`x-request-id`), PII redaction, AI token/latency/cost telemetry, BullMQ dead-letter queue monitoring, and mobile crash/error boundary reporting. |

---

## 5. Critical Edge Cases & Handling

1. **Offline Timer Across App Kill / Clock Changes**:
   - Store monotonic/epoch timestamps + duration in local storage. On app relaunch, compute elapsed time accurately. Clamp negative deltas if device clock skews; cap runaway forgotten timers (e.g., > 4 hours prompts user to confirm/adjust duration).
2. **DST & Timezone Changes for Streaks**:
   - Store all timestamps in UTC, but evaluate "study day" boundaries using the user's stored IANA timezone (`America/New_York`, `Asia/Kolkata`, etc.). When a user travels and updates their timezone, do not retroactively break completed past days; apply the new timezone from the current day forward.
3. **Revoked or Expired Google OAuth**:
   - If Google returns `invalid_grant` (401/400), mark integration status as `disconnected_reauth_required`, pause background calendar sync jobs for that user, notify the user in-app with a one-tap **Reconnect Google Calendar** CTA, and never crash the Study Planner (fall back to local StudyFlow schedule).
4. **Partial Quiz Submit / Connection Drop Mid-Quiz**:
   - Auto-save individual question responses to local storage and debounced `PATCH /quiz-attempts/:id/answers`. If connection drops on final submit, preserve answers locally and allow retry; if a timed quiz expires on the server, auto-grade all saved answers cleanly.
5. **AI Quota Exceeded / Malformed Gemini Output**:
   - Enforce per-user daily/monthly AI rate limits with clear remaining-quota errors (`429 AI_QUOTA_EXCEEDED`).
   - Validate all Gemini structured outputs against Zod schemas; on schema failure, perform 1 bounded repair/retry; if still invalid, return a recoverable error state (`AI_GENERATION_FAILED`) without corrupting DB state or charging user quota.

---

## 6. Permissions & Tenant Isolation Rules

- **Strict Single-Tenant Data Ownership**: Every user-owned document (`Subject`, `Topic`, `Task`, `Goal`, `StudyPlan`, `FocusSession`, `Note`, `NoteChunk`, `Quiz`, `QuizAttempt`, `Flashcard`, `TopicMastery`, `NotificationPreference`, `WeeklyReport`) MUST include an indexed `userId` field.
- **Repository-Level Enforcement**: All repository read/update/delete methods require `userId` in the filter predicate (`{ _id, userId }`), sourced exclusively from the verified JWT (`req.user.id`), never from request body/params.
- **AI Tool & RAG Isolation**:
  - Vector similarity searches for RAG MUST filter by `userId` at the database/index query level before top-K ranking.
  - AI tools cannot execute raw queries; they invoke user-scoped service methods and cannot access other users' records.
- **Approval Gates**: AI agents cannot mutate `StudyPlan` or `GoogleCalendar` directly; they emit a `Proposal` object that requires an explicit user-initiated `POST /.../approve` call.

---

## 7. Error States & Recovery UX

Every screen and async workflow must implement four explicit states: **Loading**, **Empty**, **Error**, and **Success**.

| Error Category | HTTP / App Code | User-Facing Message | Recovery UX |
| :--- | :--- | :--- | :--- |
| **Network Offline** | `NETWORK_OFFLINE` | "You're offline. Changes will sync automatically." | Non-blocking banner; allow Timer, Flashcards, and cached reads; queue writes. |
| **Auth Expired** | `401 AUTH_REFRESH_FAILED` | "Your session expired. Please sign in again." | Clear query cache, preserve unsynced offline timer/drafts, redirect to Login. |
| **Validation Error** | `400 VALIDATION_ERROR` | Field-level inline message (e.g., "Due date must be in the future"). | Highlight offending field; keep form inputs intact. |
| **AI Timeout / Malformed** | `503 AI_UNAVAILABLE` | "AI Tutor/Quiz is temporarily busy. Your work is safe." | **Retry** button + fallback to manual creation (e.g., manual flashcard/note). |
| **AI Quota Reached** | `429 AI_QUOTA_EXCEEDED` | "Daily AI limit reached. Resets at midnight." | Disable AI trigger with reset countdown; keep all non-AI features active. |
| **OAuth Revoked** | `403 CALENDAR_REAUTH_REQUIRED` | "Google Calendar connection expired." | Inline banner in Planner/Settings with **Reconnect** button. |
