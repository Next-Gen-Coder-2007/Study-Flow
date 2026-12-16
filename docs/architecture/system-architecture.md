# StudyFlow — System Architecture

**Version**: 1.0  
**Owner**: Mobile App Architect  
**Status**: Implementation-Ready Specification  

---

## 1. High-Level System Overview

StudyFlow is a client-server mobile platform built on a **React Native (Expo) + TypeScript** mobile client communicating over HTTPS with a **Node.js / Express / TypeScript** modular REST API, backed by **MongoDB**, **Redis + BullMQ**, and **server-side Google Gemini AI**.

```mermaid
flowchart LR
    subgraph Mobile["Mobile Client (Expo / RN / TS)"]
        UI["Expo Router + Features"]
        RTK["Redux Toolkit (Client/Timer State)"]
        TQ["TanStack Query (Server Cache)"]
        OFF["Offline Sync Queue (AsyncStorage)"]
        SEC["expo-secure-store (JWTs)"]
    end

    subgraph Backend["Backend API (Node / Express / TS)"]
        GW["Auth, Rate Limit & Validation Middleware"]
        MOD["Domain Modules (Route -> Ctrl -> Svc -> Repo)"]
        AI["AI Orchestrator & Tool Registry"]
        Q["BullMQ Producers"]
    end

    subgraph Workers["Background Workers (BullMQ + Redis)"]
        W1["RAG Ingestion & Embeddings"]
        W2["Calendar Incremental Sync"]
        W3["Notifications & Weekly Reports"]
        W4["Mastery Decay & Spaced Repetition"]
    end

    subgraph Data["Persistence & External Services"]
        DB[("MongoDB + Vector Index")]
        RED[("Redis")]
        GEM["Google Gemini API"]
        GCAL["Google Calendar API"]
        EXPO["Expo Push & Email"]
    end

    UI --> RTK
    UI --> TQ
    TQ <--> GW
    OFF --> GW
    SEC --> TQ
    GW --> MOD
    MOD --> DB
    MOD --> AI
    MOD --> Q
    AI --> GEM
    AI --> MOD
    Q <--> RED
    RED <--> Workers
    Workers --> DB
    Workers --> GEM
    Workers --> GCAL
    Workers --> EXPO
```

---

## 2. Mobile Architecture (Expo + TypeScript)

### 2.1 Feature-Modular Folder Structure & Boundaries
The mobile codebase enforces a strict **unidirectional dependency rule**:
`app/ (routes) -> features/<domain>/ -> shared/ -> core/`

- **Zero circular dependencies**: Feature modules **never** import internal files from another feature module. Cross-feature interactions happen via public barrels (`src/features/<domain>/index.ts`), shared core events/hooks, or backend API state.
- **Thin route files**: Files under `src/app/` only handle Expo Router params, auth/layout wiring, and render a screen exported from `src/features/<domain>/screens/`.

```text
mobile/src/
├── app/                          # Expo Router file-based routes ONLY
│   ├── _layout.tsx               # Root providers (Store, QueryClient, Theme, AuthGuard)
│   ├── (auth)/
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   └── onboarding.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx           # Bottom tab navigator
│   │   ├── index.tsx             # Dashboard
│   │   ├── planner.tsx           # Study Planner & Tasks
│   │   ├── focus.tsx             # Focus Room & Timer
│   │   ├── learn.tsx             # Subjects, Notes, Flashcards, Quizzes
│   │   └── analytics.tsx         # Mastery & Weekly Reports
│   ├── tutor/[topicId].tsx       # AI Study Tutor modal/stack
│   ├── quiz/[quizId].tsx         # Active Quiz Runner
│   ├── quiz/attempt/[attemptId].tsx # Quiz Evaluation & Review
│   ├── flashcards/[deckId].tsx   # Spaced Repetition Review Deck
│   └── settings/                 # Profile, Calendar, Notifications
├── core/                         # App-wide singletons & infrastructure
│   ├── api/                      # Axios/Fetch client, auth refresh interceptor, error taxonomy
│   ├── auth/                     # SecureStore token manager, session lifecycle
│   ├── offline/                  # Persistent mutation queue, NetInfo listener, idempotency
│   ├── notifications/            # Expo Push registration & local timer notifications
│   ├── store/                    # Redux Toolkit store configuration
│   └── query/                    # TanStack Query client & global cache reset
├── shared/                       # Reusable UI primitives & utilities (no domain logic)
│   ├── theme/                    # Design tokens (colors, spacing, typography, dark/light)
│   ├── components/               # Button, Card, Input, EmptyState, ErrorBanner, Skeleton
│   ├── hooks/                    # useDebounce, useAppState, useTimezone
│   └── schemas/                  # Shared Zod schemas / DTO types
└── features/                     # 16 domain modules (clean public index.ts)
    ├── auth/
    ├── dashboard/
    ├── subjects/
    ├── tasks/
    ├── goals/
    ├── planner/
    ├── timer/
    ├── calendar/
    ├── notifications/
    ├── tutor/
    ├── quizzes/
    ├── quiz-attempts/
    ├── flashcards/
    ├── notes/
    ├── mastery/
    └── analytics/
```

### 2.2 Navigation Map & Route-Guard Architecture
- **Auth Guard**: Root `_layout.tsx` subscribes to `auth.status` (`hydrating | unauthenticated | onboarding | authenticated`).
  - `hydrating`: Renders splash/loading shell while checking `expo-secure-store` for refresh token.
  - `unauthenticated`: Redirects to `/(auth)/login`; preserves intended deep link in memory for post-login redirect.
  - `onboarding`: Redirects to `/(auth)/onboarding` until initial timezone/study-capacity setup is complete.
  - `authenticated`: Grants access to `/(tabs)` and protected modal/stack routes (`/tutor/[topicId]`, `/quiz/[quizId]`, `/flashcards/[deckId]`, `/settings/*`).
- **Typed Params**: Route params pass primitive IDs only (`subjectId`, `topicId`, `quizId`), never serialized domain objects.

### 2.3 State Ownership Matrix
Every piece of state has a single, unambiguous owner:

| State Domain | Owner | Persistence | Rationale |
| :--- | :--- | :--- | :--- |
| **Access & Refresh Tokens** | `core/auth` | `expo-secure-store` | Hardware-backed encrypted storage; never in Redux/AsyncStorage. |
| **User Profile, Subjects, Topics, Tasks, Goals, Plans, Notes, Quizzes, Mastery, Analytics** | **TanStack Query** | In-memory + optional persisted query cache | Server is source of truth; hierarchical keys (`['subjects', userId]`, `['mastery', userId, topicId]`). Cleared via `queryClient.clear()` on logout. |
| **Active Pomodoro Timer** (`startedAt`, `pausedAt`, `phase`, `targetMs`, `boundIds`) | **Redux Toolkit** (`timerSlice`) | `AsyncStorage` (rehydrated on boot) | Must tick at 60fps, survive app kill, and work 100% offline. |
| **Offline Sync Queue** (pending focus sessions, flashcard reviews, note drafts) | **Redux Toolkit** (`offlineQueueSlice`) | `AsyncStorage` (or `MMKV` via ADR if Dev Client required) | Ordered FIFO queue with `idempotencyKey` and retry backoff. |
| **UI Preferences** (theme override, active filter chips) | **Redux Toolkit** (`uiSlice`) | `AsyncStorage` | Synchronous client-only preferences. |
| **Route / Filter / Active Tab** | **Expo Router URL Params** | Navigation stack | Deep-linkable and back-button safe. |
| **Quiz In-Progress Answers** | Local Component + `AsyncStorage` draft | `AsyncStorage` + debounced `PATCH` | Prevents answer loss on crash or network drop. |

> **Storage Note**: `AsyncStorage` + `expo-secure-store` are used in the baseline to support both Expo Go and Dev Client workflows. Adopting `react-native-mmkv` for synchronous high-frequency writes requires a custom Dev Client and must be documented via an ADR in `docs/architecture/tech-stack-decisions.md`.

---

## 3. Backend Architecture (Node.js / Express / TypeScript)

### 3.1 Layered Module Pattern
Each backend domain under `backend/src/modules/<domain>/` strictly follows:
`Route -> Middleware (Auth, RateLimit, Zod Validate) -> Controller -> Service -> Repository -> Mongoose Model`

- **Routes**: Bind HTTP verbs/paths, apply `authenticate`, `rateLimiter`, and `validateRequest(zodSchema)`.
- **Controllers**: Parse validated `req.body`/`req.params`/`req.query` + `req.user.id`, call Service, format standard response envelope `{ success: true, data, meta }`.
- **Services**: Pure business logic, orchestration, cross-service calls, approval-gate checks, and BullMQ job enqueuing.
- **Repositories**: Exclusively own Mongoose queries. **Every** query method accepts `userId` as a mandatory parameter and includes `userId` in the filter predicate.
- **Error Middleware**: Centralized handler maps typed `AppError` subclasses (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `QuotaExceededError`, `ExternalServiceError`) to consistent HTTP status codes and `{ success: false, error: { code, message, details, requestId } }`.

### 3.2 Background Jobs (Redis + BullMQ)
| Queue | Trigger | Job Responsibility | Reliability |
| :--- | :--- | :--- | :--- |
| `rag-ingestion` | Note/PDF upload | Extract text, chunk, generate Gemini embeddings, store `NoteChunk`s. | 3 retries, exponential backoff, status updates on `Note`. |
| `calendar-sync` | Cron (15m) + webhook/manual | Incremental Google Calendar `syncToken` fetch & conflict check. | Per-user lock; pauses on `invalid_grant`. |
| `notifications` | Cron + scheduled delays | Dispatch Expo Push & transactional emails, respecting quiet hours. | Idempotency key (`userId:type:targetId:window`). |
| `analytics-weekly` | Cron (Sunday 20:00 user TZ) | Aggregate weekly metrics + generate Gemini Weekly Report. | Dead-letter queue on failure; skips empty-week users or sends gentle nudge. |
| `mastery-decay` | Daily cron | Apply time-based confidence decay to unreviewed `TopicMastery` records. | Batch cursor pagination. |

---

## 4. Database Architecture (MongoDB + Mongoose)

- **Core Collections**: `users`, `refreshTokens`, `subjects`, `topics`, `tasks`, `goals`, `studyPlans`, `focusSessions`, `notes`, `noteChunks`, `quizzes`, `quizAttempts`, `flashcards`, `topicMasteries`, `calendarIntegrations`, `notificationPreferences`, `weeklyReports`, `aiUsageLogs`.
- **Tenant Isolation & Indexing**:
  - Every user-owned collection has `{ userId: 1, ... }` as the leading field in compound indexes (e.g., `{ userId: 1, subjectId: 1, dueDate: 1 }` on `tasks`, `{ userId: 1, nextReviewAt: 1 }` on `flashcards`).
  - `focusSessions` enforces a unique compound index `{ userId: 1, idempotencyKey: 1 }` to guarantee safe offline retry reconciliation.
- **Vector / Embedding Retrieval (`noteChunks`)**:
  - Stores `{ userId, noteId, subjectId, topicId, chunkIndex, text, embedding: number[], tokenCount }`.
  - Retrieval executes a pre-filtered vector search (`filter: { userId, subjectId?, topicId? }`) so embeddings from other users are never scored or returned.

---

## 5. AI Architecture (Server-Side Google Gemini)

- **Zero Client-Side AI Keys**: All Gemini calls execute exclusively on the backend.
- **Model Tiering**:
  - *Fast/Low-cost tier* (e.g., `gemini-2.5-flash`): Flashcard drafts, quick explanations, query rewriting, weekly report summarization.
  - *Reasoning tier* (e.g., `gemini-2.5-pro`): Complex multi-format quiz generation, rubric-based theoretical/case-study grading, multi-constraint study planning.
  - *Embedding tier* (`text-embedding-004`): Note/PDF chunking & RAG query vectors.
- **Structured Outputs**: Quiz generation, Study Plan proposals, Rubric grading, and Weekly Reports use Gemini `responseSchema` + server-side Zod validation (with 1 bounded repair retry on schema mismatch).
- **Sandboxed Tool Registry**:
  - AI Tutor and Study Planner can invoke only registered, Zod-validated, `userId`-scoped service functions (e.g., `getTasksByWindow`, `getTopicMastery`, `searchUserNotes`, `proposeStudyPlan`, `createFlashcardDraft`).
  - **Approval Gates**: Mutating proposals (`proposeStudyPlan`, `proposeReschedule`) persist a `StudyPlan` with `status: 'proposed'` and return a diff preview. Committing requires an explicit user `POST /study-plans/:id/approve`.
- **Quota & Telemetry**: Every AI call logs `userId`, `feature`, `model`, `inputTokens`, `outputTokens`, `latencyMs`, and `status` to `aiUsageLogs` and enforces daily/monthly per-user caps.

---

## 6. Notification & Integration Architecture

### 6.1 Notifications
- **Local Timer Notifications**: Scheduled on-device via `expo-notifications` when a Pomodoro phase starts; canceled/rescheduled on pause/stop. Works 100% offline.
- **Remote Push & Email**: Backend `notifications` worker checks user `NotificationPreference` (channel toggles + `quietHoursStart`/`quietHoursEnd` in user's IANA timezone). Non-critical notifications during quiet hours are deferred to quiet-hours end.

### 6.2 Google Calendar Integration
- **OAuth 2.0**: Backend initiates OAuth with `access_type=offline` and `prompt=consent`.
- **Token Security**: `accessToken` and `refreshToken` are encrypted at rest using AES-256-GCM (`CALENDAR_ENCRYPTION_KEY`) before storing in `calendarIntegrations`.
- **Incremental Sync**: Uses Google Calendar `syncToken` to fetch only deltas. On `410 GONE`, performs a full window re-sync; on `401 invalid_grant`, marks integration `reauth_required` and notifies the user.

---

## 7. Authentication Flow

- **Email/Password**: Passwords hashed with Argon2id. Login issues a 15-minute JWT access token (`sub: userId`, `jti`) and a 30-day opaque refresh token (stored hashed in `refreshTokens` with `familyId` and `deviceId`).
- **Google OAuth (Mobile PKCE)**: Mobile uses Expo AuthSession with PKCE to obtain an authorization code, sends `{ code, codeVerifier, redirectUri }` to `POST /auth/google`, backend exchanges code with Google, verifies ID token, upserts user, and issues StudyFlow access + refresh tokens.
- **Refresh Rotation & Reuse Detection**: Each `POST /auth/refresh` invalidates the presented refresh token and issues a new pair in the same `familyId`. If a previously rotated token is replayed, the entire `familyId` is revoked immediately (mitigating token theft).

---

## 8. Key Data-Flow Diagrams

### 8.1 Auth & Token Refresh Flow
```mermaid
sequenceDiagram
    participant M as Mobile App (Axios Interceptor)
    participant S as SecureStore
    participant API as Express Auth API
    participant DB as MongoDB (refreshTokens)

    M->>API: Request with expired Access JWT
    API-->>M: 401 TOKEN_EXPIRED
    M->>S: Read Refresh Token
    M->>API: POST /api/v1/auth/refresh { refreshToken }
    API->>DB: Lookup hashed token & check familyId
    alt Token Valid & Unused
        API->>DB: Mark old token used, store new rotated token
        API-->>M: 200 { accessToken, refreshToken }
        M->>S: Save new tokens
        M->>API: Retry original request
    else Token Reused / Revoked
        API->>DB: Revoke entire token familyId
        API-->>M: 401 REFRESH_FAILED
        M->>S: Clear tokens & redirect to Login
    end
```

### 8.2 Pomodoro Offline Sync Flow
```mermaid
sequenceDiagram
    participant U as Student
    participant RTK as Redux Timer Slice
    participant AS as AsyncStorage Queue
    participant TQ as TanStack Query
    participant API as Focus Sessions API

    U->>RTK: Start 25m Focus (Offline)
    RTK->>AS: Persist timer timestamps + schedule local notification
    Note over U,AS: Phone locked / offline for 25m
    U->>RTK: Complete Session
    RTK->>AS: Enqueue POST /focus-sessions (idempotencyKey: uuid)
    Note over AS,API: Connectivity restored (NetInfo)
    AS->>API: Flush queue with idempotencyKey
    API-->>AS: 201 Created (or 200 if already reconciled)
    AS->>TQ: Invalidate ['dashboard'], ['goals'], ['mastery'], ['analytics']
```

### 8.3 AI Tutor RAG Flow
```mermaid
sequenceDiagram
    participant M as Mobile Tutor Screen
    participant API as Tutor Controller/Service
    participant VDB as MongoDB Vector Search
    participant GEM as Gemini API

    M->>API: POST /tutor/sessions/:id/messages { text, mode }
    API->>API: Check AI quota & load sliding-window history + TopicMastery
    API->>GEM: Embed user query
    API->>VDB: Vector search (STRICT filter: userId + topicId)
    VDB-->>API: Top-K grounded NoteChunks
    API->>GEM: System prompt (mode) + Context + Chunks + Tools
    GEM-->>API: Response with inline [Note Title, p.X] citations
    API-->>M: 200 { message, citations, suggestedActions }
```

### 8.4 Quiz Attempt & Mastery Update Flow
```mermaid
sequenceDiagram
    participant M as Mobile Quiz Runner
    participant API as Quiz Attempt Service
    participant EVAL as Evaluators (Det. + Sandbox + Gemini)
    participant MAST as Topic Mastery Service
    participant DB as MongoDB

    M->>API: POST /quiz-attempts/:id/submit { answers }
    API->>EVAL: Route by question type (MCQ/Num/Code/Theory)
    EVAL-->>API: Per-question scores, feedback & rubric breakdown
    API->>DB: Save graded QuizAttempt
    API->>MAST: Recalculate TopicMastery (accuracy, difficulty, recency)
    MAST->>DB: Update TopicMastery & weak-area flags
    API-->>M: 200 { attemptResult, updatedMastery }
```

### 8.5 Study Planner + Google Calendar Sync Flow
```mermaid
sequenceDiagram
    participant M as Mobile Planner
    participant API as Study Planner Service
    participant GCAL as Google Calendar Service
    participant GEM as Gemini Planner (Structured JSON)
    participant DB as MongoDB

    M->>API: POST /study-plans/generate { weekStart, dailyHours }
    API->>GCAL: Fetch cached/incremental busy events
    API->>DB: Load pending Tasks & TopicMastery
    API->>GEM: Generate conflict-free plan (responseSchema)
    GEM-->>API: Proposed StudyPlan JSON (Zod validated)
    API->>DB: Save StudyPlan (status: "proposed")
    API-->>M: 200 { proposedPlan, conflictsResolved }
    Note over M: Student reviews proposed blocks
    M->>API: POST /study-plans/:id/approve
    API->>DB: Promote StudyPlan to "active"
    opt Calendar Export Enabled
        API->>GCAL: Enqueue BullMQ job to export blocks
    end
    API-->>M: 200 { activePlan }
```
