# StudyFlow — Mobile Component Inventory (Phase 2)

> **Owner**: Mobile App Architect  
> **Status**: Implementation-Ready Phase 2 Specification  
> **Baseline References**: [navigation-and-ux-spec.md](file:///e:/Notes/docs/mobile/navigation-and-ux-spec.md), [system-architecture.md](file:///e:/Notes/docs/architecture/system-architecture.md)  
> **Total Components**: **23** (`12` Core UI Primitives + `11` Domain Widgets)

---

## Architecture & Token Rules
1. **Dependency Boundary**: Core UI Primitives live in `mobile/src/shared/ui/` and have **zero** imports from `src/features/`. Domain Widgets live in `mobile/src/features/<domain>/components/` (or `src/shared/ui/` for cross-feature rich-content renderers `CodeBlockView` and `MathTextView` so feature modules never import each other's internals).
2. **Design Tokens**: Every component consumes `theme.colors`, `theme.typography`, `theme.spacing`, `theme.radii`, and `theme.elevation` from `src/shared/theme/`. Zero inline hex values or magic spacing numbers.
3. **Motion**: All Reanimated worklets run on the UI thread and check `useReducedMotion()` to provide an instant or subtle-fade fallback.
4. **Accessibility**: Every interactive element enforces a minimum `44×44pt` hit target (`minHeight: 44, minWidth: 44` or `hitSlop`), WCAG AA contrast, and explicit `accessibilityRole` / `accessibilityLabel`.

---

## 1. Core UI Primitives (`12` Components)

### 1.1 `Button`
- **File Location**: `src/shared/ui/Button.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface ButtonProps {
    label: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    disabled?: boolean;
    leftIcon?: React.ReactNode;
    fullWidth?: boolean;
    accessibilityLabel?: string;
    accessibilityHint?: string;
    testID?: string;
  }
  ```
- **Token Dependencies**: `accent.primary`, `text.inverse`, `bg.secondary`, `border.strong`, `status.error`, `type.h3`, `space.3`, `space.4`, `radius.md`.
- **Reanimated Animation Notes**: `Pressable` scale micro-feedback (`withSpring(0.97)` on press-in, `withSpring(1)` on press-out); `useReducedMotion()` disables scale transform and relies on opacity feedback.
- **Accessibility Requirements**: `accessibilityRole="button"`, `accessibilityLabel={accessibilityLabel ?? label}`, `accessibilityState={{ disabled: disabled || loading, busy: loading }}`. Minimum height `44pt` (`sm: 44`, `md: 48`, `lg: 52`).

### 1.2 `Text`
- **File Location**: `src/shared/ui/Text.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface TextProps extends RNTextProps {
    variant?: 'timer' | 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'bodySmall' | 'caption' | 'mono';
    color?: 'primary' | 'secondary' | 'tertiary' | 'inverse' | 'accent' | 'success' | 'warning' | 'error';
    tabularNums?: boolean;
    children: React.ReactNode;
  }
  ```
- **Token Dependencies**: `type.*` (`fontSize`, `lineHeight`, `fontWeight`, `letterSpacing`, `maxFontSizeMultiplier`), `text.*`, `accent.primary`, `status.*`.
- **Reanimated Animation Notes**: Static by default; exposes `AnimatedText = Animated.createAnimatedComponent(Text)` for shared-value transitions if needed.
- **Accessibility Requirements**: `allowFontScaling={true}` globally, `maxFontSizeMultiplier` mapped from typography scale (e.g., `1.15` for `timer`, `1.5` for `body`), `accessibilityRole="header"` when `variant` is `display` | `h1` | `h2` (overridable).

### 1.3 `Card`
- **File Location**: `src/shared/ui/Card.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface CardProps {
    children: React.ReactNode;
    variant?: 'elevated' | 'outlined' | 'soft';
    padding?: 'none' | 'sm' | 'md' | 'lg';
    onPress?: () => void;
    accessibilityLabel?: string;
    style?: StyleProp<ViewStyle>;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `bg.secondary`, `border.subtle`, `radius.lg`, `space.3` / `space.4` / `space.5`, `elevation.sm`.
- **Reanimated Animation Notes**: When `onPress` is provided, subtle `0.985` scale spring on press-in; `useReducedMotion()` falls back to opacity `0.85`.
- **Accessibility Requirements**: Non-interactive cards use `accessible={false}` (allowing children to be focused individually); interactive cards set `accessibilityRole="button"`, `accessibilityLabel`, and `minHeight: 44`.

### 1.4 `Input`
- **File Location**: `src/shared/ui/Input.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface InputProps extends Omit<TextInputProps, 'style'> {
    label: string;
    error?: string;
    helperText?: string;
    leftAccessory?: React.ReactNode;
    rightAccessory?: React.ReactNode;
    isPassword?: boolean;
    disabled?: boolean;
  }
  ```
- **Token Dependencies**: `bg.secondary`, `bg.elevated`, `text.primary`, `text.secondary`, `text.tertiary`, `border.subtle`, `border.strong`, `accent.primary`, `status.error`, `type.body`, `type.bodySmall`, `space.2`, `space.3`, `radius.md`.
- **Reanimated Animation Notes**: Smooth `150ms` `withTiming` border-color transition on focus/error; `useReducedMotion()` applies instant color change.
- **Accessibility Requirements**: Explicit visible `label`, `accessibilityLabel={label}`, `accessibilityState={{ disabled }}`, `accessibilityHint={error ?? helperText}`. Password visibility toggle button is `44×44pt` with `accessibilityRole="button"` and `accessibilityLabel="Show password"` / `"Hide password"`. Input container `minHeight: 48`.

### 1.5 `Badge`
- **File Location**: `src/shared/ui/Badge.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface BadgeProps {
    label: string;
    tone?: 'neutral' | 'primary' | 'ai' | 'success' | 'warning' | 'error';
    icon?: React.ReactNode;
    size?: 'sm' | 'md';
  }
  ```
- **Token Dependencies**: `bg.secondary`, `accent.primarySoft`, `accent.primary`, `accent.aiSoft`, `accent.ai`, `status.*`, `status.*Soft`, `type.caption`, `space.1`, `space.2`, `radius.sm`.
- **Reanimated Animation Notes**: None (static status indicator).
- **Accessibility Requirements**: `accessibilityRole="text"`, `accessibilityLabel={label}`. Semantic tones MUST pair `icon` + `label` text so status is never conveyed by color alone.

### 1.6 `BottomSheet`
- **File Location**: `src/shared/ui/BottomSheet.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface BottomSheetProps {
    visible: boolean;
    onClose: () => void;
    title: string;
    snapPoints?: Array<number | string>;
    dismissible?: boolean;
    children: React.ReactNode;
    footer?: React.ReactNode;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `bg.overlay`, `border.subtle`, `text.primary`, `type.h2`, `space.4`, `space.5`, `radius.xl`, `elevation.lg`.
- **Reanimated Animation Notes**: Backdrop `withTiming` opacity (`0 <-> 1`, `200ms`) + sheet `withSpring` (`damping: 22, stiffness: 220, mass: 0.8`) on `translateY` + pan-to-dismiss gesture; `useReducedMotion()` uses `150ms` opacity fade.
- **Accessibility Requirements**: `accessibilityViewIsModal={true}`, `accessibilityRole="none"` on container with `accessibilityLabel={title}` on header, close `×` button `44×44pt` (`accessibilityRole="button"`, `accessibilityLabel="Close sheet"`).

### 1.7 `Skeleton`
- **File Location**: `src/shared/ui/Skeleton.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface SkeletonProps {
    width: number | `${number}%`;
    height: number;
    variant?: 'rect' | 'circle' | 'text';
    borderRadius?: number;
  }
  ```
- **Token Dependencies**: `bg.secondary`, `border.subtle`, `radius.sm`, `radius.full`.
- **Reanimated Animation Notes**: Continuous `opacity` pulse (`0.45 <-> 0.85`, `duration: 900`, `withRepeat(..., -1, true)`); `useReducedMotion()` renders static `0.65` opacity.
- **Accessibility Requirements**: `accessible={false}`, `importantForAccessibility="no-hide-descendants"` so screen readers skip decorative loading placeholders (parent container announces loading state).

### 1.8 `EmptyState`
- **File Location**: `src/shared/ui/EmptyState.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface EmptyStateProps {
    icon: React.ReactNode;
    title: string;
    description: string;
    primaryAction?: { label: string; onPress: () => void };
    secondaryAction?: { label: string; onPress: () => void };
  }
  ```
- **Token Dependencies**: `text.primary`, `text.secondary`, `accent.primarySoft`, `type.h2`, `type.body`, `space.4`, `space.6`, `space.12`.
- **Reanimated Animation Notes**: Subtle `FadeIn` (`200ms`) on mount; `useReducedMotion()` renders immediately.
- **Accessibility Requirements**: Heading uses `accessibilityRole="header"`, icon container has `accessible={false}`, action buttons delegate to `Button` (`44pt+` target).

### 1.9 `ErrorState`
- **File Location**: `src/shared/ui/ErrorState.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface ErrorStateProps {
    title?: string;
    message: string;
    onRetry?: () => void;
    retryLabel?: string;
    variant?: 'card' | 'inlineBanner';
  }
  ```
- **Token Dependencies**: `status.error`, `status.errorSoft`, `text.primary`, `text.secondary`, `border.subtle`, `type.h3`, `type.bodySmall`, `space.3`, `space.4`, `radius.lg`.
- **Reanimated Animation Notes**: `FadeIn` (`150ms`) on appearance; `useReducedMotion()` renders immediately.
- **Accessibility Requirements**: `accessibilityRole="alert"`, `accessibilityLiveRegion="polite"`, always pairs warning/error icon with explicit text, retry `Button` meets `44×44pt`.

### 1.10 `ProgressBar`
- **File Location**: `src/shared/ui/ProgressBar.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface ProgressBarProps {
    progress: number; // 0 to 1
    tone?: 'primary' | 'focus' | 'ai' | 'success' | 'warning';
    height?: number;
    accessibilityLabel: string;
  }
  ```
- **Token Dependencies**: `bg.secondary`, `accent.primary`, `accent.focus`, `accent.ai`, `status.success`, `status.warning`, `radius.full`.
- **Reanimated Animation Notes**: Width/scaleX animated with `withTiming(clamped, { duration: 350, easing: Easing.out(Easing.cubic) })`; `useReducedMotion()` updates immediately.
- **Accessibility Requirements**: `accessibilityRole="progressbar"`, `accessibilityLabel`, `accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}`.

### 1.11 `ProgressRing`
- **File Location**: `src/shared/ui/ProgressRing.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface ProgressRingProps {
    progress: number; // 0 to 1
    size: number;
    strokeWidth?: number;
    tone?: 'primary' | 'focus' | 'success' | 'warning' | 'error';
    centerContent?: React.ReactNode;
    accessibilityLabel: string;
  }
  ```
- **Token Dependencies**: `bg.secondary`, `accent.primary`, `accent.focus`, `status.success`, `status.warning`, `status.error`.
- **Reanimated Animation Notes**: `AnimatedCircle` (`react-native-svg`) `strokeDashoffset` driven by `withTiming(targetOffset, { duration: 450, easing: Easing.out(Easing.cubic) })`; `useReducedMotion()` snaps `strokeDashoffset` directly.
- **Accessibility Requirements**: `accessibilityRole="progressbar"`, `accessibilityLabel`, `accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}`.

### 1.12 `SegmentedTabs`
- **File Location**: `src/shared/ui/SegmentedTabs.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface SegmentedTabItem<T extends string> {
    value: T;
    label: string;
    badgeCount?: number;
  }
  export interface SegmentedTabsProps<T extends string> {
    items: ReadonlyArray<SegmentedTabItem<T>>;
    value: T;
    onChange: (value: T) => void;
    accessibilityLabel?: string;
  }
  ```
- **Token Dependencies**: `bg.secondary`, `bg.elevated`, `text.primary`, `text.secondary`, `border.subtle`, `type.bodySmall`, `space.1`, `radius.md`, `elevation.sm`.
- **Reanimated Animation Notes**: Active pill `translateX` animated via `withSpring({ damping: 20, stiffness: 240 })`; `useReducedMotion()` snaps pill position.
- **Accessibility Requirements**: Container `accessibilityRole="tablist"`; each tab `accessibilityRole="tab"`, `accessibilityState={{ selected: isSelected }}`, `minHeight: 44`.

---

## 2. Domain Widgets (`11` Components)

### 2.1 `PomodoroRing`
- **File Location**: `src/features/timer/components/PomodoroRing.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface PomodoroRingProps {
    remainingMs: number;
    totalMs: number;
    phase: 'focus' | 'shortBreak' | 'longBreak';
    status: 'idle' | 'running' | 'paused' | 'completed';
    size?: number; // default 240
  }
  ```
- **Token Dependencies**: `accent.focus`, `accent.primary`, `status.success`, `bg.secondary`, `text.primary`, `text.secondary`, `type.timer`, `type.bodySmall`.
- **Reanimated Animation Notes**: Wraps `ProgressRing` (`strokeDashoffset` `withTiming`) plus subtle breathing opacity pulse (`0.92 <-> 1.0`) on the active ring arc when `status === 'running'`; disabled when `useReducedMotion()` is true.
- **Accessibility Requirements**: `accessibilityRole="timer"`, `accessibilityLabel` summarizes phase & remaining minutes (e.g., `"Focus session, 18 minutes remaining"`). **Do not** announce every second tick; only announce phase transitions/completion via `accessibilityLiveRegion="polite"`. Uses `tabularNums` capped at `1.15x` font scale.

### 2.2 `FloatingTimerBar`
- **File Location**: `src/features/timer/components/FloatingTimerBar.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface FloatingTimerBarProps {
    visible: boolean;
    remainingMs: number;
    phase: 'focus' | 'shortBreak' | 'longBreak';
    status: 'running' | 'paused';
    subjectTitle?: string;
    onPressReturn: () => void;
    onTogglePause: () => void;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `border.subtle`, `accent.focus`, `text.primary`, `text.secondary`, `type.bodySmall`, `type.h3`, `space.3`, `space.4`, `radius.lg`, `elevation.md`.
- **Reanimated Animation Notes**: Enters/exits above the tab bar using `withSpring` `translateY` (`damping: 22, stiffness: 220`); `useReducedMotion()` uses `150ms` fade.
- **Accessibility Requirements**: Docked height `>= 48pt`. Main body `accessibilityRole="button"` (`"Return to Focus Room, 14:20 remaining"`); pause/resume icon button is `44×44pt` (`accessibilityRole="button"`, `accessibilityLabel="Pause timer"` / `"Resume timer"`).

### 2.3 `MasteryBadge`
- **File Location**: `src/features/mastery/components/MasteryBadge.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface MasteryBadgeProps {
    scorePercent: number; // 0-100
    isUnassessed?: boolean;
    showDecayWarning?: boolean;
    size?: 'sm' | 'md';
  }
  ```
- **Token Dependencies**: `mastery.low`, `mastery.mid`, `mastery.high`, `status.warning`, `bg.secondary`, `text.secondary`, `type.caption`, `space.1`, `space.2`, `radius.sm`.
- **Reanimated Animation Notes**: None (static badge).
- **Accessibility Requirements**: **Never color alone** — maps score to icon + tier text + percentage (`0–39%`: `Needs Focus`, `40–74%`: `Developing`, `75–100%`: `Proficient`). `accessibilityRole="text"`, `accessibilityLabel="Mastery: 78%, Proficient"`.

### 2.4 `StudyBlockCard`
- **File Location**: `src/features/planner/components/StudyBlockCard.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface StudyBlockCardProps {
    block: {
      id: string;
      title: string;
      subjectName: string;
      startTime: string;
      endTime: string;
      source: 'studyflow' | 'google_calendar';
      hasConflict?: boolean;
      conflictLabel?: string;
      status: 'scheduled' | 'completed' | 'proposed';
    };
    onPress?: () => void;
    onStartFocus?: () => void;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `bg.secondary`, `accent.primary`, `status.warning`, `status.warningSoft`, `border.subtle`, `text.primary`, `text.secondary`, `type.h3`, `type.bodySmall`, `space.3`, `space.4`, `radius.lg`.
- **Reanimated Animation Notes**: Subtle `0.985` press scale on interactive StudyFlow blocks; `google_calendar` blocks are read-only muted surfaces without press animation.
- **Accessibility Requirements**: Minimum height `56pt`. Clearly announces source and conflict state in `accessibilityLabel` (e.g., `"Study block: Calculus II, 2:00 PM to 3:00 PM, conflicts with Physics Lab"`). Conflict indicator pairs `status.warning` border + warning triangle icon + text.

### 2.5 `TaskRow`
- **File Location**: `src/features/tasks/components/TaskRow.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface TaskRowProps {
    task: {
      id: string;
      title: string;
      subjectName?: string;
      dueLabel: string;
      priority: 'low' | 'medium' | 'high';
      estimatedMinutes: number;
      completed: boolean;
      isOverdue?: boolean;
    };
    onToggleComplete: (taskId: string) => void;
    onPress: (taskId: string) => void;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `border.subtle`, `text.primary`, `text.secondary`, `text.tertiary`, `accent.primary`, `status.error`, `status.warning`, `type.h3`, `type.caption`, `space.2`, `space.3`, `space.4`, `radius.md`.
- **Reanimated Animation Notes**: Checkbox triggers `withSequence(withSpring(0.92), withSpring(1))` + `Haptics.impactAsync(Light)`; `useReducedMotion()` updates check icon/color immediately.
- **Accessibility Requirements**: Checkbox button wrapped in `44×44pt` `Pressable` (`accessibilityRole="checkbox"`, `accessibilityState={{ checked: task.completed }}`, `accessibilityLabel="Mark [title] as complete"`). Priority uses icon + text label, never color alone.

### 2.6 `QuizOptionCard`
- **File Location**: `src/features/quizzes/components/QuizOptionCard.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface QuizOptionCardProps {
    optionKey: string; // e.g. 'A', 'B'
    label: string;
    mode: 'single' | 'multi';
    selected: boolean;
    evaluationState?: 'correct' | 'incorrect' | 'missed';
    disabled?: boolean;
    onPress: () => void;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `accent.primary`, `accent.primarySoft`, `status.success`, `status.successSoft`, `status.error`, `status.errorSoft`, `border.subtle`, `text.primary`, `type.body`, `space.3`, `space.4`, `radius.md`.
- **Reanimated Animation Notes**: `withSequence(withSpring(0.98), withSpring(1))` on selection + light haptic; `useReducedMotion()` skips scale.
- **Accessibility Requirements**: `minHeight: 52`. `accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}`, `accessibilityState={{ selected, checked: selected, disabled }}`. Evaluation state pairs Checkmark/X icon + `"Correct"` / `"Incorrect"` text.

### 2.7 `CodeBlockView`
- **File Location**: `src/shared/ui/CodeBlockView.tsx` *(shared rich-content widget consumed by `quizzes` and `tutor` without cross-feature coupling)*
- **TypeScript Props Summary**:
  ```ts
  export interface CodeBlockViewProps {
    code: string;
    language?: string;
    showLineNumbers?: boolean;
    copyable?: boolean;
    maxHeight?: number;
  }
  ```
- **Token Dependencies**: `bg.secondary`, `border.subtle`, `text.primary`, `text.tertiary`, `type.mono`, `type.caption`, `space.2`, `space.3`, `radius.sm`.
- **Reanimated Animation Notes**: Copy button shows `150ms` fade feedback (`"Copied"`).
- **Accessibility Requirements**: Horizontal `ScrollView` for long lines without wrapping/clipping; Copy button is `44×44pt` (`accessibilityRole="button"`, `accessibilityLabel="Copy code snippet"`). Code container sets `accessibilityLabel={`Code snippet in ${language ?? 'plain text'}`}`.

### 2.8 `MathTextView`
- **File Location**: `src/shared/ui/MathTextView.tsx` *(shared rich-content widget consumed by `quizzes`, `tutor`, and `notes`)*
- **TypeScript Props Summary**:
  ```ts
  export interface MathTextViewProps {
    content: string; // Markdown + LaTeX delimiters ($...$, $$...$$)
    variant?: 'body' | 'bodySmall';
    selectable?: boolean;
  }
  ```
- **Token Dependencies**: `text.primary`, `text.secondary`, `bg.secondary`, `type.body`, `type.bodySmall`, `type.mono`, `space.2`, `radius.sm`.
- **Reanimated Animation Notes**: None (deterministic render).
- **Accessibility Requirements**: Provides plain-text fallback `accessibilityLabel` stripped of raw LaTeX delimiters for screen readers; supports `allowFontScaling={true}`.

### 2.9 `FlashcardDeckCard`
- **File Location**: `src/features/flashcards/components/FlashcardDeckCard.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface FlashcardDeckCardProps {
    deck: {
      id: string;
      title: string;
      subjectName: string;
      totalCards: number;
      dueCount: number;
      masteredCount: number;
    };
    onPress: () => void;
    onQuickReview?: () => void;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `border.subtle`, `accent.primary`, `accent.primarySoft`, `text.primary`, `text.secondary`, `type.h3`, `type.bodySmall`, `space.3`, `space.4`, `radius.lg`, `elevation.sm`.
- **Reanimated Animation Notes**: Press scale `0.985` spring on card tap; `useReducedMotion()` falls back to opacity.
- **Accessibility Requirements**: `accessibilityRole="button"`, `accessibilityLabel="[Deck Title], [Subject], [N] cards due for review"`. Quick Review pill button meets `44pt` height.

### 2.10 `WeeklyChartCard`
- **File Location**: `src/features/analytics/components/WeeklyChartCard.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface DailyBarDatum {
    dayLabel: string; // 'Mon'..'Sun'
    minutes: number;
    targetMinutes: number;
  }
  export interface WeeklyChartCardProps {
    title: string;
    data: ReadonlyArray<DailyBarDatum>;
    totalMinutes: number;
    selectedDayIndex?: number;
    onSelectDay?: (index: number) => void;
  }
  ```
- **Token Dependencies**: `bg.elevated`, `bg.secondary`, `accent.primary`, `accent.focus`, `status.success`, `text.primary`, `text.secondary`, `type.h2`, `type.caption`, `space.2`, `space.4`, `radius.lg`.
- **Reanimated Animation Notes**: Bar heights animate with `withTiming(height, { duration: 400, easing: Easing.out(Easing.cubic) })`; `useReducedMotion()` sets final bar height immediately.
- **Accessibility Requirements**: Each day bar touch target is `>= 44×44pt` (`accessibilityRole="button"`, `accessibilityLabel="Monday: 45 minutes studied of 60 minute goal"`). Summary header exposes total minutes as readable text.

### 2.11 `CitationChip`
- **File Location**: `src/features/tutor/components/CitationChip.tsx`
- **TypeScript Props Summary**:
  ```ts
  export interface CitationChipProps {
    index: number;
    noteId: string;
    noteTitle: string;
    pageOrSection?: string;
    onPress: (noteId: string) => void;
  }
  ```
- **Token Dependencies**: `accent.aiSoft`, `accent.ai`, `text.primary`, `type.caption`, `space.1`, `space.2`, `radius.sm`.
- **Reanimated Animation Notes**: Subtle `0.96` press scale; `useReducedMotion()` uses opacity.
- **Accessibility Requirements**: `accessibilityRole="link"`, `accessibilityLabel="Citation 1: Lecture 4.pdf, page 3. Double tap to open note"`, `minHeight: 44` (via `hitSlop` if visually compact `28pt` chip inline in chat).
