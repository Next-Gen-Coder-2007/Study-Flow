# StudyFlow — Mobile Screen Specifications (Phase 2 — All 27 Screens)

> **Owner**: Mobile UI/UX Designer  
> **Status**: Phase 2 Complete Screen Blueprints  
> **Design System**: [design-system.md](file:///e:/Notes/docs/design/design-system.md)  
> **Navigation Baseline**: [navigation-and-ux-spec.md](file:///e:/Notes/docs/mobile/navigation-and-ux-spec.md)

Every screen below adheres to:
- **Default Light Theme** (`bg.primary: #F8FAFC`) with full **Dark Theme** parity (`#0B0F19`).
- **44×44pt minimum touch targets**, WCAG AA contrast, and non-color semantic pairing.
- **All 4 UI States** explicitly defined (Loading, Empty, Error, Success) with zero fake data or placeholder controls.

---

## Screen Index (27 Screens)

| # | Screen Name | Expo Router Route / Mode |
| :-: | :--- | :--- |
| 1 | Splash Screen | `/(auth)/welcome` (boot/hydration) & `app/_layout.tsx` |
| 2 | Onboarding | `/(auth)/onboarding` |
| 3 | Login and Registration | `/(auth)/sign-in` & `/(auth)/sign-up` |
| 4 | Forgot Password | `/(auth)/forgot-password` |
| 5 | Dashboard | `/(tabs)/index` |
| 6 | Subject List | `/(tabs)/library/index` |
| 7 | Subject Details | `/(tabs)/library/subject/[subjectId]` |
| 8 | Topic Details | `/(tabs)/library/topic/[topicId]` |
| 9 | Task Details | `/(tabs)/planner/tasks` (detail view / sheet) |
| 10 | Task Creation | `/(modals)/task-editor` |
| 11 | Daily Planner | `/(tabs)/planner/index` (`Day` mode) |
| 12 | Weekly Planner | `/(tabs)/planner/index` (`Week` mode) + `/(modals)/plan-proposal` |
| 13 | Focus Room | `/(tabs)/focus` (Idle / Setup state) |
| 14 | Active Timer | `/(tabs)/focus` (Active countdown state) |
| 15 | Session Summary | `/(tabs)/focus` (Completed reflection state) |
| 16 | AI Tutor Chat | `/(tabs)/tutor/[threadId]` & `/(tabs)/tutor/index` |
| 17 | AI Tutor Explanation View | `/(tabs)/tutor/[threadId]` (Expanded step-by-step / citation view) |
| 18 | Quiz Configuration | `/(modals)/quiz/setup` |
| 19 | Quiz Question Interface | `/(modals)/quiz/[quizId]/run` |
| 20 | Quiz Results | `/(modals)/quiz/[quizId]/results/[attemptId]` |
| 21 | Flashcards | `/(modals)/flashcards/deck/[deckId]` & `review/[deckId]` |
| 22 | Notes | `/(tabs)/library/notes/index` & `notes/[noteId]` |
| 23 | Analytics | `/(modals)/analytics/index` & `weekly-report/[reportId]` |
| 24 | Notifications | `/(modals)/notifications/index` |
| 25 | User Profile | `/(modals)/profile` |
| 26 | Settings | `/(modals)/profile` (Settings section) & `/(modals)/notifications/preferences` |
| 27 | Google Calendar Connection | `/(modals)/calendar-sync` |

---

## 1. Splash Screen
**Route**: `app/_layout.tsx` (AuthGate) → `/(auth)/welcome`

- **Layout**:
```text
+-----------------------------------+
|                                   |
|            [ Brand Mark ]         |
|              StudyFlow            |
|     Calm, focused academic flow   |
|                                   |
|        (subtle pulse / ring)      |
|                                   |
|   [ Get Started ] (when unauth)   |
|   [ I already have an account ]   |
+-----------------------------------+
```
- **Components Used**: Centered StudyFlow SVG emblem (`72×72pt`), `type.display` title, `type.bodySmall` tagline, Reanimated opacity pulse (`0.6 ↔ 1.0`), `AppButton` (`primary` + `ghost` on Welcome).
- **User Interactions**: Automatic session/token check on mount; when unauthenticated, `Get Started` and `I already have an account` become interactive (`48pt` height).
- **Navigation Behavior**: Authenticated with completed onboarding → `router.replace('/(tabs)')`. Authenticated without onboarding → `router.replace('/(auth)/onboarding')`. Unauthenticated → settles on `/(auth)/welcome`; `Get Started` pushes `sign-up`, `Sign In` pushes `sign-in`.
- **Loading State**: Centered brand mark with gentle `900ms` Reanimated opacity pulse while reading SecureStore refresh token.
- **Empty State**: N/A (boot & value-proposition entry screen).
- **Error State**: If SecureStore read or session refresh fails due to corrupted token, clears invalid local token and shows `InlineErrorBanner` ("Session expired — please sign in again") with `Continue to Sign In`.

---

## 2. Onboarding
**Route**: `/(auth)/onboarding`

- **Layout**:
```text
+-----------------------------------+
| [StepIndicator: ====----]  Skip   |
|                                   |
| What are you studying?            |
| Pick 1+ subjects to personalize   |
|                                   |
| [Calculus] [Physics] [CS] [Bio]   |
| [History]  [Econ]    [+ Custom]   |
|                                   |
| Daily Focus Goal: 60 min/day      |
| [ 15m -------●----------- 360m ]  |
|                                   |
| [         Finish Setup          ] |
+-----------------------------------+
```
- **Components Used**: `StepIndicator` (`3` steps: Academic Level → Initial Subjects → Daily Goal), selectable pill chips (`minHeight: 44pt`, `accent.primarySoft` when selected), `AppInput` for custom subject, `Slider` / `-`/`+` `44×44pt` stepper for daily minutes (`15–360`), pinned bottom `AppButton` (`primary`).
- **User Interactions**: Tap chips to multi-select subjects, tap `+ Custom` to add a subject inline, drag/step daily minutes, tap `Skip for now` (applies `60 min/day` default), tap `Next` / `Finish Setup`.
- **Navigation Behavior**: Back button steps backward within onboarding; `Finish Setup` persists profile preferences and calls `router.replace('/(tabs)')`.
- **Loading State**: `SkeletonLoader` chip grid while fetching suggested subjects; `Finish Setup` button shows inline spinner and disables inputs during save.
- **Empty State**: If user deselects all subjects, `Next` remains disabled with helper text `"Select at least 1 subject or tap Skip"`.
- **Error State**: `InlineErrorBanner` above bottom CTA if profile save fails (`"Couldn't save preferences"` + `Retry Save`), preserving all user selections.

---

## 3. Login and Registration
**Route**: `/(auth)/sign-in` & `/(auth)/sign-up`

- **Layout**:
```text
+-----------------------------------+
| [<]                               |
| Welcome back / Create account     |
|                                   |
| [ Full Name (Sign Up only)      ] |
| [ Email Address                 ] |
| [ Password              [Eye]   ] |
|                   Forgot Password?|
|                                   |
| [           Sign In             ] |
| ---------- or continue ---------- |
| [ G  Continue with Google       ] |
|                                   |
| New to StudyFlow? Create Account  |
+-----------------------------------+
```
- **Components Used**: `KeyboardAvoidingView` + `ScrollView`, `AppInput` (`text`, `email`, `password` with `44×44pt` visibility toggle), `AppButton` (`primary` submit, `secondary` Google OAuth, `ghost` mode switch & forgot-password link).
- **User Interactions**: Real-time Zod validation on blur/submit, toggle password visibility, tap Google OAuth (opens expo-auth-session PKCE flow), switch between Sign In and Sign Up.
- **Navigation Behavior**: Successful Sign In → `/(tabs)` (or preserved deep-link `redirect`). Successful Sign Up → `/(auth)/onboarding`. `Forgot Password?` → pushes `/(auth)/forgot-password`.
- **Loading State**: Submit button enters `loading` state (inline spinner + disabled form) to prevent double-submit; Google button shows spinner during OAuth exchange.
- **Empty State**: Clean form with clear placeholders and accessible field labels.
- **Error State**: Field-level `status.error` border + `AlertCircle` message below invalid fields; top `InlineErrorBanner` for auth/network/rate-limit errors (`"Invalid email or password"` / `"Too many attempts — try again shortly"`) with `Try Again`.

---

## 4. Forgot Password
**Route**: `/(auth)/forgot-password`

- **Layout**:
```text
+-----------------------------------+
| [<]  Reset Password               |
|                                   |
| Enter your account email and      |
| we'll send a reset link.          |
|                                   |
| [ Email Address                 ] |
|                                   |
| [        Send Reset Link        ] |
|         Back to Sign In           |
+-----------------------------------+
```
- **Components Used**: `AppInput` (`email`), `AppButton` (`primary` + `ghost`).
- **User Interactions**: Enter email, tap `Send Reset Link`, tap `Back to Sign In`.
- **Navigation Behavior**: Back arrow or `Back to Sign In` returns to `/(auth)/sign-in`.
- **Loading State**: `Send Reset Link` button shows spinner and disables input while request is in flight.
- **Empty State**: Clean email input with helper copy explaining the reset flow.
- **Error State**: Inline email format validation or `InlineErrorBanner` on network failure with `Retry`. On success, transitions to confirmation card (`MailCheck` icon + `"If an account exists, a reset link is on the way"`).

---

## 5. Dashboard
**Route**: `/(tabs)/index`

- **Layout**:
```text
+-----------------------------------+
| Mon, Dec 16         [Bell•] [Av]  |
| Good morning, Alex                |
|                                   |
| +-------------------------------+ |
| | (88pt Ring) 35 / 60 min today | |
| |  60%        🔥 5-day streak   | |
| +-------------------------------+ |
|                                   |
| UP NEXT                           |
| +-------------------------------+ |
| | | Calculus · Integration      | |
| | | 2:00 PM – 2:45 PM [Start >] | |
| +-------------------------------+ |
|                                   |
| DUE TASKS (3)          View All > |
| [ ] Problem Set 4 · Today 5pm     |
| [ ] Read Ch. 6 · Tomorrow         |
|                                   |
| QUICK REVIEW                      |
| [ 12 Cards Due ] [ Weak: Limits ] |
+-----------------------------------+
```
- **Components Used**: Header with `44×44pt` `Bell` (unread dot) & Avatar buttons, `AppCard` (`summary` Daily Goal Hero with `ProgressRing` `88pt` + streak badge), `AppCard` (`interactive` Up Next block with `Start Focus` CTA), `AppCard` (`task` list max 3), horizontal scrollable Quick Review chips, optional `Weekly Report Ready` banner.
- **User Interactions**: Pull-to-refresh, tap `Start Focus` (opens Focus Room pre-bound to block), tap task checkbox (optimistic completion + haptic), tap `View All` → Tasks, tap `Cards Due` → Flashcard Review, tap `Weak Topic` → Topic Details.
- **Navigation Behavior**: Root of Tab 1 (`Today`). `Bell` opens `/(modals)/notifications`; Avatar opens `/(modals)/profile`.
- **Loading State**: Greeting line skeleton + `88pt` circle skeleton + 3 card skeletons matching exact heights.
- **Empty State**: When no blocks/tasks/reviews exist today, displays `EmptyState` (`"Your schedule is clear today"`) with two real CTAs: `Add a Task` (`/(modals)/task-editor`) and `Start 25m Focus` (`/(tabs)/focus`).
- **Error State**: `ErrorState` card (`"Couldn't load today's summary"` + `Retry`); `OfflineBanner` appears if offline while cached tasks/timer remain usable.

---

## 6. Subject List
**Route**: `/(tabs)/library/index`

- **Layout**:
```text
+-----------------------------------+
| Study Library            [+ Add]  |
| [ Search subjects & notes...    ] |
| [ All ] [ Needs Review ] [ Notes ]|
|                                   |
| +-------------------------------+ |
| |▌Calculus II         78% Prof. | |
| | 8 topics · 12 cards due       | |
| +-------------------------------+ |
| +-------------------------------+ |
| |▌Organic Chemistry   38% Focus | |
| | 5 topics · 24 cards due       | |
| +-------------------------------+ |
+-----------------------------------+
```
- **Components Used**: Header `+ Add` `44×44pt` button, `SearchInput`, filter pill strip, `AppCard` (`subject` variant with `4pt` `subject.*` left bar, `MasteryBadge` with icon + %, topic count, due cards count), `AppSheet` for quick subject creation (name + 8-swatch color picker).
- **User Interactions**: Search subjects by name, filter `All` vs `Needs Review`, tap `+ Add` to create subject, tap `Notes` pill to jump to Notes browser, tap subject card to open Subject Details.
- **Navigation Behavior**: Root of Tab 4 (`Study`). Tapping a card pushes `/(tabs)/library/subject/[subjectId]`.
- **Loading State**: Search bar skeleton + 4 subject card skeletons (`88pt` height each).
- **Empty State**: `EmptyState` (`BookOpen` icon, `"No subjects added yet"`, `Create Your First Subject` CTA). For `Needs Review` filter with 0 results: `"All subjects are on track"`.
- **Error State**: `ErrorState` card with `Retry` button.

---

## 7. Subject Details
**Route**: `/(tabs)/library/subject/[subjectId]`

- **Layout**:
```text
+-----------------------------------+
| [<] Calculus II          [ Quiz ] |
| +-------------------------------+ |
| | (48pt Ring) 78% Proficient    | |
| | 8 Topics · 4 Notes · 2 Decks  | |
| +-------------------------------+ |
| [ Topics | Notes | Decks | Quiz ] |
|                                   |
| +-------------------------------+ |
| | Integration by Parts   82% >  | |
| | Last practiced 2d ago         | |
| +-------------------------------+ |
| +-------------------------------+ |
| | Taylor Series          35% >  | |
| | ⚠ Needs Focus · 14d stale     | |
| +-------------------------------+ |
|                     [ + Topic ]   |
+-----------------------------------+
```
- **Components Used**: Top bar with back button & `Generate Quiz` action, Subject Hero `AppCard` (`ProgressRing` `48pt` + `MasteryBadge`), `SegmentedTabs` (`Topics | Notes | Decks | Quizzes`), `AppCard` (`interactive` rows), floating/pinned `+ Add Topic` `AppButton`.
- **User Interactions**: Switch segmented tabs, tap `+ Topic` (opens inline/sheet creator), tap `Generate Quiz` (opens Quiz Config pre-scoped to subject), tap a Topic/Note/Deck/Quiz row.
- **Navigation Behavior**: Pushed onto `library` stack. Topic → `topic/[topicId]`, Note → `notes/[noteId]`, Deck → `/(modals)/flashcards/deck/[deckId]`, Quiz → `/(modals)/quiz/setup?subjectId=...`.
- **Loading State**: Header card skeleton + segmented bar skeleton + 4 list row skeletons.
- **Empty State**: Per-tab `EmptyState` (e.g., `"No topics in Calculus II yet"` + `Add First Topic` CTA; `"No notes yet"` + `Create Note` CTA).
- **Error State**: `ErrorState` with `Retry` and `Back to Library` buttons.

---

## 8. Topic Details
**Route**: `/(tabs)/library/topic/[topicId]`

- **Layout**:
```text
+-----------------------------------+
| [<] Taylor Series                 |
| Calculus II                       |
|                                   |
| +-------------------------------+ |
| | (88pt Ring) 35% Needs Focus   | |
| | ⚠ Confidence decaying (14d)   | |
| +-------------------------------+ |
|                                   |
| ACCURACY TREND                    |
| [ Minimal Sparkline Chart       ] |
|                                   |
| WEAK SUBTOPICS                    |
| • Remainder Estimation (25%)      |
| • Radius of Convergence (40%)     |
|                                   |
| [   Practice Weak Areas (Quiz)  ] |
| [ Review Cards ] [ Ask AI Tutor ] |
+-----------------------------------+
```
- **Components Used**: `ProgressRing` (`88pt` `mastery.*`), `MasteryBadge`, stale decay `status.warningSoft` callout banner, `LineChart` (minimal accuracy sparkline), weak subtopic list, primary `AppButton` (`Practice Weak Areas`) + 2 `secondary` action buttons (`Review Cards`, `Ask AI Tutor`).
- **User Interactions**: Tap data points on sparkline to inspect quiz score & date, tap `Practice Weak Areas` (opens Quiz Setup pre-scoped to topic), tap `Review Cards`, tap `Ask AI Tutor` (opens Tutor thread grounded in topic).
- **Navigation Behavior**: Pushed from Subject Details or Dashboard `Weak Topic` chip.
- **Loading State**: Mastery ring skeleton + chart skeleton (`140pt` height) + 3 button skeletons.
- **Empty State** (Unassessed Topic): `"Not yet assessed"` badge + `"Take a quick 5-question check to establish your baseline"` + `Start Baseline Quiz` primary CTA.
- **Error State**: `ErrorState` with `Retry` button.

---

## 9. Task Details
**Route**: `/(tabs)/planner/tasks` (Task Detail View / Sheet)

- **Layout**:
```text
+-----------------------------------+
| [<] Task Details         [ Edit ] |
|                                   |
| [✓] Problem Set 4: Integrals      |
| Subject: Calculus II              |
|                                   |
| +-------------------------------+ |
| | Due: Today, 5:00 PM           | |
| | Priority: ▲ High              | |
| | Estimate: 45 min              | |
| +-------------------------------+ |
|                                   |
| NOTES                             |
| Complete problems 1-12, odd only. |
|                                   |
| [   Start Focus on This Task    ] |
| [          Delete Task          ] |
+-----------------------------------+
```
- **Components Used**: Interactive completion toggle (`44×44pt`), `AppCard` (`summary` metadata rows with icon + label), priority badge (`icon + text`), `AppButton` (`primary` `Start Focus`, `destructiveSoft` `Delete Task`), `ConfirmDialog` on delete.
- **User Interactions**: Toggle completion checkbox, tap `Edit` (opens `/(modals)/task-editor` in edit mode), tap `Start Focus` (binds task to Focus Room), tap `Delete Task` (shows confirmation).
- **Navigation Behavior**: Opens from Tasks list or Dashboard due tasks. `Start Focus` routes to `/(tabs)/focus?taskId=...`.
- **Loading State**: Title skeleton + 3 metadata row skeletons.
- **Empty State**: If task notes are empty, displays subtle `"No notes added"` placeholder; never hides metadata.
- **Error State**: `ErrorState` (`"Task not found or couldn't load"`) with `Retry` and `Back to Tasks`.

---

## 10. Task Creation
**Route**: `/(modals)/task-editor`

- **Layout**:
```text
+-----------------------------------+
| [X] New Task / Edit Task          |
|-----------------------------------|
| Title *                           |
| [ e.g., Lab Report Draft        ] |
|                                   |
| Subject                           |
| [ Calculus II v ]                 |
|                                   |
| Due Date & Time                   |
| [ Dec 16, 2026 ] [ 5:00 PM ]      |
|                                   |
| Priority                          |
| [ Low ] [ Medium ] [ High ]       |
|                                   |
| Estimated Time: 30 min            |
| [ 15m ] [ 30m ] [ 45m ] [ 60m ]   |
|                                   |
| Notes (optional)                  |
| [ Multiline textarea...         ] |
|-----------------------------------|
| [           Save Task           ] |
+-----------------------------------+
```
- **Components Used**: `AppSheet` / Modal with `KeyboardAvoidingView`, `AppInput` (title), Subject picker pill/sheet, native Date/Time pickers (`44pt` row height), Priority `SegmentedTabs` (`Low | Medium | High` with icons), duration preset pills, `TextArea`, pinned `AppButton` (`Save Task`).
- **User Interactions**: Type title, pick subject, set due date/time, select priority & duration, tap `Save Task`. Unsaved changes prompt confirmation on `X` dismiss.
- **Navigation Behavior**: Presented as modal sheet (`formSheet`). On save, invalidates Tasks/Dashboard/Planner queries and dismisses.
- **Loading State**: `Save Task` button shows inline spinner and disables form during mutation.
- **Empty State**: Sensible defaults pre-filled (Today + 1h, Medium priority, 30m estimate) so single-tap creation is fast.
- **Error State**: Field-level `status.error` validation (e.g., `"Title is required"`) + `InlineErrorBanner` if API save fails with `Retry`.

---

## 11. Daily Planner
**Route**: `/(tabs)/planner/index` (`Day` mode)

- **Layout**:
```text
+-----------------------------------+
| Study Planner     [+ Task] [✨AI] |
| [ Day | Week ]        Dec 2026    |
| [M 14][T 15][W 16*][T 17][F 18]... |
|-----------------------------------|
| 09:00 | [GCal] Linear Algebra Lec |
|       | (muted, read-only)        |
| 11:00 | +-----------------------+ |
|       | |▌Calculus Study Block  | |
|       | | 60m · Focus   [Start] | |
|       | +-----------------------+ |
| 14:00 | ⚠ Conflict: Lab overlaps  |
|-----------------------------------|
| [    ✨ Generate AI Study Plan   ] |
+-----------------------------------+
```
- **Components Used**: `SegmentedTabs` (`Day | Week`), horizontal 7-day date strip (`44×44pt` day pills), vertical time-blocked timeline distinguishing **StudyFlow Blocks** (`bg.elevated`, `4pt` `subject.*` border, interactive) vs **Google Calendar Events** (`bg.secondary`, `Calendar` icon, read-only), conflict `status.warning` badge, pinned `Generate AI Study Plan` button.
- **User Interactions**: Tap day pill to switch date, tap StudyFlow block to `Start Focus` or `Reschedule`, tap conflict badge to resolve, tap `Generate AI Study Plan` → opens `/(modals)/plan-proposal`.
- **Navigation Behavior**: Root of Tab 2 (`Plan`). Sub-links to `Tasks` and `Goals` via header/quick tabs.
- **Loading State**: Date strip skeleton + 4 vertical timeline block skeletons.
- **Empty State**: `EmptyState` (`"No study blocks scheduled for Dec 16"`) with `Generate AI Plan` primary CTA + `Add Task` secondary CTA.
- **Error State**: `ErrorState` card with `Retry`; schedule conflicts remain visibly flagged with `Resolve Conflicts`.

---

## 12. Weekly Planner
**Route**: `/(tabs)/planner/index` (`Week` mode) + `/(modals)/plan-proposal` (AI Approval Sheet)

- **Layout**:
```text
+-----------------------------------+
| Study Planner     [+ Task] [✨AI] |
| [ Day | Week ]    Dec 14 – Dec 20 |
|-----------------------------------|
| Mon 14  · 90m planned  [2 blocks] |
| Tue 15  · 60m planned  [1 block ] |
| Wed 16* · 120m planned [3 blocks] |
|   |▌Calculus II (11:00–12:00)     |
|   |▌Physics Lab Prep (15:00–16:00)|
| Thu 17  · 0m planned   [+ Add   ] |
| ...                               |
|-----------------------------------|
| [    ✨ Generate AI Study Plan   ] |
+-----------------------------------+
```
- **Components Used**: `SegmentedTabs` (`Day | Week`), collapsible day summary cards showing total planned minutes + workload indicator, block preview pills, and `AppSheet` (`plan-proposal` for human-in-the-loop AI plan approval showing `Added` / `Moved` / `Removed` diff + `Approve & Apply` CTA).
- **User Interactions**: Expand/collapse days, tap a day to jump into `Day` view, tap `Generate AI Study Plan` to configure constraints and review/approve AI proposal before any schedule mutation.
- **Navigation Behavior**: Toggles within `/(tabs)/planner/index`; `plan-proposal` opens as `/(modals)/plan-proposal`.
- **Loading State**: 7 day-row skeletons (`56pt` height). In `plan-proposal`: AI thinking state (`"Balancing deadlines, mastery & calendar..."`) with `Cancel`.
- **Empty State**: `"Your week is open"` with `Generate AI Plan` primary CTA.
- **Error State**: `ErrorState` with `Retry`. In `plan-proposal`: `"Couldn't find feasible slots"` with `Adjust Available Hours` + `Retry`.

---

## 13. Focus Room
**Route**: `/(tabs)/focus` (Idle / Setup state)

- **Layout**:
```text
+-----------------------------------+
| Focus Room              [⚙ Mode]  |
|                                   |
| [ Pomodoro 25/5 ] [ Deep 50/10 ]  |
|                                   |
|       +-------------------+       |
|       |   (240pt Ring)    |       |
|       |      25:00        |       |
|       |   Ready to focus  |       |
|       +-------------------+       |
|                                   |
| [ Link Subject / Task (Optional) ]|
|                                   |
| [          Start Focus          ] |
+-----------------------------------+
```
- **Components Used**: `SegmentedTabs` / mode pills (`Pomodoro 25/5`, `Deep 50/10`, `Custom`), `ProgressRing` (`240pt`, `accent.focus`), `type.timer` (`56sp` `tabular-nums`), `AppCard` (`interactive` subject/task picker sheet), `AppButton` (`primary` `Start Focus`, `52pt` height).
- **User Interactions**: Switch timer preset (or open custom duration sheet), link an optional Subject or Task, tap `Start Focus`.
- **Navigation Behavior**: Tab 3 (`Focus`). Deep-link `studyflow://focus?taskId=...` pre-binds the linked task.
- **Loading State**: `240pt` circular ring skeleton while hydrating persisted timer state from local storage on cold launch.
- **Empty State** (Idle): Ready-to-focus state shown above; `"No subject linked"` is valid and never blocks starting a session.
- **Error State**: Non-blocking `InlineErrorBanner` if a previous offline session failed to sync (`"1 session saved locally — Retry Sync"`); never blocks starting a new focus session.

---

## 14. Active Timer
**Route**: `/(tabs)/focus` (Active countdown state)

- **Layout**:
```text
+-----------------------------------+
| Calculus II · Integration         |
| Focus Session · Round 1 of 4      |
|                                   |
|       +-------------------+       |
|       |   (240pt Ring)    |       |
|       |      18:42        |       |
|       |     Focusing      |       |
|       +-------------------+       |
|                                   |
|   [  Pause  ]   [ Complete Early ]|
|   [ Keep Screen Awake: ON ]       |
+-----------------------------------+
```
- **Components Used**: Reanimated `ProgressRing` (`240pt`, smooth `strokeDashoffset` countdown), `type.timer` (`56sp` `tabular-nums`), `AppButton` (`secondary` `Pause`/`Resume` + `ghost`/`secondary` `Complete Early`), Keep-Awake toggle (`44pt` row).
- **User Interactions**: `Pause` / `Resume` timer, `Complete Early` (opens `ConfirmDialog` if `< 1 min` or logs elapsed minutes), toggle Keep-Awake. Navigating to another tab docks the **Persistent Focus Mini-Bar** above the tab bar.
- **Navigation Behavior**: Lives inside `/(tabs)/focus`; tapping the Focus Mini-Bar from any tab returns directly here.
- **Loading State**: Instant local state transition (no network wait to start/pause); persisted to AsyncStorage/MMKV for background/kill survival.
- **Empty State**: N/A (active session always has duration & elapsed state).
- **Error State**: If session completion sync fails offline, queues locally and transitions cleanly to Session Summary with `"Saved offline — will sync"` badge.

---

## 15. Session Summary
**Route**: `/(tabs)/focus` (Completed reflection state)

- **Layout**:
```text
+-----------------------------------+
|                                   |
|         [ CheckCircle2 ]          |
|      Focus Session Complete!      |
|                                   |
| +-------------------------------+ |
| | 25 min logged · Calculus II   | |
| | Daily Goal: 60 / 60 min (100%)| |
| | 🔥 5-day streak maintained    | |
| +-------------------------------+ |
|                                   |
| [       Start 5m Break          ] |
| [   Quiz Yourself on Topic      ] |
| [        Done / Reset           ] |
+-----------------------------------+
```
- **Components Used**: `CheckCircle2` (`48pt` `status.success`) in `status.successSoft` badge, `AppCard` (`summary` with minutes logged, updated `ProgressBar` for daily goal, streak badge), `AppButton` (`primary` `Start 5m Break`, `secondary` `Quiz Yourself`, `ghost` `Done`).
- **User Interactions**: Tap `Start Break` (begins break countdown), tap `Quiz Yourself` (opens Quiz Setup pre-scoped to session subject), tap `Done` (returns Focus Room to Idle).
- **Navigation Behavior**: Announces `"Focus session complete"` once via `accessibilityLiveRegion="polite"`.
- **Loading State**: Brief inline spinner on sync badge while posting session log to backend.
- **Empty State**: N/A (always summarizes the just-completed session).
- **Error State**: If backend sync fails, shows `"Saved locally — Retry Sync"` inline pill; user can still start break or return to Idle.

---

## 16. AI Tutor Chat
**Route**: `/(tabs)/tutor/index` (Hub) & `/(tabs)/tutor/[threadId]` (Active Chat)

- **Layout**:
```text
+-----------------------------------+
| [<] Calculus Tutor    [✨Socratic]|
| Grounded in: Lecture 4.pdf  [Edit]|
|-----------------------------------|
|  [User] Why does u-sub work here? |
|                                   |
|  [AI] Great question. Think about |
|  the chain rule in reverse...     |
|  [1] Lecture 4.pdf, p.3           |
|  [ Explain Step-by-Step ] [ Save ]|
|-----------------------------------|
| [ Ask a question...        ] [->] |
+-----------------------------------+
```
- **Components Used**: `KeyboardAvoidingView` + inverted/auto-scrolling `FlatList`, `Socratic Mode` toggle pill (`accent.aiSoft`), context scope bar (`Grounded in: [Materials]`), distinct user (`accent.primary` / `accent.primarySoft`) vs AI (`bg.elevated` + `1pt border.subtle`) message bubbles, clickable citation pills, `AppInput` + `44×44pt` Send button.
- **User Interactions**: Type & send message, toggle Socratic mode, attach/change Note or PDF context, tap citation pill → opens `notes/[noteId]`, tap `Save to Notes`, tap `Explain Step-by-Step` → opens Explanation View.
- **Navigation Behavior**: Hub (`/(tabs)/tutor/index`) lists threads + quick-start prompts; tapping opens `/(tabs)/tutor/[threadId]`.
- **Loading State**: Message bubble skeletons on thread load; animated 3-dot `accent.ai` thinking indicator during AI response generation.
- **Empty State**: Context banner + 3 tailored starter prompt chips (`"Explain a concept"`, `"Walk through a problem"`, `"Socratic quiz me"`).
- **Error State**: Failed message remains visible with `"Couldn't send — Tap to Retry"` without losing user's draft; rate-limit errors display clear cooldown message.

---

## 17. AI Tutor Explanation View
**Route**: `/(tabs)/tutor/[threadId]` (Expanded Step-by-Step / Citation Sheet)

- **Layout**:
```text
+-----------------------------------+
| [X] Step-by-Step Explanation      |
|-----------------------------------|
| CONCEPT SUMMARY                   |
| Integration by substitution...    |
|                                   |
| STEP 1: Identify inner function   |
| `u = g(x), du = g'(x)dx`          |
|                                   |
| STEP 2: Rewrite & integrate       |
| ...                               |
|                                   |
| SOURCES CITED                     |
| [1] Lecture 4.pdf · Page 3   [->] |
|-----------------------------------|
| [ Save to Notes ] [ Quiz Me ]     |
+-----------------------------------+
```
- **Components Used**: `AppSheet` / full-height modal reader, numbered step `AppCard`s (`summary`), `type.mono` formatted math/code blocks (`bg.secondary`, `radius.sm`), clickable source citation rows (`44pt+` height), `AppButton` (`Save to Notes`, `Quiz Me on This`).
- **User Interactions**: Scroll structured steps, tap source citation to open exact Note/PDF, tap `Save to Notes` (appends/creates markdown note), tap `Quiz Me` (opens Quiz Config).
- **Navigation Behavior**: Opens from AI Tutor Chat message action; dismissing returns to exact scroll position in chat.
- **Loading State**: 3 step-card skeletons while formatting structured explanation.
- **Empty State**: N/A (only opened from an existing AI response).
- **Error State**: `InlineErrorBanner` if `Save to Notes` fails (`"Couldn't save note — Retry"`).

---

## 18. Quiz Configuration
**Route**: `/(modals)/quiz/setup`

- **Layout**:
```text
+-----------------------------------+
| [X] Configure AI Quiz             |
|-----------------------------------|
| Subject *                         |
| [ Calculus II v ]                 |
| Topics (optional)                 |
| [All] [Integration*] [Series]     |
|                                   |
| Question Formats                  |
| [✓] MCQ        [✓] Multi-Select   |
| [ ] Theoretical [✓] Numerical     |
| [ ] Code/Debug  [ ] Case Study    |
|                                   |
| Difficulty                        |
| [ Adaptive* | Foundational | Exam]|
|                                   |
| Questions: 10   [5] [10*] [15]    |
|-----------------------------------|
| [  ✨ Generate Quiz (10 Qs)     ] |
+-----------------------------------+
```
- **Components Used**: `AppSheet` / Modal, Subject picker, multi-select Topic chips, format toggle chips (`minHeight: 44pt`), `SegmentedTabs` for Difficulty (`Adaptive` default), question count pills, pinned `AppButton` (`primary` with `Sparkles` icon).
- **User Interactions**: Pick subject & topics, toggle >= 1 question formats, choose difficulty & count, tap `Generate Quiz`.
- **Navigation Behavior**: Opens as modal from Dashboard, Subject Details, Topic Details, or Note Viewer. On generation success, replaces route with `/(modals)/quiz/[quizId]/run`.
- **Loading State**: Topic chip skeletons on load; on submit, displays dedicated generation progress card (`"Crafting calibrated questions..."`) with `Cancel` button.
- **Empty State**: If student has 0 subjects yet, displays `EmptyState` (`"Add a subject before generating a quiz"` + `Add Subject` CTA) instead of empty pickers.
- **Error State**: Generation timeout/failure shows `ErrorState` (`"Quiz generation timed out"` + `Retry` + `Reduce Question Count`).

---

## 19. Quiz Question Interface
**Route**: `/(modals)/quiz/[quizId]/run`

- **Layout**:
```text
+-----------------------------------+
| [X] Question 3 of 10     [14:20]  |
| [=====--------------------]       |
|                                   |
| [ MCQ ]  Integration by Parts     |
| Evaluate ∫ x·e^x dx:              |
|                                   |
| ( ) A. e^x + C                    |
| (●) B. x·e^x - e^x + C            |
| ( ) C. x^2·e^x + C                |
| ( ) D. e^x(x + 1) + C             |
|                                   |
|-----------------------------------|
| [ Previous ]        [   Next    ] |
+-----------------------------------+
```
- **Components Used**: Top `X` (`ConfirmDialog` on exit), `ProgressBar` (`3/10`), optional `tabular-nums` timer, Question Type badge, scrollable prompt + `type.mono` code block (when Programming/Debug), format-specific input widget (Radio/Checkbox `AppCard`s `minHeight: 52pt`, `TextArea` for Theory/Case Study, `NumericUnitInput` for Numerical, monospace code editor for Programming), pinned bottom `Previous` / `Next` or `Submit Quiz`.
- **User Interactions**: Select/enter answer (auto-saved to local draft map), navigate between questions, tap `Submit Quiz` (confirms if unanswered questions remain).
- **Navigation Behavior**: Full-screen distraction-free modal (hides bottom tab bar). On submit success, navigates to `/(modals)/quiz/[quizId]/results/[attemptId]`.
- **Loading State**: Question card skeleton + 4 option skeletons; `Submit Quiz` shows spinner during grading submission.
- **Empty State**: N/A (quizzes always have >= 1 question; 0-question payload routes to Error state).
- **Error State**: Submission failure preserves all local draft answers and shows `InlineErrorBanner` with `Retry Submit`.

---

## 20. Quiz Results
**Route**: `/(modals)/quiz/[quizId]/results/[attemptId]`

- **Layout**:
```text
+-----------------------------------+
| Quiz Results              [ Done ]|
| +-------------------------------+ |
| | (88pt Ring) 82% · 8.2 / 10 pt | |
| | +4% Calculus II Mastery  ↑    | |
| +-------------------------------+ |
| [ All (10) | Incorrect | Partial ]|
|                                   |
| +-------------------------------+ |
| | Q3 · ✓ Correct (1/1 pt)       | |
| | Your answer: B · Rationale... | |
| +-------------------------------+ |
| +-------------------------------+ |
| | Q5 · ⚠ Partial (0.5/1 pt)     | |
| | Rubric: Missed units (m/s)    | |
| +-------------------------------+ |
| [ Practice Weak ] [ Ask AI Tutor ]|
+-----------------------------------+
```
- **Components Used**: Score Hero `AppCard` (`ProgressRing` `88pt` + mastery delta pill), `SegmentedTabs` (`All | Incorrect | Partial`), expandable per-question evaluation `AppCard`s (paired with `CheckCircle2`/`XCircle`/`AlertCircle` icons + text, distractor rationale, numerical sig-fig/unit note, rubric breakdown, or code test-case pass/fail list), bottom `Practice Weak Topics` + `Ask AI Tutor` buttons.
- **User Interactions**: Filter questions, expand/collapse explanations, tap `Ask AI Tutor` (opens Tutor pre-seeded with missed question), tap `Practice Weak Topics`, tap `Done`.
- **Navigation Behavior**: Replaces Quiz Runner in modal stack; `Done` dismisses modal back to origin screen.
- **Loading State**: Score ring skeleton + 3 evaluation card skeletons (or `"Grading your written/code responses..."` polling indicator for async theory/code grading).
- **Empty State**: For `Incorrect` filter when score is 100%: `"Perfect score — no incorrect answers!"`.
- **Error State**: `ErrorState` card with `Retry Loading Results`.

---

## 21. Flashcards
**Route**: `/(modals)/flashcards/deck/[deckId]` (Deck) & `/(modals)/flashcards/review/[deckId]` (Review)

- **Layout (Review Mode)**:
```text
+-----------------------------------+
| [X] Calculus Deck          4 / 15 |
| [=======------------------]       |
|                                   |
|   +---------------------------+   |
|   |                           |   |
|   |  What is the derivative   |   |
|   |      of ln(x)?            |   |
|   |                           |   |
|   |     (Tap card to flip)    |   |
|   +---------------------------+   |
|                                   |
| [Again 1m][Hard 12h][Good 4d][Easy]|
+-----------------------------------+
```
- **Components Used**: Deck view (`AppCard` summary + `Start Review (N Due)` CTA + `+ Add Card` + `Generate from Note` + searchable card list). Review view (`ProgressBar`, centered `Flashcard` `minHeight: 320pt` with Reanimated 3D `rotateY` flip, 4 thumb-friendly `48pt` rating buttons appearing after flip with SM-2/FSRS interval previews).
- **User Interactions**: Tap card to flip (`rotateY` `180deg`, `fade` fallback for reduced motion), tap rating (`Again`, `Hard`, `Good`, `Easy`) to advance queue and record offline-resilient rating.
- **Navigation Behavior**: Modal routes (`deck/[deckId]` pushes `review/[deckId]`). `X` ends review session cleanly.
- **Loading State**: Deck: stats skeleton + 5 card row skeletons. Review: centered `320pt` card skeleton.
- **Empty State**: Deck with 0 cards: `"No flashcards in this deck yet"` + `Add First Card` & `Generate from Notes`. Review complete: calm celebratory card (`"All due cards reviewed!"`) + `Back to Deck`.
- **Error State**: Offline-first rating queue syncs automatically; if initial deck/queue fetch fails, shows `ErrorState` with `Retry`.

---

## 22. Notes
**Route**: `/(tabs)/library/notes/index` (Browser) & `/(tabs)/library/notes/[noteId]` (Editor/Viewer)

- **Layout (Editor/Viewer)**:
```text
+-----------------------------------+
| [<] Lecture 4: Integrals  [Saved✓]|
| Subject: Calculus II · Ready (AI) |
|-----------------------------------|
| ## Integration by Parts           |
|                                   |
| Formula: ∫ u dv = uv - ∫ v du     |
|                                   |
| Key tip: Choose u using LIATE...  |
|                                   |
|-----------------------------------|
| [ ✨ Tutor ] [ 📝 Quiz ] [ 🗂 Cards]|
+-----------------------------------+
```
- **Components Used**: Browser (`SearchInput`, Subject filter pills, `+ New Note`, `Upload PDF`, `AppCard` list with type icon + RAG status badge `Ready for AI` / `Indexing...` / `Retry Index`). Editor/Viewer (`KeyboardAvoidingView`, markdown editor / PDF viewer, save status pill, pinned bottom AI action bar: `Tutor` | `Quiz` | `Cards`).
- **User Interactions**: Create/edit markdown note with debounced auto-save, upload PDF, search/filter notes, launch AI Tutor / Quiz / Flashcards grounded in this note.
- **Navigation Behavior**: Nested inside Tab 4 (`Study`) stack.
- **Loading State**: Browser: search skeleton + 5 note row skeletons. Editor: title + paragraph skeletons (or PDF progress bar).
- **Empty State**: Browser: `"Capture lecture notes or upload PDFs for AI tutoring & quizzes"` + `Create Note` + `Upload PDF`. New Note: clean focused title & body inputs with `"Saved locally"`.
- **Error State**: Load error shows `ErrorState` with `Retry`. Failed auto-save preserves local draft and shows `"Unsaved changes — Retry"` banner.

---

## 23. Analytics
**Route**: `/(modals)/analytics/index` & `/(modals)/analytics/weekly-report/[reportId]`

- **Layout**:
```text
+-----------------------------------+
| [X] Progress Analytics            |
| [ 7D | 30D | Semester ]           |
|                                   |
| +---------------+ +-------------+ |
| | 14.5 hrs      | | 8 days      | |
| | Total Studied | | Best Streak | |
| +---------------+ +-------------+ |
|                                   |
| STUDY VELOCITY                    |
| [ Minimal 7-Day Bar Chart       ] |
|                                   |
| SUBJECT BREAKDOWN                 |
| [ Donut Ring + Legend List      ] |
|                                   |
| +-------------------------------+ |
| | ✨ Weekly AI Report Ready  [>] | |
| +-------------------------------+ |
+-----------------------------------+
```
- **Components Used**: `SegmentedTabs` (`7D | 30D | Semester`), 2×2 `AppCard` (`metric`) KPI grid (`tabular-nums`), minimal `BarChart` with tap-to-inspect tooltip, `DonutChart` + legend (`subject.*` swatches), `AppCard` (`interactive`) linking to Weekly AI Report (`Week in Numbers`, `Key Wins`, `Areas Needing Attention`, `Next Week Action Plan`).
- **User Interactions**: Switch timeframe, tap chart bars/segments to inspect values, open Weekly AI Report, tap `Apply Suggested Study Focus` (routes to `plan-proposal`).
- **Navigation Behavior**: Modal route opened from Dashboard or Profile.
- **Loading State**: 2×2 metric card skeletons + `180pt` chart skeleton + report card skeleton.
- **Empty State**: `"Complete your first focus session or quiz to unlock analytics"` + `Start Focus Session` CTA. Weekly Report empty: `"Your first weekly report will be generated Sunday evening"`.
- **Error State**: `ErrorState` card with `Retry` button.

---

## 24. Notifications
**Route**: `/(modals)/notifications/index`

- **Layout**:
```text
+-----------------------------------+
| [X] Notifications  [Mark Read][⚙] |
|-----------------------------------|
| • [Timer] Calculus block in 15m   |
|   Today · 1:45 PM                 |
|-----------------------------------|
| • [Cards] 12 flashcards due       |
|   Today · 9:00 AM                 |
|-----------------------------------|
|   [Sparkles] Weekly Report Ready  |
|   Sun · 7:00 PM                   |
+-----------------------------------+
```
- **Components Used**: Header with `Mark All Read` (`ghost`) & `Preferences` gear (`44×44pt`), chronological `FlatList` of notification rows (`minHeight: 64pt`) with unread dot (`accent.primary`) + subtle `bg.elevated` highlight, category icon, title, body, and relative timestamp.
- **User Interactions**: Tap notification (marks read + deep-links to target screen), tap `Mark All Read`, tap gear icon to open Notification Preferences.
- **Navigation Behavior**: Modal route opened from Dashboard `Bell` icon or deep link `studyflow://notifications`.
- **Loading State**: 5 notification row skeletons (`64pt` height).
- **Empty State**: `EmptyState` (`BellCheck` icon, `"You're all caught up"`, `Notification Preferences` link).
- **Error State**: `ErrorState` card with `Retry`.

---

## 25. User Profile
**Route**: `/(modals)/profile`

- **Layout**:
```text
+-----------------------------------+
| [X] Profile & Account             |
|                                   |
| +-------------------------------+ |
| | (AV) Alex Rivera        [Edit]| |
| | alex@university.edu           | |
| | Undergrad · Computer Science  | |
| +-------------------------------+ |
|                                   |
| ACADEMIC PREFERENCES              |
| | Daily Study Goal    60 min >  | |
| | Active Subjects          5 >  | |
|                                   |
| INTEGRATIONS & PREFERENCES        |
| | Google Calendar  Connected >  | |
| | Notifications    Enabled   >  | |
| | Settings & Theme           >  | |
|                                   |
| [           Sign Out            ] |
+-----------------------------------+
```
- **Components Used**: Profile Hero `AppCard` (Avatar `56pt`, name, email, academic level/major), grouped `AppCard` (`interactive`) rows (`minHeight: 48pt`) with status pills (`Connected` / `Not connected`), `AppButton` (`secondary` `Sign Out`).
- **User Interactions**: Tap `Edit` to update name/major/level, tap `Daily Study Goal` → Goals, tap `Google Calendar` → Calendar Sync, tap `Notifications` → Notification Preferences, tap `Sign Out`.
- **Navigation Behavior**: Modal route opened from Dashboard Avatar.
- **Loading State**: Avatar circle skeleton + 4 list row skeletons.
- **Empty State**: Optional fields (major/school) show `"Add major / school"` prompt; authenticated user always has core profile.
- **Error State**: `InlineErrorBanner` with `Retry` if profile fetch fails; `Sign Out` remains interactive.

---

## 26. Settings
**Route**: `/(modals)/profile` (Settings section) & `/(modals)/notifications/preferences`

- **Layout**:
```text
+-----------------------------------+
| [<] Settings                      |
|                                   |
| APPEARANCE                        |
| Theme: [ Light* | Dark | System ] |
|                                   |
| NOTIFICATIONS & QUIET HOURS       |
| | Study Block Reminders    [ON] | |
| | Due Flashcard Alerts     [ON] | |
| | Weekly AI Report         [ON] | |
| | Quiet Hours   10 PM – 7 AM >  | |
|                                   |
| ACCOUNT & DATA                    |
| | Export Study Data          >  | |
| | Delete Account             >  | |
+-----------------------------------+
```
- **Components Used**: `SegmentedTabs` for Theme (`Light` default | `Dark` | `System`), `Switch` rows (`44pt+` row height, accessible labels), time picker sheet for Quiet Hours, `ConfirmDialog` for `Delete Account` (`destructive`).
- **User Interactions**: Switch theme (updates immediately across app), toggle push/email notification categories, set quiet hours, trigger account deletion confirmation.
- **Navigation Behavior**: Pushed or expanded from Profile / Notifications gear icon.
- **Loading State**: 4 switch-row skeletons.
- **Empty State**: N/A (always populated with user/server defaults).
- **Error State**: `InlineErrorBanner` on preference save failure with `Retry`; if OS push permission is denied, displays `"Notifications disabled in OS"` + `Open Device Settings` CTA.

---

## 27. Google Calendar Connection
**Route**: `/(modals)/calendar-sync`

- **Layout**:
```text
+-----------------------------------+
| [X] Google Calendar Sync          |
|                                   |
| +-------------------------------+ |
| | [✓] Connected                 | |
| | alex@university.edu           | |
| | Last synced 3 min ago         | |
| +-------------------------------+ |
|                                   |
| CALENDARS TO CHECK FOR CONFLICTS  |
| | Classes & Labs          [ON]  | |
| | Personal                [ON]  | |
| | Holidays                [OFF] | |
|                                   |
| [           Sync Now            ] |
| [      Disconnect Calendar      ] |
+-----------------------------------+
```
- **Components Used**: Connection Status `AppCard` (`status.successSoft` badge when connected), calendar toggle rows (`44pt+` height), `AppButton` (`primary` `Connect Google Calendar` when disconnected / `secondary` `Sync Now` when connected, `destructiveSoft` `Disconnect Calendar` with `ConfirmDialog`).
- **User Interactions**: Tap `Connect Google Calendar` (OAuth 2.0 PKCE flow), toggle individual calendars for read-only conflict checking, tap `Sync Now`, tap `Disconnect Calendar`.
- **Navigation Behavior**: Modal route opened from Profile, Planner, or `studyflow://oauth/google-calendar/callback`.
- **Loading State**: Connection card skeleton + 3 calendar toggle skeletons; `Sync Now` shows inline spinner.
- **Empty State** (Not Connected): Privacy-first explanation (`"StudyFlow reads busy times to prevent double-booking and only writes study blocks you approve"`) + `Connect Google Calendar` primary CTA.
- **Error State**: Expired/revoked OAuth token or network failure displays `InlineErrorBanner` (`"Google Calendar connection expired"`) with `Reconnect Google Account` or `Retry Sync`.
