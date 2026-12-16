# StudyFlow — Mobile Navigation Map & Route-Guard Architecture (Phase 2)

> **Owner**: Mobile App Architect  
> **Status**: Implementation-Ready Phase 2 Specification  
> **Baseline References**: [navigation-and-ux-spec.md](file:///e:/Notes/docs/mobile/navigation-and-ux-spec.md), [system-architecture.md](file:///e:/Notes/docs/architecture/system-architecture.md)  
> **Scope**: Expands Phase 1 UX specifications into exact Expo Router file-system mappings, transition/gesture lock rules, auth-guard state transitions, and deep-link resolution.

---

## 1. Visual Navigation Topology

All **30 screen routes** (plus `+not-found.tsx` and layout wrappers) are organized into four top-level routing zones under `mobile/src/app/`: Root Gate, `(auth)`, `(tabs)` (5 primary tabs with nested feature stacks), and `(modals)` (distraction-free runners and sheets).

```mermaid
flowchart TD
    ROOT["Root _layout.tsx (Providers + AuthGate)"]
    NF["+not-found.tsx (Invalid Deep Link Fallback)"]

    ROOT -->|"status = unauthenticated"| AUTH["(auth) Stack"]
    ROOT -->|"status = onboarding"| ONB["(auth)/onboarding"]
    ROOT -->|"status = authenticated"| TABS["(tabs) 5-Tab Navigator"]
    ROOT -->|"status = authenticated"| MODALS["(modals) Modal Group"]
    ROOT -->|"unmatched path"| NF

    subgraph AUTH_GRP["(auth) Unauthenticated & Onboarding"]
        AUTH --> W["welcome"]
        AUTH --> SI["sign-in"]
        AUTH --> SU["sign-up"]
        AUTH --> FP["forgot-password"]
        W --> SI
        W --> SU
        SI --> FP
        SI --> ONB
        SU --> ONB
    end

    subgraph TAB_GRP["(tabs) Authenticated Workspace"]
        TABS --> T1["Tab 1: index (Today Dashboard)"]
        TABS --> T2["Tab 2: planner Stack"]
        TABS --> T3["Tab 3: focus (Focus Room)"]
        TABS --> T4["Tab 4: library Stack"]
        TABS --> T5["Tab 5: tutor Stack"]

        T2 --> P1["planner/index (Timeline)"]
        T2 --> P2["planner/tasks (Tasks)"]
        T2 --> P3["planner/goals (Goals & Streaks)"]

        T4 --> L1["library/index (Subjects Hub)"]
        T4 --> L2["library/subject/[subjectId]"]
        T4 --> L3["library/topic/[topicId]"]
        T4 --> L4["library/notes/index"]
        T4 --> L5["library/notes/[noteId]"]

        T5 --> TU1["tutor/index (Tutor Hub)"]
        T5 --> TU2["tutor/[threadId] (Active Chat)"]
    end

    subgraph MODAL_GRP["(modals) Distraction-Free Runners & Sheets"]
        MODALS --> M_PROF["profile"]
        MODALS --> M_NOTIF["notifications/index"]
        MODALS --> M_NPREF["notifications/preferences"]
        MODALS --> M_GCAL["calendar-sync"]
        MODALS --> M_PLAN["plan-proposal"]
        MODALS --> M_TASK["task-editor"]
        MODALS --> M_QSET["quiz/setup"]
        MODALS --> M_QRUN["quiz/[quizId]/run"]
        MODALS --> M_QRES["quiz/[quizId]/results/[attemptId]"]
        MODALS --> M_FDECK["flashcards/deck/[deckId]"]
        MODALS --> M_FREV["flashcards/review/[deckId]"]
        MODALS --> M_ANA["analytics/index"]
        MODALS --> M_WREP["analytics/weekly-report/[reportId]"]
    end

    T1 -.->|"Header Actions"| M_PROF
    T1 -.->|"Header Bell"| M_NOTIF
    T1 -.->|"Quick Add / Edit"| M_TASK
    T1 -.->|"Weekly Banner"| M_WREP
    P1 -.->|"Generate AI Plan"| M_PLAN
    P1 -.->|"Add / Edit Task"| M_TASK
    P2 -.->|"Add / Edit Task"| M_TASK
    M_PROF -.->|"Integrations"| M_GCAL
    M_PROF -.->|"Notification Settings"| M_NPREF
    M_NOTIF -.->|"Gear Icon"| M_NPREF
    L2 -.->|"Generate Quiz"| M_QSET
    L2 -.->|"Open Deck"| M_FDECK
    L3 -.->|"Practice Weak Areas"| M_QSET
    L5 -.->|"Generate Quiz / Cards"| M_QSET
    M_QSET -->|"Start Attempt"| M_QRUN
    M_QRUN -->|"Submit"| M_QRES
    M_QRES -.->|"Ask AI Tutor"| TU2
    M_FDECK -->|"Start Review"| M_FREV
    T1 -.->|"View Analytics"| M_ANA
    M_ANA -->|"Open Report"| M_WREP
    M_WREP -.->|"Apply Focus"| M_PLAN
```

---

## 2. Expo Router File-System Mapping (`src/app/...` -> `src/features/...`)

Per the unidirectional dependency rule (`src/app/ -> src/features/<domain>/ -> src/shared/ -> src/core/`), route files under `mobile/src/app/` **never** contain business logic, API calls, or complex state. They extract and validate typed route parameters and render the corresponding screen exported from `src/features/<domain>/index.ts`.

### 2.1 Root & Auth Routes

| Expo Router File (`mobile/src/app/...`) | Route Role / Params | Target Screen / Module (`mobile/src/features/...`) |
| :--- | :--- | :--- |
| `_layout.tsx` | Root providers (`Redux`, `QueryClient`, `Theme`, `SafeArea`, `Toast`) + `AuthGate` | `src/core/auth/AuthGate.tsx` |
| `+not-found.tsx` | Unmatched route or invalid deep-link parameter fallback | `src/shared/ui/NotFoundScreen.tsx` |
| `(auth)/_layout.tsx` | Unauthenticated Stack navigator (`headerShown: false`) | Expo Router `Stack` |
| `(auth)/welcome.tsx` | Entry value proposition screen | `src/features/auth/screens/WelcomeScreen.tsx` |
| `(auth)/sign-in.tsx` | Query param: `redirect?: string` | `src/features/auth/screens/SignInScreen.tsx` |
| `(auth)/sign-up.tsx` | Query param: `redirect?: string` | `src/features/auth/screens/SignUpScreen.tsx` |
| `(auth)/forgot-password.tsx` | Password reset request flow | `src/features/auth/screens/ForgotPasswordScreen.tsx` |
| `(auth)/onboarding.tsx` | Multi-step academic & daily goal setup | `src/features/auth/screens/OnboardingScreen.tsx` |

### 2.2 Authenticated Tab Routes (`(tabs)`)

| Expo Router File (`mobile/src/app/...`) | Route Role / Params | Target Screen / Module (`mobile/src/features/...`) |
| :--- | :--- | :--- |
| `(tabs)/_layout.tsx` | Custom 5-tab bar + docked `FloatingTimerBar` host | `src/features/timer/components/FloatingTimerBar.tsx` |
| `(tabs)/index.tsx` | Tab 1: Today Dashboard | `src/features/dashboard/screens/TodayDashboardScreen.tsx` |
| `(tabs)/planner/_layout.tsx` | Tab 2: Plan nested Stack | Expo Router `Stack` |
| `(tabs)/planner/index.tsx` | Query param: `date?: string` (`YYYY-MM-DD`) | `src/features/planner/screens/StudyPlannerScreen.tsx` |
| `(tabs)/planner/tasks.tsx` | Query param: `filter?: 'upcoming' \| 'overdue' \| 'completed'` | `src/features/tasks/screens/TasksListScreen.tsx` |
| `(tabs)/planner/goals.tsx` | Daily/weekly goals & streaks | `src/features/goals/screens/GoalsStreaksScreen.tsx` |
| `(tabs)/focus.tsx` | Tab 3: Query params: `taskId?: string`, `subjectId?: string` | `src/features/timer/screens/FocusRoomScreen.tsx` |
| `(tabs)/library/_layout.tsx` | Tab 4: Study Library nested Stack | Expo Router `Stack` |
| `(tabs)/library/index.tsx` | Subjects & mastery hub | `src/features/subjects/screens/LibraryHubScreen.tsx` |
| `(tabs)/library/subject/[subjectId].tsx` | Path param: `subjectId: string` | `src/features/subjects/screens/SubjectDetailScreen.tsx` |
| `(tabs)/library/topic/[topicId].tsx` | Path param: `topicId: string` | `src/features/mastery/screens/TopicMasteryScreen.tsx` |
| `(tabs)/library/notes/index.tsx` | Query param: `subjectId?: string` | `src/features/notes/screens/NotesBrowserScreen.tsx` |
| `(tabs)/library/notes/[noteId].tsx` | Path param: `noteId: string` (`'new'` for creation) | `src/features/notes/screens/NoteEditorScreen.tsx` |
| `(tabs)/tutor/_layout.tsx` | Tab 5: AI Tutor nested Stack | Expo Router `Stack` |
| `(tabs)/tutor/index.tsx` | Query param: `subjectId?: string` | `src/features/tutor/screens/TutorHubScreen.tsx` |
| `(tabs)/tutor/[threadId].tsx` | Path param: `threadId: string`; Query: `noteId?: string` | `src/features/tutor/screens/TutorChatScreen.tsx` |

### 2.3 Modal & Full-Screen Runner Routes (`(modals)`)

| Expo Router File (`mobile/src/app/...`) | Route Role / Params | Target Screen / Module (`mobile/src/features/...`) |
| :--- | :--- | :--- |
| `(modals)/profile.tsx` | Profile, theme & account security | `src/features/auth/screens/ProfileSettingsScreen.tsx` |
| `(modals)/notifications/index.tsx` | Notifications inbox | `src/features/notifications/screens/NotificationsInboxScreen.tsx` |
| `(modals)/notifications/preferences.tsx` | Push/email schedules & quiet hours | `src/features/notifications/screens/NotificationPreferencesScreen.tsx` |
| `(modals)/calendar-sync.tsx` | Google Calendar OAuth & calendar toggles | `src/features/calendar/screens/CalendarSyncScreen.tsx` |
| `(modals)/plan-proposal.tsx` | Query param: `proposalId?: string` | `src/features/planner/screens/PlanProposalSheet.tsx` |
| `(modals)/task-editor.tsx` | Query params: `taskId?: string`, `subjectId?: string` | `src/features/tasks/screens/TaskEditorSheet.tsx` |
| `(modals)/quiz/setup.tsx` | Query params: `subjectId?: string`, `topicId?: string`, `noteId?: string` | `src/features/quizzes/screens/QuizSetupScreen.tsx` |
| `(modals)/quiz/[quizId]/run.tsx` | Path param: `quizId: string` | `src/features/quizzes/screens/QuizRunnerScreen.tsx` |
| `(modals)/quiz/[quizId]/results/[attemptId].tsx` | Path params: `quizId: string`, `attemptId: string` | `src/features/quiz-attempts/screens/QuizResultsScreen.tsx` |
| `(modals)/flashcards/deck/[deckId].tsx` | Path param: `deckId: string` | `src/features/flashcards/screens/FlashcardDeckScreen.tsx` |
| `(modals)/flashcards/review/[deckId].tsx` | Path param: `deckId: string` | `src/features/flashcards/screens/FlashcardReviewScreen.tsx` |
| `(modals)/analytics/index.tsx` | Query param: `range?: '7d' \| '30d' \| 'semester'` | `src/features/analytics/screens/AnalyticsScreen.tsx` |
| `(modals)/analytics/weekly-report/[reportId].tsx` | Path param: `reportId: string` | `src/features/analytics/screens/WeeklyReportScreen.tsx` |

> **Param Rule**: Route params MUST contain primitive IDs and simple enums only — never serialized domain objects. Screens fetch/read data via TanStack Query using the ID.

---

## 3. Transition, Presentation & Gesture Lock Rules

| Route / Group | Expo Router `presentation` | `animation` | Gesture / Back-Swipe Rule | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| `(auth)/*` (except `onboarding`) | `card` | `default` | `gestureEnabled: true` | Standard back navigation between `welcome`, `sign-in`, `sign-up`, `forgot-password`. |
| `(auth)/onboarding` | `card` | `slide_from_right` | **Locked**: `gestureEnabled: false`; Android `BackHandler` disabled | Prevents returning to `sign-in`/`sign-up` once session is authenticated in `onboarding` state. |
| `(tabs)/*` nested Stacks (`planner`, `library`, `tutor`) | `card` | `default` | `gestureEnabled: true` | Standard iOS swipe-back and Android hardware back within tab stacks. |
| `(tabs)/focus` | Tab root | `none` (tab switch) | Tab bar remains active | Switching tabs while timer runs preserves `timerSlice` in RTK and displays `FloatingTimerBar` above the tab bar. |
| `(modals)/task-editor`, `plan-proposal`, `profile`, `calendar-sync`, `notifications/*`, `quiz/setup`, `flashcards/deck/*`, `analytics/*` | `modal` (or `formSheet` on iOS 16+ for `task-editor` & `plan-proposal`) | `slide_from_bottom` | `gestureEnabled: true` (unless `plan-proposal` is `isSubmitting`) | Native sheet dismissal; `plan-proposal` disables swipe-dismiss while an approval mutation is in flight. |
| `(modals)/quiz/[quizId]/run` | `fullScreenModal` | `slide_from_bottom` | **Locked**: `gestureEnabled: false`; Android `BackHandler` intercepted | **Accidental Exit Guard**: Prevents losing in-progress answers via edge swipe. Explicit `Exit` button triggers confirmation alert; local draft answers remain in `AsyncStorage`. |
| `(modals)/flashcards/review/[deckId]` | `fullScreenModal` | `slide_from_bottom` | **Locked**: `gestureEnabled: false`; Android `BackHandler` intercepted | **Accidental Exit Guard**: Prevents interrupting active recall / 3D card flip gestures. Explicit `End Session` flushes queued ratings and exits cleanly. |
| `(modals)/quiz/[quizId]/results/[attemptId]` | `fullScreenModal` | `fade` | `gestureEnabled: false`; `Done` routes to `/(tabs)` or `library` | Prevents swiping back into a completed, already-submitted quiz runner. |

---

## 4. Auth-Guard & Deep-Link Resolution Flow

### 4.1 AuthGate State Machine
Root `mobile/src/app/_layout.tsx` mounts `AuthGate`, which subscribes to `auth.status` (`hydrating | unauthenticated | onboarding | authenticated`) from `core/auth`:

1. **`hydrating`**: Renders branded splash/loading shell while `core/auth` checks `expo-secure-store` for a valid refresh token and hydrates `GET /auth/me`. Deep links arriving during `hydrating` are buffered in `pendingDeepLink` (in-memory) until hydration resolves.
2. **`unauthenticated`**: Redirects via `router.replace('/(auth)/welcome')` (or `/(auth)/sign-in` if `pendingDeepLink` is present). Preserves `pendingDeepLink` for post-login replay.
3. **`onboarding`**: Redirects via `router.replace('/(auth)/onboarding')`. Once onboarding completes, transitions to `authenticated` and replays `pendingDeepLink` if present, otherwise enters `/(tabs)`.
4. **`authenticated`**: Allows navigation across `(tabs)` and `(modals)`. Replays and clears `pendingDeepLink` once mounted.

### 4.2 Deep-Link Resolution Flow (`studyflow://...` & Universal Links)

```mermaid
sequenceDiagram
    participant OS as iOS/Android OS (studyflow:// or https://)
    participant EXP as Expo Router + Linking
    participant GATE as Root AuthGate
    participant ZOD as DeepLink Param Validator
    participant NAV as Target Screen

    OS->>EXP: Open URL (e.g. studyflow://quiz/abc123)
    EXP->>ZOD: Validate route pattern & primitive IDs
    alt Malformed URL or Invalid ID format
        ZOD-->>EXP: Validation failed
        EXP->>NAV: Render +not-found.tsx
    else Valid Route & Params
        ZOD-->>GATE: Normalized internal path + params
        alt auth.status == hydrating
            GATE->>GATE: Store in pendingDeepLink & wait
        else auth.status == unauthenticated
            GATE->>GATE: Store in pendingDeepLink
            GATE->>NAV: router.replace('/(auth)/sign-in')
            Note over GATE,NAV: After Sign-In -> replay pendingDeepLink
        else auth.status == onboarding
            GATE->>GATE: Store in pendingDeepLink
            GATE->>NAV: router.replace('/(auth)/onboarding')
        else auth.status == authenticated
            GATE->>NAV: Navigate to target route (push/replace)
        end
    end
```

### 4.3 Deep-Link Validation Rules
- **OAuth Callback Exception**: `studyflow://oauth/google-calendar/callback?code=...&state=...` requires an `authenticated` session; if `unauthenticated`, it is **rejected** (never buffered across login) to prevent CSRF/session-fixation across accounts.
- **ID Format Validation**: Dynamic path segments (`subjectId`, `topicId`, `quizId`, `attemptId`, `deckId`, `noteId`, `threadId`, `reportId`) are validated with Zod (`z.string().regex(/^[a-f\d]{24}$/i)` for MongoDB ObjectIds, or `'new'` where explicitly allowed such as `noteId`). Invalid IDs route immediately to `+not-found.tsx`.
- **Query Param Sanitization**: Optional query params (`date`, `filter`, `range`, `taskId`) are parsed with safe fallbacks so malformed query strings degrade gracefully to default tab views instead of crashing.
