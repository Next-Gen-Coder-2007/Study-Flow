# StudyFlow — Mobile Navigation & UX Specification (Phase 1)

> **Owner**: Mobile UI/UX Designer  
> **Status**: Phase 1 Baseline Specification  
> **Applies To**: React Native + Expo + Expo Router + TypeScript + React Native Reanimated  
> **Design Ethos**: Calm, focused, high-contrast academic companion — never a cluttered student CRUD app.

---

## 1. Complete Expo Router Navigation Tree

StudyFlow uses **Expo Router** file-based routing under `apps/mobile/app/` with strict auth route guards, a 5-tab primary workspace, nested feature stacks, and purpose-built modal sheets for focused workflows (e.g., Pomodoro Focus, Quiz Runner, Flashcard Review, AI Plan Approval).

```text
apps/mobile/app/
├── _layout.tsx                         # Root Stack: ThemeProvider, SafeAreaProvider, AuthGate, QueryClient, Toast/Banner host
├── +not-found.tsx                      # Fallback route for invalid deep links
│
├── (auth)/                             # Unauthenticated & Onboarding Group (headerShown: false)
│   ├── _layout.tsx                     # Auth Stack
│   ├── welcome.tsx                     # Value proposition + Sign In / Create Account
│   ├── sign-in.tsx                     # Email/Password + Google OAuth sign-in
│   ├── sign-up.tsx                     # Account creation + terms consent
│   ├── forgot-password.tsx             # Password reset request & confirmation
│   └── onboarding.tsx                  # Multi-step setup: academic level, initial subjects, daily study goal
│
├── (tabs)/                             # Authenticated Main Tab Navigator (5 tabs, persistent bottom bar)
│   ├── _layout.tsx                     # Custom token-driven TabBar (44pt+ targets, active indicator, live focus pill)
│   ├── index.tsx                       # Tab 1: Dashboard ("Today")
│   ├── planner/                        # Tab 2: Plan Stack
│   │   ├── _layout.tsx
│   │   ├── index.tsx                   # Study Planner (Daily/Weekly timeline + AI plan trigger)
│   │   ├── tasks.tsx                   # Academic Tasks list & filters
│   │   └── goals.tsx                   # Daily & Weekly Goals configuration & streak view
│   ├── focus.tsx                       # Tab 3: Focus Room & Pomodoro Timer
│   ├── library/                        # Tab 4: Study Library Stack
│   │   ├── _layout.tsx
│   │   ├── index.tsx                   # Subjects & Topics hub + Mastery overview
│   │   ├── subject/[subjectId].tsx     # Subject Detail (Topics, Notes, Flashcards, Quizzes)
│   │   ├── topic/[topicId].tsx         # Topic Mastery Detail (Confidence decay, weak areas, practice CTA)
│   │   └── notes/
│   │       ├── index.tsx               # Notes & Learning Materials browser
│   │       └── [noteId].tsx            # Note Editor / PDF & Material Viewer + RAG indexing status
│   └── tutor/                          # Tab 5: AI Study Tutor Stack
│       ├── _layout.tsx
│       ├── index.tsx                   # AI Tutor conversation list & quick-start prompts
│       └── [threadId].tsx              # Active AI Tutor chat (Socratic mode, citations, step-by-step)
│
├── (modals)/                           # Full-screen & Sheet Modals (presentation: 'modal' / 'formSheet')
│   ├── profile.tsx                     # Profile, Academic Preferences & Account Security
│   ├── notifications/
│   │   ├── index.tsx                   # Notifications Inbox (reminders, mastery nudges, weekly digest)
│   │   └── preferences.tsx             # Push & Email notification schedules + quiet hours
│   ├── calendar-sync.tsx               # Google Calendar OAuth connection, calendar selection & sync status
│   ├── plan-proposal.tsx               # Human-in-the-loop AI Study Plan / Reschedule Approval Sheet
│   ├── task-editor.tsx                 # Create / Edit Academic Task sheet
│   ├── quiz/
│   │   ├── setup.tsx                   # AI Quiz Engine configurator (subject, topic, formats, difficulty)
│   │   ├── [quizId]/run.tsx            # Distraction-free Quiz Runner (MCQ, multi-select, theory, numerical, code)
│   │   └── [quizId]/results/[attemptId].tsx # Quiz Evaluation, rubric breakdown & mastery delta
│   ├── flashcards/
│   │   ├── deck/[deckId].tsx           # Flashcard Deck overview & card list
│   │   └── review/[deckId].tsx         # Spaced Repetition Review Session (SM-2 / FSRS flip & rating)
│   └── analytics/
│       ├── index.tsx                   # Study Velocity, Consistency Streaks & Subject Breakdown
│       └── weekly-report/[reportId].tsx # AI Weekly Academic Progress Report & next-week actions
```

### 1.1 Navigation Pattern Decisions
- **5-Tab Ceiling**: Primary navigation is capped at 5 tabs (`Today`, `Plan`, `Focus`, `Study`, `Tutor`) so every tab target exceeds `44×44pt` on `320pt`–`375pt` screens without label truncation.
- **Distraction-Free Runners as Modals**: Quiz Runner, Flashcard Review, and AI Plan Approval open as modal routes (`(modals)/...`) to hide the bottom tab bar, prevent accidental tab-switch data loss, and keep focus on the active cognitive task.
- **Persistent Focus Mini-Bar**: When a Pomodoro/Focus timer is running and the user navigates away from `(tabs)/focus`, a compact `48pt` floating/docked live pill sits above the tab bar with elapsed/remaining time and a single tap to return to `Focus`.

### 1.2 Deep-Link URL Schemes (`studyflow://`)
Universal links (`https://app.studyflow.edu/...`) and custom scheme (`studyflow://...`) map 1:1 to Expo Router paths:

| Deep Link URL | Target Route | Auth Guard Behavior |
| :--- | :--- | :--- |
| `studyflow://today` | `/(tabs)` | If unauthenticated -> `/(auth)/sign-in?redirect=/(tabs)` |
| `studyflow://planner?date=YYYY-MM-DD` | `/(tabs)/planner` | Preserves `date` param post-login |
| `studyflow://tasks/new` | `/(modals)/task-editor` | Opens task sheet after auth |
| `studyflow://focus?taskId=...` | `/(tabs)/focus` | Pre-binds task to Focus timer |
| `studyflow://tutor/:threadId` | `/(tabs)/tutor/[threadId]` | Opens specific AI Tutor thread |
| `studyflow://quiz/:quizId` | `/(modals)/quiz/[quizId]/run` | Starts or resumes quiz attempt |
| `studyflow://quiz/:quizId/results/:attemptId` | `/(modals)/quiz/[quizId]/results/[attemptId]` | Opens graded evaluation |
| `studyflow://flashcards/:deckId/review` | `/(modals)/flashcards/review/[deckId]` | Opens due spaced-repetition queue |
| `studyflow://notes/:noteId` | `/(tabs)/library/notes/[noteId]` | Opens note or PDF material |
| `studyflow://reports/:reportId` | `/(modals)/analytics/weekly-report/[reportId]` | Opens weekly AI progress report |
| `studyflow://oauth/google-calendar/callback` | `/(modals)/calendar-sync` | Handles OAuth 2.0 PKCE/code exchange |
| `studyflow://notifications` | `/(modals)/notifications` | Opens notification inbox |

---

## 2. Screen-by-Screen Inventory & 4-State Specifications

Every screen below explicitly defines **Loading**, **Empty**, **Error**, and **Success** states. No placeholder buttons or fake dummy data are permitted.

---

### Module 1: Authentication & Profile

#### 1.1 Welcome (`/(auth)/welcome`)
- **Purpose**: Calm first impression explaining StudyFlow's core value (focused study, adaptive quizzes, AI tutor).
- **Primary Actions**: `Get Started` (push `sign-up`), `I already have an account` (push `sign-in`).
- **Required Data**: Static app branding; checks secure storage for existing session token on mount.
- **4 States**:
  - **Loading**: Centered brand mark with subtle opacity pulse while checking stored refresh token.
  - **Empty**: N/A (entry screen).
  - **Error**: Inline banner if session restore failed due to corrupted storage, with `Continue to Sign In`.
  - **Success**: Clean hero illustration/vector, 3 concise value bullets, bottom-pinned `Get Started` primary button + `Sign In` ghost button.

#### 1.2 Sign In (`/(auth)/sign-in`) & Sign Up (`/(auth)/sign-up`)
- **Purpose**: Authenticate via email/password or Google OAuth.
- **Primary Actions**: `Sign In` / `Create Account`, `Continue with Google`, `Forgot Password?`.
- **Required Data**: Form inputs (`email`, `password`, `fullName` on sign-up), Zod validation errors, auth mutation state.
- **4 States**:
  - **Loading**: Button inline spinner + disabled inputs during submission (prevents double-submit).
  - **Empty**: Clean form with clear placeholders and password visibility toggle (`44×44pt`).
  - **Error**: Field-level inline validation (`border.error` + icon + message) and top form banner for auth failures (e.g., invalid credentials, rate-limited) with `Try Again`.
  - **Success**: Navigates to `/(auth)/onboarding` (new user) or `/(tabs)` (returning user, or deep-link `redirect`).

#### 1.3 Forgot Password (`/(auth)/forgot-password`)
- **Purpose**: Request a password reset email securely.
- **Primary Actions**: `Send Reset Link`, `Back to Sign In`.
- **Required Data**: `email` input.
- **4 States**:
  - **Loading**: Primary CTA shows spinner.
  - **Empty**: Single email input + helper copy.
  - **Error**: Inline email validation or network retry banner.
  - **Success**: Confirmation card ("If an account exists for that email, a reset link is on the way") + `Back to Sign In`.

#### 1.4 Onboarding (`/(auth)/onboarding`)
- **Purpose**: Capture academic level, initial subjects (minimum 1), and daily focus goal so Dashboard & Planner are immediately useful.
- **Primary Actions**: Step `Next`, `Skip for now` (defaults to 60 min/day goal), `Finish Setup`.
- **Required Data**: Academic level enum, subject chips/custom input, daily minutes slider (`15`–`360` min).
- **4 States**:
  - **Loading**: Skeleton chips if fetching suggested subjects; spinner on final save.
  - **Empty**: Pre-populated selectable subject chips + `+ Add Custom Subject` input.
  - **Error**: Non-blocking alert banner if profile save fails, with `Retry Save`.
  - **Success**: Smooth horizontal step progress bar; saves preferences and enters `/(tabs)`.

#### 1.5 Profile & Settings (`/(modals)/profile`)
- **Purpose**: Manage academic profile, theme (`System` / `Light` / `Dark`), connected integrations, and sign out / account deletion.
- **Primary Actions**: Edit profile, toggle theme, open `calendar-sync`, open `notifications/preferences`, `Sign Out`, `Delete Account` (requires confirmation dialog).
- **Required Data**: User profile DTO, theme preference, calendar connection status.
- **4 States**:
  - **Loading**: Avatar circle + 4 list-row skeletons.
  - **Empty**: N/A (authenticated user always has profile; missing optional fields show `Add major / school`).
  - **Error**: Inline error card with `Retry` if profile fetch fails; `Sign Out` remains accessible.
  - **Success**: Grouped settings sections with clear status badges (`Connected` / `Not connected`), accessible switches, and destructive action confirmation.

---

### Module 2: Dashboard

#### 2.1 Today / Dashboard (`/(tabs)/index`)
- **Purpose**: Calm daily command center surfacing what matters *right now* without overwhelming the student.
- **Primary Actions**: `Start Focus` on top priority block, check off due task, open `AI Quiz` or `Flashcards Due` pill, tap `Weekly Report` banner when available.
- **Required Data**: Today's scheduled study blocks, due tasks (top 3), daily goal progress (`completedMinutes / targetMinutes`), due flashcard count, weak-topic nudge, unread weekly report flag.
- **4 States**:
  - **Loading**: Greeting header skeleton + Goal Ring skeleton (`88×88pt` circle) + 3 card skeletons matching timeline/task heights.
  - **Empty**: Welcoming zero-state card ("Your schedule is clear today") with two real CTAs: `Add a Task` (`/(modals)/task-editor`) and `Start a 25m Focus Session` (`/(tabs)/focus`).
  - **Error**: Recoverable error card ("Couldn't load today's summary") with `Retry` button; cached offline tasks/timer remain accessible.
  - **Success**:
    1. Header: Date, greeting, Notification bell (`44×44pt` with unread dot) + Profile avatar (`44×44pt`).
    2. Daily Goal Hero Card: Animated Reanimated progress ring + minutes studied + current streak badge.
    3. Up Next / Study Plan Card: Next scheduled block with `Start Focus` CTA.
    4. Due Tasks (max 3 shown, `View All` -> `/(tabs)/planner/tasks`).
    5. Quick Review Strip: `X Flashcards Due` & `Weak Topic: [Name]` actionable chips.

---

### Module 3: Subjects & Topics

#### 3.1 Study Library Hub (`/(tabs)/library/index`)
- **Purpose**: Central entry for all academic subjects, topic mastery summaries, notes, and flashcard decks.
- **Primary Actions**: `+ New Subject` (inline/sheet), tap subject card -> `subject/[subjectId]`, quick filter (`All`, `Needs Review`), jump to `Notes` or `AI Quiz`.
- **Required Data**: List of `Subject` objects with `topicCount`, `averageMastery`, `dueFlashcardsCount`, `colorToken`.
- **4 States**:
  - **Loading**: 4 two-column or full-width subject card skeletons.
  - **Empty**: Illustration + "No subjects added yet" + `Create Your First Subject` primary CTA.
  - **Error**: Inline error state with `Retry` button.
  - **Success**: Search bar + Subject cards showing subject color accent bar, title, topic count, mastery badge (icon + percentage + label), and due cards count.

#### 3.2 Subject Detail (`/(tabs)/library/subject/[subjectId]`)
- **Purpose**: Drill-down into a single subject's topics, notes, flashcard decks, and quizzes.
- **Primary Actions**: `+ Add Topic`, `Generate Quiz` (`/(modals)/quiz/setup?subjectId=...`), `Add Note`, tap topic -> `topic/[topicId]`.
- **Required Data**: `Subject` detail, `Topic[]` with mastery scores, linked `Note[]`, linked `Deck[]`.
- **4 States**:
  - **Loading**: Subject header skeleton + segmented tab skeleton + 4 topic row skeletons.
  - **Empty**: "No topics in [Subject] yet" + `Add First Topic` CTA.
  - **Error**: Error view with `Retry` and `Back to Library`.
  - **Success**: Subject header with overall mastery ring, segmented control (`Topics` | `Notes` | `Decks` | `Quizzes`), and interactive list rows.

---

### Module 4: Academic Tasks

#### 4.1 Academic Tasks (`/(tabs)/planner/tasks`)
- **Purpose**: Manage assignments, exams, readings, and deadlines with priority and subject filtering.
- **Primary Actions**: `+ Add Task` (`/(modals)/task-editor`), toggle completion checkbox (`44×44pt` hit area), filter by `Upcoming` / `Overdue` / `Completed`, swipe or tap to edit/delete.
- **Required Data**: `Task[]` (`id`, `title`, `subjectId`, `dueDate`, `priority`, `estimatedMinutes`, `status`).
- **4 States**:
  - **Loading**: Filter pill skeletons + 5 task row skeletons.
  - **Empty**: Per-filter empty state (e.g., "All caught up! No overdue tasks" or "No tasks yet" + `Create Task` CTA).
  - **Error**: Banner with `Retry`; optimistic offline task toggles queue cleanly.
  - **Success**: Grouped list (`Overdue`, `Today`, `This Week`, `Later`) with priority badge (icon + text, never color alone), due time, estimated duration, and subject tag.

#### 4.2 Task Editor Sheet (`/(modals)/task-editor`)
- **Purpose**: Create or edit an academic task with deadline, subject, priority, and time estimate.
- **Primary Actions**: `Save Task`, `Delete Task` (edit mode, with confirmation), `Cancel`.
- **Required Data**: Task DTO (if editing), user's `Subject[]` for picker.
- **4 States**:
  - **Loading**: Disabled `Save` with spinner while submitting.
  - **Empty**: Clean form with sensible defaults (Today + 1h, Medium priority, 30m estimate).
  - **Error**: Field-level validation errors (e.g., empty title) + submit error banner with `Retry`.
  - **Success**: Closes sheet and updates Task list & Dashboard via TanStack Query invalidation.

---

### Module 5: Daily & Weekly Goals

#### 5.1 Goals & Streaks (`/(tabs)/planner/goals`)
- **Purpose**: Set realistic daily/weekly study minute targets and track consistency streaks without toxic guilt.
- **Primary Actions**: Adjust Daily Goal (`15`–`360` min), adjust Weekly Goal (`1`–`40` hrs), toggle Study Days of week, `Save Goals`.
- **Required Data**: `GoalSettings`, `StreakStats` (`currentStreak`, `longestStreak`, `weeklyProgress[]`).
- **4 States**:
  - **Loading**: Goal card skeleton + 7-day bar chart skeleton.
  - **Empty**: Default onboarding goal shown with prompt "Customize your weekly rhythm" + `Set Goal` CTA.
  - **Error**: Inline error banner with `Retry`.
  - **Success**: Interactive 7-day ring/bar strip, streak card, and stepper/slider controls with immediate visual target feedback and explicit `Save` button when dirty.

---

### Module 6: Study Planner

#### 6.1 Study Planner (`/(tabs)/planner/index`)
- **Purpose**: Personalized daily & weekly study schedule combining StudyFlow blocks, due tasks, and Google Calendar events.
- **Primary Actions**: Switch `Day` / `Week` view, tap `Generate AI Study Plan` -> opens `/(modals)/plan-proposal`, tap study block -> `Start Focus` or `Reschedule`, tap `+` -> `task-editor`.
- **Required Data**: `StudyBlock[]`, `CalendarEvent[]` (read-only overlay if synced), `Conflict[]` warnings, selected date.
- **4 States**:
  - **Loading**: Date strip skeleton + vertical timeline block skeletons.
  - **Empty**: "No study blocks scheduled for [Date]" + `Generate AI Plan` primary CTA + `Add Task` secondary CTA.
  - **Error**: Timeline error card with `Retry`; conflict warnings clearly flagged with `Resolve Conflicts` CTA.
  - **Success**: Horizontal 7-day date strip, vertical time-blocked schedule with clear distinction between **StudyFlow Blocks** (solid accent border, interactive) and **Google Calendar Events** (muted surface, calendar icon, read-only), plus conflict badges.

#### 6.2 AI Plan Approval Sheet (`/(modals)/plan-proposal`)
- **Purpose**: Mandatory **human-in-the-loop approval gate** before AI creates, overwrites, or reschedules study blocks.
- **Primary Actions**: `Approve & Apply Plan`, `Adjust Constraints` (available hours, priority focus), `Discard Proposal`.
- **Required Data**: Proposed `StudyBlock[]` diff (`added`, `moved`, `removed`), conflict resolution summary, AI rationale.
- **4 States**:
  - **Loading**: AI generation progress state ("Analyzing deadlines, mastery & calendar...") with `Cancel` option.
  - **Empty**: Constraint selector form (dates, max hours/day, focus subjects) when opened fresh -> `Generate Proposal`.
  - **Error**: Clear explanation if AI timed out or no feasible slots exist, with `Adjust Hours` and `Retry`.
  - **Success**: Side-by-side / diff preview of proposed blocks with checkable/removable items, explicit impact summary ("Moves 2 blocks, adds 4 blocks"), and `Approve & Apply` primary CTA.

---

### Module 7: Focus Room & Timer

#### 7.1 Focus Room & Timer (`/(tabs)/focus`)
- **Purpose**: Distraction-free Pomodoro / custom study timer with background survival, offline logging, and session reflection.
- **Primary Actions**: Select Subject/Task (optional), choose mode (`Pomodoro 25/5`, `Deep 50/10`, `Custom`), `Start` / `Pause` / `Resume` / `End Session`, toggle ambient/keep-awake.
- **Required Data**: Active `FocusSession` (persisted in local storage + RTK for offline/background survival), `Subject[]`, `Task[]`, `BreakState`.
- **4 States**:
  - **Loading**: Ring skeleton while hydrating persisted timer state on cold launch.
  - **Empty (Idle)**: Ready-to-focus state with circular `240×240pt` timer ring, mode selector pills, optional `Link Subject/Task` selector, and large `Start Focus` CTA.
  - **Error**: Non-blocking banner if previous offline session failed to sync ("1 session saved locally — Retry Sync") — never blocks starting a new timer.
  - **Success (Active / Completed)**:
    - *Active*: Smooth Reanimated countdown ring, high-contrast tabular-nums timer (`56sp`), `Pause` + `Complete Early` controls, subtle breathing progress indicator.
    - *Completed*: Session summary card (minutes logged, streak contribution) + optional 1-tap `Log Break` or `Start Quiz on this Topic`.

---

### Module 8: Google Calendar

#### 8.1 Google Calendar Sync (`/(modals)/calendar-sync`)
- **Purpose**: Connect/disconnect Google Calendar via OAuth 2.0, choose which calendars to read/sync, and inspect sync health.
- **Primary Actions**: `Connect Google Calendar`, toggle individual calendars, `Sync Now`, `Disconnect Calendar` (with confirmation).
- **Required Data**: `CalendarConnectionStatus`, `GoogleCalendarList[]`, `lastSyncedAt`, `syncError`.
- **4 States**:
  - **Loading**: Connection card skeleton + calendar list skeletons.
  - **Empty (Not Connected)**: Clear privacy-first explanation ("StudyFlow reads your busy times to prevent double-booking and only writes blocks you approve") + `Connect Google Calendar` CTA.
  - **Error**: Token expired / revoked / network error banner with `Reconnect Google Account` or `Retry Sync`.
  - **Success**: Connected account email, `Last synced X min ago`, calendar toggle switches (`44pt` row height), and `Sync Now` button.

---

### Module 9: Notifications

#### 9.1 Notifications Inbox (`/(modals)/notifications/index`)
- **Purpose**: Actionable feed of study reminders, spaced-repetition due alerts, conflict alerts, and weekly report ready notices.
- **Primary Actions**: Tap notification -> deep-link to target screen, `Mark All Read`, open `Preferences` gear icon.
- **Required Data**: `NotificationItem[]` (`id`, `type`, `title`, `body`, `read`, `createdAt`, `deepLink`).
- **4 States**:
  - **Loading**: 5 notification row skeletons.
  - **Empty**: "You're all caught up" with bell-check icon and link to `Notification Preferences`.
  - **Error**: Error card with `Retry`.
  - **Success**: Chronological list with unread dot + subtle tint (`bg.elevated`), clear timestamp, and category icon.

#### 9.2 Notification Preferences (`/(modals)/notifications/preferences`)
- **Purpose**: Granular control over push & email reminders and quiet hours.
- **Primary Actions**: Toggle categories (`Study Block Reminders`, `Due Flashcards`, `Deadline Alerts`, `Weekly AI Report`), set Quiet Hours start/end, `Request OS Permission` if denied.
- **Required Data**: `NotificationPreferences`, OS push permission status.
- **4 States**:
  - **Loading**: 4 switch-row skeletons.
  - **Empty**: N/A (always populated with server defaults).
  - **Error**: Inline save error banner with `Retry`; OS permission denied shows `Open Device Settings` CTA.
  - **Success**: Clean grouped toggles with immediate optimistic feedback and quiet-hours time pickers.

---

### Module 10: AI Study Tutor

#### 10.1 AI Tutor Hub (`/(tabs)/tutor/index`)
- **Purpose**: Start a new grounded AI tutoring session or resume recent threads.
- **Primary Actions**: `New Tutor Session` (optionally scoped to Subject/Note), tap existing thread, tap quick-start chip (`Explain a concept`, `Walk through a problem`, `Socratic quiz me`).
- **Required Data**: `TutorThread[]` (`id`, `title`, `subjectId`, `updatedAt`, `lastMessagePreview`), `Subject[]`.
- **4 States**:
  - **Loading**: Quick-prompt chip skeletons + 4 thread row skeletons.
  - **Empty**: Welcoming AI Tutor intro explaining Socratic & grounded-notes mode + `Start Your First Session` CTA.
  - **Error**: Error card with `Retry`.
  - **Success**: Subject filter chips, quick-start prompt cards, and recent conversation list sorted by recency.

#### 10.2 Active AI Tutor Chat (`/(tabs)/tutor/[threadId]`)
- **Purpose**: Multi-turn Socratic & step-by-step tutoring grounded in the student's notes/PDFs with clickable citations.
- **Primary Actions**: Send message, attach/scope Note or PDF context, toggle `Socratic Mode` (guides with questions instead of giving answers), tap citation pill -> opens `notes/[noteId]`, copy/save explanation to Note.
- **Required Data**: `TutorMessage[]` (`role`, `content`, `citations[]`, `mode`), `attachedMaterials[]`, streaming/generating state.
- **4 States**:
  - **Loading**: Message bubble skeletons on thread load; animated 3-dot/shimmer AI thinking indicator during response generation.
  - **Empty (New Thread)**: Context banner ("Grounded in: [Subject/All Notes]") + 3 suggested starter prompts tailored to the subject.
  - **Error**: Failed message shows inline `Couldn't send — Tap to Retry` without losing user's typed text; rate-limit/quota errors show clear cooldown message.
  - **Success**: Keyboard-avoiding chat list, distinct user vs AI message surfaces, monospace/formatted code & math blocks, interactive citation chips (`[1] Lecture 4.pdf, p.3`), and `Save to Notes` action.

---

### Module 11: AI Quiz Engine

#### 11.1 Quiz Setup (`/(modals)/quiz/setup`)
- **Purpose**: Configure a calibrated multi-format quiz by subject, topic, difficulty, question count, and question types.
- **Primary Actions**: Select Subject & Topic(s), toggle formats (`MCQ`, `Multi-Select`, `Theoretical`, `Numerical`, `Programming/Debug`, `Case Study`), choose difficulty (`Adaptive`, `Foundational`, `Exam-Level`), `Generate Quiz`.
- **Required Data**: `Subject[]`, `Topic[]`, user's current mastery level (for `Adaptive` default).
- **4 States**:
  - **Loading**: Topic chip skeletons on load; dedicated generation progress card ("Crafting calibrated questions...") with `Cancel` on submit.
  - **Empty**: If student has no subjects/topics yet, shows guided prompt to `Add a Subject First` rather than broken empty pickers.
  - **Error**: Generation failure banner ("Quiz generation timed out") with `Retry` and `Reduce Question Count` suggestion.
  - **Success**: Clean single-scroll configurator with pinned bottom `Generate Quiz (N Questions)` CTA.

#### 11.2 Quiz Runner (`/(modals)/quiz/[quizId]/run`)
- **Purpose**: Distraction-free assessment interface supporting all StudyFlow question formats.
- **Primary Actions**: Select option(s) (MCQ/Multi-Select), type free-text (Theoretical/Case Study), enter number + unit (Numerical), write/edit code (Programming/Debug), `Previous` / `Next` / `Submit Quiz`, `Exit` (with unsaved-progress confirmation).
- **Required Data**: `Quiz` (`questions[]`, `timeLimitOptional`), local draft `answersMap`.
- **4 States**:
  - **Loading**: Question card skeleton + option skeletons.
  - **Empty**: N/A (a quiz always has >= 1 question; corrupted 0-question payload routes to Error state).
  - **Error**: Submission error preserves all local answers and presents `Retry Submit` banner.
  - **Success**: Top progress bar (`Question 3 of 10`), question-type badge, scrollable prompt/code block, format-specific accessible input widget, and bottom navigation bar (`Previous` / `Next` or `Submit Quiz`).

---

### Module 12: Quiz Attempts & Evaluation

#### 12.1 Quiz Results & Evaluation (`/(modals)/quiz/[quizId]/results/[attemptId]`)
- **Purpose**: Present deterministic & rubric-based grading, distractor explanations, partial credit, and topic mastery impact.
- **Primary Actions**: Expand/collapse question-by-question feedback, `Practice Weak Topics` (opens Quiz Setup or Flashcards), `Ask AI Tutor About This` (opens Tutor pre-seeded with missed question), `Done`.
- **Required Data**: `QuizAttemptEvaluation` (`scorePercent`, `earnedPoints`, `totalPoints`, `masteryDeltas[]`, `questionResults[]` with rubric breakdown / unit tolerance / test-case results).
- **4 States**:
  - **Loading**: Score summary ring skeleton + 3 evaluation card skeletons (or "Grading your written/code responses..." polling state).
  - **Empty**: N/A (attempt always has evaluation payload).
  - **Error**: Error card with `Retry Loading Results`.
  - **Success**:
    - Score Hero Card (animated ring + icon + score + mastery delta pill `+4% Calculus`).
    - Question Filter (`All` | `Incorrect` | `Partial`).
    - Per-question cards showing user answer, expected answer, and specific feedback (MCQ distractor rationale, numerical sig-fig/unit note, rubric criteria met, or code test-case pass/fail list).

---

### Module 13: Flashcards

#### 13.1 Flashcard Deck Detail (`/(modals)/flashcards/deck/[deckId]`)
- **Purpose**: View deck mastery, due count, and manage cards (create, edit, AI-generate from note).
- **Primary Actions**: `Start Review (N Due)`, `+ Add Card`, `Generate Cards from Note`, tap card to edit.
- **Required Data**: `FlashcardDeck`, `Flashcard[]` (`front`, `back`, `nextReviewAt`, `state`).
- **4 States**:
  - **Loading**: Header stats skeleton + 5 card row skeletons.
  - **Empty**: "No flashcards in this deck yet" + `Add First Card` & `Generate from Notes` CTAs.
  - **Error**: Error card with `Retry`.
  - **Success**: Deck summary (Due / Learning / Mastered counts), pinned `Start Review` button (disabled with clear label `No Cards Due` if 0 due, or offers `Practice Ahead`), and searchable card list.

#### 13.2 Spaced Repetition Review (`/(modals)/flashcards/review/[deckId]`)
- **Purpose**: Focused SM-2 / FSRS active recall session with 3D Reanimated card flip.
- **Primary Actions**: `Tap to Flip` (reveals answer), rate recall (`Again`, `Hard`, `Good`, `Easy` with next-interval preview e.g. `4d`), `End Session`.
- **Required Data**: Due `Flashcard[]` queue, offline rating queue.
- **4 States**:
  - **Loading**: Single centered card skeleton.
  - **Empty (Session Complete)**: Celebratory calm completion card ("All due cards reviewed!") with session stats and `Back to Deck` CTA.
  - **Error**: Offline-first resilience: ratings queue locally and sync automatically; if initial queue load fails, shows `Retry`.
  - **Success**: Progress indicator (`4 / 15`), centered `Flashcard` surface (`minHeight: 320pt`), tap-to-flip Reanimated `rotateY` transition, and 4 thumb-friendly rating buttons (`48pt` height) appearing only after flip.

---

### Module 14: Notes & Learning Materials

#### 14.1 Notes & Materials Browser (`/(tabs)/library/notes/index`)
- **Purpose**: Organize markdown study notes and uploaded PDFs/materials, showing AI RAG indexing readiness.
- **Primary Actions**: `+ New Note`, `Upload PDF`, search notes, filter by Subject.
- **Required Data**: `Note[]` (`id`, `title`, `subjectId`, `type: 'note' | 'pdf'`, `ragStatus: 'indexed' | 'processing' | 'failed'`, `updatedAt`).
- **4 States**:
  - **Loading**: Search bar + 5 note card skeletons.
  - **Empty**: "Capture your lecture notes or upload PDFs for AI tutoring & quizzes" + `Create Note` + `Upload PDF`.
  - **Error**: Error banner with `Retry`.
  - **Success**: Filterable list with material type icon, subject tag, last edited timestamp, and subtle RAG status badge (`Ready for AI` / `Indexing...` / `Retry Index`).

#### 14.2 Note Editor / Material Viewer (`/(tabs)/library/notes/[noteId]`)
- **Purpose**: Read/edit markdown notes or view PDFs, and launch AI actions directly from the material.
- **Primary Actions**: Edit & auto-save note, `Ask AI Tutor` (opens Tutor grounded in this note), `Generate Quiz`, `Create Flashcards`.
- **Required Data**: `Note` content or signed PDF URL, `ragStatus`, `saveStatus`.
- **4 States**:
  - **Loading**: Title + paragraph skeletons (or PDF progress bar).
  - **Empty (New Note)**: Focused title input + body editor with subtle `Saved locally` indicator.
  - **Error**: Failed load shows `Retry`; failed auto-save keeps local draft and shows `Unsaved changes — Retry`.
  - **Success**: Clean reading/writing canvas with keyboard-avoiding toolbar and a compact bottom/header AI action bar (`Tutor` | `Quiz` | `Cards`).

---

### Module 15: Topic Mastery

#### 15.1 Topic Mastery Detail (`/(tabs)/library/topic/[topicId]`)
- **Purpose**: Transparent breakdown of per-topic mastery, confidence decay over time, and targeted remediation.
- **Primary Actions**: `Practice Weak Areas` (Quiz Setup pre-scoped to topic), `Review Flashcards`, `Ask AI Tutor`.
- **Required Data**: `TopicMastery` (`score`, `confidence`, `decayWarning`, `lastPracticedAt`, `accuracyTrend[]`, `weakSubtopics[]`).
- **4 States**:
  - **Loading**: Mastery gauge skeleton + trend card skeleton + action row skeletons.
  - **Empty (Unassessed Topic)**: "Not yet assessed" badge + encouraging copy ("Take a quick 5-question check to establish your baseline") + `Start Baseline Quiz` CTA.
  - **Error**: Error view with `Retry`.
  - **Success**: Mastery gauge (color + icon + tier label: `Foundational`, `Developing`, `Proficient`, `Mastered`), decay alert if stale (`Last practiced 14 days ago`), accuracy history sparkline, and 1-tap practice CTAs.

---

### Module 16: Analytics & Weekly Reports

#### 16.1 Progress Analytics (`/(modals)/analytics/index`)
- **Purpose**: Honest, motivating visibility into study velocity, consistency streaks, subject time distribution, and mastery trends.
- **Primary Actions**: Switch timeframe (`7D` | `30D` | `Semester`), tap subject bar to filter, open latest `Weekly AI Report`.
- **Required Data**: `AnalyticsSummary` (`totalMinutes`, `dailyAverage`, `streak`, `subjectBreakdown[]`, `masteryTrend[]`, `latestReportId`).
- **4 States**:
  - **Loading**: 2×2 KPI card skeletons + chart skeletons.
  - **Empty**: "Complete your first focus session or quiz to unlock analytics" + `Start Focus Session` CTA.
  - **Error**: Error card with `Retry`.
  - **Success**: 2×2 KPI grid, accessible bar/line charts with tap-to-inspect tooltips, subject time breakdown list, and `View Latest Weekly Report` card.

#### 16.2 Weekly AI Report (`/(modals)/analytics/weekly-report/[reportId]`)
- **Purpose**: Digestible weekly synthesis combining deterministic stats with Gemini-generated insights and concrete next-week action items.
- **Primary Actions**: `Apply Suggested Study Focus` (routes to `plan-proposal`), `Share / Export Summary`, navigate `Previous Week` / `Next Week`.
- **Required Data**: `WeeklyReport` (`weekRange`, `stats`, `wins[]`, `focusGaps[]`, `nextWeekActions[]`).
- **4 States**:
  - **Loading**: Report header skeleton + 3 narrative section skeletons.
  - **Empty**: "Your first weekly report will be generated on Sunday evening" (with current week's live progress preview).
  - **Error**: Error card with `Retry`.
  - **Success**: Structured narrative cards: `Week in Numbers`, `Key Wins`, `Areas Needing Attention`, and `Next Week Action Plan` with actionable deep links.

---

## 3. Design System Tokens

All components MUST consume semantic tokens from `theme.colors`, `theme.typography`, `theme.spacing`, `theme.radii`, and `theme.elevation`. **Zero inline hex colors or magic spacing numbers.**

### 3.1 Semantic Color Tokens (Light & Dark Themes)

> **Contrast Guarantee**: Every `text.*` token against its intended `bg.*` surface meets or exceeds **WCAG AA (4.5:1 normal text, 3.0:1 large text/UI components)**.

| Token | Light Mode | Dark Mode | Usage & Contrast Note |
| :--- | :--- | :--- | :--- |
| **`bg.primary`** | `#F8FAFC` | `#0B0F19` | Primary screen canvas (calm off-white / deep slate) |
| **`bg.secondary`** | `#F1F5F9` | `#111827` | Grouped sections, secondary containers, input backgrounds |
| **`bg.elevated`** | `#FFFFFF` | `#1E293B` | Cards, bottom sheets, tab bar, modals |
| **`bg.overlay`** | `rgba(15, 23, 42, 0.45)` | `rgba(2, 6, 23, 0.70)` | Modal backdrop scrim |
| **`text.primary`** | `#0F172A` | `#F8FAFC` | Primary headings & body (>= 14:1 contrast) |
| **`text.secondary`** | `#475569` | `#CBD5E1` | Supporting labels, metadata (>= 6.5:1 contrast) |
| **`text.tertiary`** | `#64748B` | `#94A3B8` | Placeholders, disabled labels (>= 4.5:1 on primary/elevated) |
| **`text.inverse`** | `#FFFFFF` | `#0F172A` | Text on solid `accent.primary` buttons |
| **`border.subtle`** | `#E2E8F0` | `#1E293B` | Card hairlines, list dividers |
| **`border.strong`** | `#CBD5E1` | `#334155` | Focused inputs, outlined buttons |
| **`accent.primary`** | `#2563EB` | `#3B82F6` | Primary CTAs, active tabs, selected states |
| **`accent.primarySoft`** | `#EFF6FF` | `rgba(59, 130, 246, 0.16)` | Selected chips, active pill backgrounds |
| **`accent.focus`** | `#0D9488` | `#14B8A6` | Focus timer ring, deep-work indicators (calm teal) |
| **`accent.ai`** | `#7C3AED` | `#A78BFA` | AI Tutor, AI Quiz & AI Plan badges (paired with sparkle icon) |
| **`accent.aiSoft`** | `#F5F3FF` | `rgba(167, 139, 250, 0.16)` | AI suggestion cards & citation pills |
| **`status.success`** | `#15803D` | `#22C55E` | Correct answers, completed goals, synced state |
| **`status.successSoft`** | `#F0FDF4` | `rgba(34, 197, 94, 0.15)` | Success banners |
| **`status.warning`** | `#B45309` | `#F59E0B` | Stale mastery decay, schedule conflicts, partial credit |
| **`status.warningSoft`** | `#FFFBEB` | `rgba(245, 158, 11, 0.15)` | Warning banners |
| **`status.error`** | `#B91C1C` | `#EF4444` | Form errors, incorrect quiz answers, destructive actions |
| **`status.errorSoft`** | `#FEF2F2` | `rgba(239, 68, 68, 0.15)` | Error banners |
| **`status.info`** | `#0369A1` | `#38BDF8` | Informational callouts |
| **`mastery.low`** | `#DC2626` | `#F87171` | 0–39% (always paired with `Needs Focus` label + icon) |
| **`mastery.mid`** | `#D97706` | `#FBBF24` | 40–74% (always paired with `Developing` label + icon) |
| **`mastery.high`** | `#15803D` | `#4ADE80` | 75–100% (always paired with `Proficient/Mastered` + icon) |

### 3.2 Typography Scale

Uses platform system sans-serif (`SF Pro` on iOS, `Roboto` on Android) for maximum legibility and zero bundle bloat, plus tabular numerals (`fontVariant: ['tabular-nums']`) for timers and scores.

| Token | Size (`sp`) | Line Height (`sp`) | Weight | Letter Spacing | Max Font Scale | Usage |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `type.timer` | `56` | `64` | `700` | `-1.0` | `1.15` | Focus Room countdown (`tabular-nums`) |
| `type.display` | `28` | `34` | `700` | `-0.5` | `1.3` | Screen hero titles, Quiz score % |
| `type.h1` | `22` | `28` | `700` | `-0.3` | `1.35` | Section & modal headers |
| `type.h2` | `18` | `24` | `600` | `-0.2` | `1.4` | Card titles, sub-headers |
| `type.h3` | `16` | `22` | `600` | `0` | `1.4` | List item titles, button labels |
| `type.body` | `15` | `22` | `400` | `0` | `1.5` | Primary reading text, AI Tutor chat |
| `type.bodySmall` | `13` | `18` | `400` | `0.1` | `1.5` | Supporting descriptions, metadata |
| `type.caption` | `11` | `15` | `500` | `0.3` | `1.4` | Badges, timestamps, tab labels |
| `type.mono` | `13` | `19` | `400` | `0` | `1.3` | Programming quiz & Tutor code blocks |

### 3.3 Spacing Grid (4pt / 8pt)

| Token | Value (`pt`) | Primary Usage |
| :--- | :---: | :--- |
| `space.0` | `0` | Reset |
| `space.1` | `4` | Tight icon-to-text gap, badge internal padding |
| `space.2` | `8` | Compact list gaps, inline chip spacing |
| `space.3` | `12` | Form field internal spacing, card element gaps |
| `space.4` | `16` | Standard screen horizontal gutter (`16pt`), card padding |
| `space.5` | `20` | Modal header/body padding |
| `space.6` | `24` | Section vertical separation |
| `space.8` | `32` | Major layout group separation |
| `space.12` | `48` | Empty state vertical breathing room |

### 3.4 Border Radii

| Token | Value (`pt`) | Usage |
| :--- | :---: | :--- |
| `radius.sm` | `8` | Badges, code blocks, small chips |
| `radius.md` | `12` | Inputs, standard buttons, list rows |
| `radius.lg` | `16` | Cards, subject tiles, flashcard surfaces |
| `radius.xl` | `24` | Bottom sheets, modal headers |
| `radius.full` | `9999` | Pills, avatars, circular progress rings |

### 3.5 Elevation & Surface Separation

- **Light Mode**: Soft, low-opacity shadows (`shadowColor: '#0F172A'`) paired with `1pt` `border.subtle`.
  - `elevation.none`: `elevation: 0`
  - `elevation.sm` (Cards): `shadowOpacity: 0.05`, `shadowRadius: 6`, `shadowOffset: { width: 0, height: 2 }`, Android `elevation: 2`.
  - `elevation.md` (Floating Focus Pill / Sticky CTA): `shadowOpacity: 0.10`, `shadowRadius: 12`, `shadowOffset: { width: 0, height: 4 }`, Android `elevation: 5`.
  - `elevation.lg` (Bottom Sheets / Modals): `shadowOpacity: 0.16`, `shadowRadius: 20`, `shadowOffset: { width: 0, height: 8 }`, Android `elevation: 10`.
- **Dark Mode**: Shadows are nearly invisible on `#0B0F19`; rely on **surface luminance stepping** (`bg.primary` -> `bg.secondary` -> `bg.elevated`) + `1pt` `border.subtle` for crisp hierarchy.

### 3.6 Reanimated Motion Guidelines

All animations run on the **UI thread** via `react-native-reanimated` worklets and MUST respect `useReducedMotion()`:

| Interaction | Motion Spec | Reduced-Motion Fallback |
| :--- | :--- | :--- |
| **Pomodoro & Goal Rings** | `withTiming(progress, { duration: 450, easing: Easing.out(Easing.cubic) })` on SVG `strokeDashoffset` | Instant `strokeDashoffset` update |
| **Flashcard 3D Flip** | `withSpring(isFlipped ? 180 : 0, { damping: 18, stiffness: 160 })` on `rotateY` + `perspective: 1000` | Crossfade opacity (`duration: 150`) |
| **Bottom Sheet / Proposal** | `withSpring` (`damping: 22, stiffness: 220, mass: 0.8`) | Instant / `150ms` fade |
| **Task Check / Quiz Feedback** | `withSequence(withSpring(0.96), withSpring(1))` micro-scale + haptic (`Haptics.impactAsync`) | Color/icon state change only |
| **Skeleton Shimmer** | Subtle `opacity` pulse (`0.45` <-> `0.85`, `duration: 900`, `withRepeat(..., -1, true)`) | Static `0.65` opacity |

---

## 4. Accessibility & Responsiveness Rules

### 4.1 Touch Targets & Thumb Ergonomics
- **Minimum Touch Target**: Every interactive element (buttons, checkboxes, tab items, close `×` buttons, calendar day pills) MUST be at least **`44×44pt`**.
- **Compact Icons**: When a visual icon is `20×20pt` or `24×24pt` (e.g., task checkbox, delete icon), apply `hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}` or wrap in a `44×44pt` `Pressable`.
- **Thumb Zone**: Primary screen CTAs (`Start Focus`, `Submit Quiz`, `Approve Plan`, `Save Task`) are pinned in the bottom thumb zone (`SafeAreaView` bottom-aware) rather than top-right header bars where possible.

### 4.2 WCAG AA Contrast & Non-Color Indicators
- Minimum **4.5:1** contrast for all body/caption text and **3.0:1** for large headings and non-text UI boundaries.
- **Never use color alone**:
  - *Quiz correctness*: Pair `status.success`/`status.error` with Checkmark/X icons and explicit `"Correct"` / `"Incorrect"` text.
  - *Topic mastery*: Pair `mastery.*` color with tier label (`Needs Focus`, `Developing`, `Proficient`) and numeric percentage.
  - *Schedule conflicts*: Pair `status.warning` border with warning triangle icon + `"Conflicts with [Event]"`.

### 4.3 Screen Reader & Live Region Standards
- Every icon-only button MUST define `accessibilityRole="button"` and `accessibilityLabel` (e.g., `"Close quiz"`, `"Pause focus timer"`).
- Form inputs MUST link labels and expose `accessibilityHint` / error text via `accessibilityState={{ invalid: hasError }}`.
- **Live Regions**:
  - Quiz immediate feedback banners use `accessibilityLiveRegion="polite"`.
  - Focus timer completion announces `"Focus session complete"` once (do **not** announce every second tick).
- **Decorative Elements**: Skeleton loaders and decorative illustrations set `importantForAccessibility="no-hide-descendants"` / `accessible={false}`.

### 4.4 Keyboard Avoidance & Safe Areas
- **Safe Areas**: All screens respect `useSafeAreaInsets()` for top notch/Dynamic Island and bottom home indicator; bottom tab bar adds `insets.bottom` padding cleanly.
- **Keyboard Avoidance**:
  - Auth forms, Task Editor, Note Editor, Theoretical/Numerical Quiz inputs, and AI Tutor chat wrap input regions in `KeyboardAvoidingView` (`behavior={Platform.OS === 'ios' ? 'padding' : 'height'}`) with `keyboardShouldPersistTaps="handled"` and `keyboardDismissMode="interactive"`.
  - Sticky bottom CTAs adjust above the keyboard or remain scrollable on small viewports (`< 667pt` height, e.g., iPhone SE).

### 4.5 Responsive Breakpoints & Font Scaling
- **Small Phones (`320pt`–`375pt` width)**:
  - Horizontal button groups wrap or stack vertically when text scales (`flexWrap: 'wrap'` or `flexDirection: 'column'` fallback).
  - Avoid multi-column dense tables; use stacked cards with clear vertical hierarchy.
  - Long subject/topic titles use `numberOfLines={2}` with `ellipsizeMode="tail"` inside flex rows (`flexShrink: 1`).
- **Large Phones & Tablets (`414pt+`)**:
  - Constrain primary reading/form content to `maxWidth: 640pt` centered horizontally so lines stay readable (`60–75` characters) on iPad/large Android devices.
- **Dynamic Type**: Support `allowFontScaling={true}` globally, capped only on oversized display numerals (`type.timer` at `1.15x`) to prevent circular ring overflow.
