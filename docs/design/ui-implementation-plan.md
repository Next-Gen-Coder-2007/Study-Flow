# StudyFlow — Mobile UI Implementation Plan (Phase 2)

> **Owner**: Mobile Frontend Engineer  
> **Status**: Phase 2 Implementation Plan  
> **Applies To**: `mobile/` (Expo + React Native + TypeScript + Expo Router + Reanimated)  
> **Upstream Specs**: [navigation-and-ux-spec.md](file:///e:/Notes/docs/mobile/navigation-and-ux-spec.md), [dependency-map.md](file:///e:/Notes/docs/architecture/dependency-map.md), [system-architecture.md](file:///e:/Notes/docs/architecture/system-architecture.md)

---

## 1. Toolchain & Styling Setup

### 1.1 Core Runtime & Expo SDK
- **Expo SDK**: Expo SDK 52+ (Managed Workflow with CNG / `expo prebuild` support for native modules).
- **Package Baseline** (justified per `AGENTS.md` §2.7 — zero unnecessary dependencies):
  - **Routing**: `expo-router`, `react-native-safe-area-context`, `react-native-screens`, `expo-linking`
  - **State & Data**: `@reduxjs/toolkit`, `react-redux`, `@tanstack/react-query`, `@react-native-async-storage/async-storage`, `expo-secure-store`, `@react-native-community/netinfo`
  - **Animations & Gestures**: `react-native-reanimated` (v3+), `react-native-gesture-handler`, `react-native-svg` (for Pomodoro/Goal/Mastery rings and charts), `expo-haptics`
  - **Lists & Media**: `@shopify/flash-list` (virtualized long lists for tasks, notes, tutor messages, flashcards), `expo-document-picker` (PDF upload), `expo-notifications`, `expo-keep-awake` (Focus Room), `expo-web-browser` / `expo-auth-session` (Google OAuth PKCE)
  - **Icons**: `lucide-react-native` (crisp, tree-shakeable SVG icons matching the calm academic aesthetic, paired with `react-native-svg`).
  - **Validation**: `zod` (shared/mirrored DTO & form validation).

### 1.2 TypeScript Strict Configuration
`mobile/tsconfig.json` extends `expo/tsconfig.base` with strictness enforced:
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": true,
    "forceConsistentCasingInFileNames": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]
}
```
- Zero `any`, zero `@ts-ignore` without a tracked issue comment, and typed Expo Router (`experiments.typedRoutes: true` in `app.json`).

### 1.3 Styling Strategy & Theme Provider (Light Default + Dark Toggle)
- **Typed `StyleSheet` Design System**: Use a centralized, strongly typed `StyleSheet.create` token factory (`useStyles` / `createThemedStyles`) rather than runtime utility string parsing, ensuring deterministic TypeScript autocomplete, zero build-plugin fragility, and instant theme switching.
- **Theme Preference Lifecycle**:
  - **Default**: Light mode (`light`) by default on first launch, with user-selectable `system` | `light` | `dark` persisted in `AsyncStorage` (and synced to user profile preferences when authenticated).
  - **Provider (`ThemeProvider`)**: Exposes `{ theme, mode, setMode, isDark }` via React Context, resolves `system` via `useColorScheme()`, and updates `expo-system-ui` root background + `StatusBar` style automatically.
- **Typed Design Tokens (`mobile/src/shared/theme/`)**:
  - `colors.ts`: Exact Light & Dark semantic tokens from `navigation-and-ux-spec.md` §3.1 (`bg.primary/secondary/elevated/overlay`, `text.primary/secondary/tertiary/inverse`, `border.subtle/strong`, `accent.primary/primarySoft/focus/ai/aiSoft`, `status.success/warning/error/info` + `*Soft`, `mastery.low/mid/high`).
  - `typography.ts`: Platform system fonts (`SF Pro` / `Roboto`), `fontVariant: ['tabular-nums']` on `type.timer` and numeric badges, exact `size`, `lineHeight`, `weight`, `letterSpacing`, and `maxFontSizeMultiplier` caps (`1.15` on `type.timer`, `1.3`–`1.5` on headings/body).
  - `spacing.ts`: 4pt/8pt scale (`space.0` through `space.12`), `radius.sm/md/lg/xl/full`, and `layout.maxContentWidth = 640` for tablet/large-phone readability.
  - `elevation.ts`: Light-mode soft shadows (`#0F172A`) vs Dark-mode surface luminance stepping + `1pt` `border.subtle`.
  - `motion.ts`: Shared Reanimated spring/timing configs (`pomodoroRing`, `flashcardFlip`, `bottomSheet`, `microPress`, `skeletonPulse`) and a mandatory `useReducedMotion()` helper returning instant/opacity fallbacks.

### 1.4 Reanimated & Gesture Handler Setup
- `GestureHandlerRootView` wraps the root layout (`mobile/src/app/_layout.tsx`) inside `SafeAreaProvider`.
- `babel.config.js` includes `react-native-reanimated/plugin` as the final plugin.
- All continuous/gesture animations (ring `strokeDashoffset`, 3D flashcard `rotateY`, sheet drag, skeleton pulse) execute on the UI thread as worklets and honor `AccessibilityInfo.isReduceMotionEnabled` via `useReducedMotion()`.

---

## 2. Folder & Module Scaffolding (`mobile/src/`)

Enforces the strict unidirectional dependency rule from `system-architecture.md`:
`app/ (thin routes) -> features/<domain>/ -> shared/ -> core/`

```text
mobile/
├── app.json                              # Expo config, scheme: "studyflow", typedRoutes: true
├── babel.config.js                       # Reanimated plugin + module-resolver
├── jest.config.js                        # jest-expo + RNTL setup
├── tsconfig.json                         # strict: true + @/* path alias
└── src/
    ├── app/                              # Expo Router file-based routes ONLY (thin wrappers)
    │   ├── _layout.tsx                   # GestureHandlerRootView, SafeArea, Redux, QueryClient, ThemeProvider, AuthGate
    │   ├── +not-found.tsx                # Invalid deep-link fallback
    │   ├── (auth)/
    │   │   ├── _layout.tsx
    │   │   ├── welcome.tsx
    │   │   ├── sign-in.tsx
    │   │   ├── sign-up.tsx
    │   │   ├── forgot-password.tsx
    │   │   └── onboarding.tsx
    │   ├── (tabs)/
    │   │   ├── _layout.tsx               # 5-tab bar (Today, Plan, Focus, Study, Tutor) + Persistent Focus Mini-Bar
    │   │   ├── index.tsx                 # Tab 1: Dashboard ("Today")
    │   │   ├── planner/
    │   │   │   ├── _layout.tsx
    │   │   │   ├── index.tsx             # Study Planner (Daily/Weekly)
    │   │   │   ├── tasks.tsx             # Academic Tasks
    │   │   │   └── goals.tsx             # Daily & Weekly Goals
    │   │   ├── focus.tsx                 # Tab 3: Focus Room & Pomodoro Timer
    │   │   ├── library/
    │   │   │   ├── _layout.tsx
    │   │   │   ├── index.tsx             # Subjects & Topics Hub
    │   │   │   ├── subject/[subjectId].tsx
    │   │   │   ├── topic/[topicId].tsx
    │   │   │   └── notes/
    │   │   │       ├── index.tsx         # Notes & PDFs Browser
    │   │   │       └── [noteId].tsx      # Note Editor / PDF Viewer
    │   │   └── tutor/
    │   │       ├── _layout.tsx
    │   │       ├── index.tsx             # AI Tutor Hub
    │   │       └── [threadId].tsx        # Active AI Tutor Chat
    │   └── (modals)/
    │       ├── profile.tsx
    │       ├── notifications/
    │       │   ├── index.tsx
    │       │   └── preferences.tsx
    │       ├── calendar-sync.tsx
    │       ├── plan-proposal.tsx
    │       ├── task-editor.tsx
    │       ├── quiz/
    │       │   ├── setup.tsx
    │       │   ├── [quizId]/run.tsx
    │       │   └── [quizId]/results/[attemptId].tsx
    │       ├── flashcards/
    │       │   ├── deck/[deckId].tsx
    │       │   └── review/[deckId].tsx
    │       └── analytics/
    │           ├── index.tsx
    │           └── weekly-report/[reportId].tsx
    │
    ├── core/                             # App-wide singletons & infrastructure
    │   ├── api/                          # Typed HTTP client, JWT refresh interceptor, ApiError taxonomy
    │   ├── auth/                         # SecureStore token manager, session lifecycle, AuthGate hook
    │   ├── offline/                      # NetInfo listener, persistent AsyncStorage mutation queue, idempotency keys
    │   ├── notifications/                # Expo Push registration, local Pomodoro phase notifications
    │   ├── store/                        # Redux Toolkit root store (authSlice, timerSlice, uiPreferencesSlice)
    │   └── query/                        # TanStack QueryClient, default retry/staleTime, cache reset on sign-out
    │
    ├── shared/                           # Domain-agnostic reusable primitives & utilities
    │   ├── theme/                        # ThemeProvider, colors, typography, spacing, elevation, motion, useThemedStyles
    │   ├── ui/                           # Pure presentational primitives (decoupled from Redux/Query)
    │   │   ├── Button.tsx                # Primary, Secondary, Ghost, Destructive + loading spinner (44pt+ min)
    │   │   ├── Card.tsx                  # Elevated, Outlined, Soft variants
    │   │   ├── Input.tsx                 # Label, helper, inline error state, password toggle, 44pt+ hit area
    │   │   ├── Badge.tsx                 # Status/Mastery/AI badges (icon + text, never color alone)
    │   │   ├── Chip.tsx                  # Selectable filter/subject chips
    │   │   ├── ProgressRing.tsx          # Reanimated SVG ring (used by Goal, Focus, Mastery, Quiz Score)
    │   │   ├── SegmentedControl.tsx      # Accessible tab/segment switcher
    │   │   ├── BottomSheet.tsx           # Gesture-driven modal sheet with backdrop & reduced-motion support
    │   │   ├── ScreenContainer.tsx       # SafeAreaView + maxWidth 640pt centering + KeyboardAvoidingView wrapper
    │   │   ├── StateViews.tsx            # SkeletonBox/Row, EmptyState, ErrorState (with Retry), OfflineBanner
    │   │   ├── ConfirmDialog.tsx         # Accessible confirmation for destructive/approval actions
    │   │   └── index.ts                  # Barrel export
    │   ├── hooks/                        # useDebounce, useAppState, useReducedMotion, useTimezone
    │   └── schemas/                      # Shared Zod primitives (pagination, ApiError, IDs, dates)
    │
    └── features/                         # 16 domain modules (strict public index.ts barrel; zero cross-feature internal imports)
        ├── auth/                         # screens/, components/, hooks/, api/, schemas/
        ├── dashboard/                    # Consumes aggregated /dashboard endpoint + public timer/task hooks
        ├── subjects/
        ├── tasks/
        ├── goals/
        ├── planner/
        ├── timer/                        # RTK timerSlice + background survival + FocusMiniBar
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

---

## 3. Phased UI Build Order

Each stage builds strictly on verified primitives and unlocked API contracts from `dependency-map.md`, with **zero fake backends** and **zero placeholder buttons**.

### Stage 1: Theme & Core Primitives + Component Gallery Verification
- **Deliverables**:
  - `shared/theme/*`: Light (default) & Dark token maps, `ThemeProvider`, `useThemedStyles`, `motion.ts`.
  - `shared/ui/*`: `Button`, `Card`, `Input`, `Badge`, `Chip`, `ProgressRing`, `SegmentedControl`, `BottomSheet`, `ScreenContainer`, `StateViews` (`SkeletonBox`, `EmptyState`, `ErrorState`, `OfflineBanner`), `ConfirmDialog`.
- **Verification**:
  - Internal dev-only Component Gallery route (`__DEV__`-gated, excluded from production builds) or Storybook/RNTL harness verifying Light/Dark contrast, `44×44pt` touch targets, `allowFontScaling` up to `1.5x`, and `useReducedMotion` fallbacks across all primitives.

### Stage 2: Expo Router Shell & Auth Guard
- **Deliverables**:
  - Root `app/_layout.tsx` wiring `GestureHandlerRootView`, `SafeAreaProvider`, `ReduxProvider`, `QueryClientProvider`, `ThemeProvider`, and `AuthGate`.
  - `(auth)/_layout.tsx`, 5-tab `(tabs)/_layout.tsx` (`Today`, `Plan`, `Focus`, `Study`, `Tutor`) with custom token-driven tab bar (`44pt+` targets), and `(modals)/` presentation configs (`modal` / `formSheet`).
  - `AuthGate`: Reads `expo-secure-store` session state, handles `studyflow://` deep-link `redirect` preservation, and routes cleanly between `(auth)/welcome`, `(auth)/onboarding`, and `(tabs)`.
  - Persistent `FocusMiniBar` slot above the tab bar (renders **only** when `timerSlice.status === 'running' | 'paused'` and active route !== `/(tabs)/focus`).

### Stage 3: Auth, Onboarding, Dashboard, Subjects/Topics, Tasks/Goals UI
- **Deliverables**:
  - **Auth & Onboarding**: `WelcomeScreen`, `SignInScreen`, `SignUpScreen`, `ForgotPasswordScreen`, `OnboardingScreen` (academic level, subject selection, daily goal slider) with Zod field validation and real mutation states.
  - **Subjects & Topics**: `LibraryHubScreen` (`/(tabs)/library`), `SubjectDetailScreen`, `TopicMasteryScreen` (base mastery gauge + unassessed baseline CTA).
  - **Tasks & Goals**: `TasksScreen` (grouped `Overdue`/`Today`/`This Week`/`Later`, optimistic offline-queued completion toggles), `TaskEditorSheet`, `GoalsScreen` (7-day progress strip, streak card, dirty-state `Save` CTA).
  - **Dashboard**: `TodayScreen` (`/(tabs)/index`) with Daily Goal `ProgressRing`, Up Next card, top 3 Due Tasks, Quick Review Strip (`X Flashcards Due`, `Weak Topic`), and honest zero-state CTAs when a new student has no data.

### Stage 4: Focus Room, Active Timer, Session Summary, Planner UI
- **Deliverables**:
  - **Focus Room (`timer` feature)**: `FocusRoomScreen` (`240×240pt` Reanimated `ProgressRing`, `Pomodoro 25/5` | `Deep 50/10` | `Custom` pills, optional Subject/Task picker, `Start`/`Pause`/`Complete Early`, `expo-keep-awake`, local phase notifications, background timestamp reconciliation via `AppState`, and Session Summary card with `Log Break` / `Start Quiz`).
  - **Study Planner (`planner` feature)**: `PlannerScreen` (`Day`/`Week` toggle, 7-day date strip, vertical timeline distinguishing interactive StudyFlow blocks from read-only Google Calendar events, conflict badges) + `PlanProposalSheet` (mandatory human-in-the-loop diff preview with `Approve & Apply`, `Adjust Constraints`, `Discard`).

### Stage 5: AI Tutor, Quiz Engine (7 Formats), Flashcards, Notes UI
- **Deliverables**:
  - **Notes & Materials**: `NotesBrowserScreen` (Markdown notes + PDF upload via `expo-document-picker`, RAG indexing status badges: `Ready for AI` / `Indexing...` / `Retry Index`), `NoteEditorScreen` (auto-save with local draft preservation on offline/error + AI action bar: `Tutor` | `Quiz` | `Cards`).
  - **Flashcards**: `DeckDetailScreen`, `FlashcardReviewScreen` (3D Reanimated `rotateY` flip card, `Again`/`Hard`/`Good`/`Easy` rating buttons with interval previews, offline rating queue).
  - **AI Tutor**: `TutorHubScreen`, `TutorChatScreen` (FlashList inverted/anchored chat, `Socratic Mode` toggle, code/math formatting, interactive citation pills linking to `notes/[noteId]`, `Save to Notes`, retryable failed message bubble preserving typed input).
  - **Quiz Engine & Evaluation**: `QuizSetupSheet` (all 7 formats: `MCQ`, `Multi-Select`, `Theoretical`, `Numerical`, `Programming`, `Debugging`, `Case Study`), `QuizRunnerScreen` (format-specific accessible input widgets, local draft `answersMap`, unsaved-exit confirmation), `QuizResultsScreen` (score ring, mastery delta pill, `All`/`Incorrect`/`Partial` filter, distractor/unit/rubric/test-case feedback, `Ask AI Tutor About This`).

### Stage 6: Analytics, Notifications, Profile, Settings, Google Calendar UI
- **Deliverables**:
  - **Analytics & Weekly Reports**: `AnalyticsScreen` (`7D`/`30D`/`Semester` switcher, 2×2 KPI grid, accessible SVG bar/line charts with tap-to-inspect tooltips, subject breakdown), `WeeklyReportScreen` (narrative cards + `Apply Suggested Study Focus` -> `plan-proposal`).
  - **Notifications**: `NotificationsInboxScreen` (deep-link routing, `Mark All Read`), `NotificationPreferencesScreen` (category toggles, quiet hours pickers, OS permission prompt / `Open Device Settings` fallback).
  - **Profile & Google Calendar**: `ProfileScreen` (academic profile, `System`/`Light`/`Dark` theme toggle, `Sign Out`, confirmed `Delete Account`), `CalendarSyncScreen` (OAuth 2.0 PKCE connect flow, per-calendar toggles, `Sync Now`, `reauth_required` recovery banner, `Disconnect`).

---

## 4. Contract & State Integrity Rules

1. **Strict Server vs. Client State Separation**:
   - **TanStack Query (`core/query/`)**: Owns all server-derived data (subjects, tasks, plans, notes, quizzes, analytics, notifications). Screens consume typed feature hooks (`useTasksQuery()`, `useCreateTaskMutation()`), never raw `fetch` calls.
   - **Redux Toolkit (`core/store/`)**: Owns *only* client/ephemeral/background-critical state:
     - `authSlice`: in-memory access token, user session status (`hydrating` | `authenticated` | `unauthenticated`).
     - `timerSlice`: active Pomodoro phase, `startedAtEpochMs`, `targetDurationMs`, `pausedRemainingMs`, linked `subjectId`/`taskId` (persisted to `AsyncStorage` for cold-start/background survival).
     - `uiPreferencesSlice`: theme mode (`light` default | `dark` | `system`), last active planner view (`day` | `week`).
2. **Contract-First Binding (Zero Fake Backends)**:
   - Every feature API module (`features/<domain>/api/`) validates request payloads and server responses against Zod schemas mirroring `docs/api/rest-api-specification.md`.
   - Before a backend endpoint is implemented, screens bind to the typed hook interface; unimplemented actions are **never** stubbed with fake `setTimeout` success responses. Any feature awaiting backend deployment is gated behind an explicit feature flag or disabled state with clear copy—never a silent no-op button.
3. **Mandatory 4-State Rendering (`Loading`, `Empty`, `Error`, `Success`)**:
   - Every data-driven screen uses a unified state-resolution pattern:
     - `isLoading && !data` -> Render layout-matched `SkeletonBox` placeholders (never a blocking full-screen spinner when partial cache exists).
     - `isError && !data` -> Render `ErrorState` with human-readable message from `ApiError` taxonomy and a real `Retry` (`refetch()`) handler.
     - `data && isEmpty(data)` -> Render `EmptyState` with domain-accurate copy and real navigation/creation CTAs (e.g., `Create Your First Subject`, `Start a 25m Focus Session`) — **zero hardcoded dummy items**.
     - `data` -> Render `Success` UI; background refetches show subtle non-blocking indicators; offline mutations show `OfflineBanner` / queued badge.
4. **Offline-First & Optimistic Reconciliation**:
   - `timer` session logs, `flashcards` ratings, and `tasks` completion toggles enqueue idempotent mutations (`clientMutationId` UUID) in `core/offline/` when `NetInfo` reports offline or on transient `5xx`/network errors, and flush automatically on reconnect.

---

## 5. UI Testing & Verification Plan

All tests run via Jest + React Native Testing Library (`@testing-library/react-native`) with `jest-expo` preset.

### 5.1 Primitive Component Unit Tests (`shared/ui/__tests__/`)
- Verify every primitive (`Button`, `Input`, `Card`, `Badge`, `Chip`, `ProgressRing`, `SegmentedControl`, `BottomSheet`, `StateViews`, `ConfirmDialog`):
  - Renders correctly in both **Light** and **Dark** themes.
  - Enforces disabled/loading guards (pressing `Button` while `loading={true}` does **not** fire `onPress` a second time).
  - Exposes required `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` (`disabled`, `selected`, `busy`).
  - Handles long text truncation (`numberOfLines`) without layout overflow.

### 5.2 4-State Screen & Hook Tests (`features/<domain>/__tests__/`)
- Mock the typed API client / TanStack Query responses (using deterministic test fixtures *only inside `__tests__/`*, never in app source) to verify all 4 states per screen:
  1. **Loading**: Renders skeleton placeholders (`testID="*-skeleton"`), hides primary list.
  2. **Empty**: Renders empty-state copy and verifies primary CTA navigates or opens the expected modal.
  3. **Error**: Renders `ErrorState`, and pressing `Retry` triggers `refetch()`.
  4. **Success**: Renders real data fields, user interactions (e.g., task toggle, quiz option selection, flashcard flip + rating, AI plan `Approve & Apply` confirmation) invoke the expected mutations with Zod-valid payloads.
- **Offline & Timer Tests**: Unit-test `timerSlice` background elapsed-time calculation across `AppState` transitions and `core/offline/` queue flush idempotency.

### 5.3 Accessibility & Performance Verification Gate
- **Accessibility Checks**:
  - Automated RNTL assertions verifying `accessibilityLabel` on all icon-only buttons and `minHeight >= 44` / `hitSlop` on compact controls.
  - Verify non-color indicators (text + icon alongside `status.*` and `mastery.*` tokens).
  - Verify `useReducedMotion()` fallback paths in `ProgressRing` and `Flashcard` flip tests.
- **Performance Checks**:
  - Verify `FlashList` usage with `estimatedItemSize` and `React.memo` row components on long lists (`TasksScreen`, `NotesBrowserScreen`, `TutorChatScreen`, `DeckDetailScreen`).
  - Verify zero inline object/function churn in `renderItem` props and Reanimated worklet execution on UI thread (no `runOnJS` inside high-frequency frame callbacks).
