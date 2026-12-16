# StudyFlow — Mobile Design System Specification (Phase 2)

> **Owner**: Mobile UI/UX Designer  
> **Status**: Phase 2 Production Specification  
> **Applies To**: `apps/mobile` (React Native, Expo, TypeScript, React Native Reanimated, `lucide-react-native`, `react-native-svg`)  
> **Default Theme**: **Light Theme** (with first-class **Dark Theme** and `System` follow support)  
> **Baseline Reference**: [navigation-and-ux-spec.md](file:///e:/Notes/docs/mobile/navigation-and-ux-spec.md)

---

## 1. Design Philosophy & Principles

1. **Calm Academic Focus**: High-contrast, low-clutter surfaces designed for multi-hour study sessions without visual fatigue.
2. **Light-First Clarity, Dark-Ready Precision**: Light mode is the initial default (`bg.primary: #F8FAFC`); Dark mode uses true surface stepping (`#0B0F19` → `#111827` → `#1E293B`) rather than muddy greys.
3. **Zero Magic Numbers**: Every color, font size, spacing unit, radius, and shadow MUST come from `theme.*` tokens.
4. **Purposeful Motion**: Reanimated worklets (`60/120fps` UI thread) communicate state transitions (timer rings, card flips, sheet springs, micro-confirmations) and always respect `useReducedMotion()`.
5. **Accessible by Default**: Minimum `44×44pt` touch targets, WCAG AA contrast (`>= 4.5:1` body, `>= 3.0:1` large/UI), Dynamic Type scaling, and non-color indicators (icons + labels alongside semantic colors).
6. **No Excessive Decoration**: Avoid heavy multi-stop gradients, neon glows, or decorative clutter. Use crisp `1pt` hairlines, generous whitespace, and tabular numerals.

---

## 2. Color Tokens

### 2.1 Semantic Surface, Text & Border Tokens

| Token | Light Theme (Default) | Dark Theme | Semantic Role & WCAG AA Contrast |
| :--- | :--- | :--- | :--- |
| `bg.primary` | `#F8FAFC` | `#0B0F19` | Primary screen canvas |
| `bg.secondary` | `#F1F5F9` | `#111827` | Grouped sections, input fills, secondary containers |
| `bg.elevated` | `#FFFFFF` | `#1E293B` | Cards, bottom sheets, modals, tab bar |
| `bg.subtleHover` | `#E2E8F0` | `#273549` | Pressed state for ghost/list rows |
| `bg.overlay` | `rgba(15, 23, 42, 0.45)` | `rgba(2, 6, 23, 0.72)` | Modal & bottom-sheet backdrop scrim |
| `text.primary` | `#0F172A` | `#F8FAFC` | Headings, primary body (`>= 14.5:1` on `bg.primary`/`bg.elevated`) |
| `text.secondary` | `#475569` | `#CBD5E1` | Subtitles, metadata, labels (`>= 6.5:1` on `bg.primary`/`bg.elevated`) |
| `text.tertiary` | `#64748B` | `#94A3B8` | Placeholders, disabled text, timestamps (`>= 4.6:1` on `bg.elevated`) |
| `text.inverse` | `#FFFFFF` | `#0F172A` | Text/icons on solid `accent.primary` or high-contrast fills |
| `border.subtle` | `#E2E8F0` | `#1E293B` | Card hairlines, list dividers, tab bar top border |
| `border.strong` | `#CBD5E1` | `#334155` | Input borders, outlined buttons, active dividers |
| `border.focus` | `#2563EB` | `#3B82F6` | Focused input ring (`2pt` stroke) |

### 2.2 Brand, Focus & AI Accent Tokens

| Token | Light Theme | Dark Theme | Usage & Pairing Rule |
| :--- | :--- | :--- | :--- |
| `accent.primary` | `#2563EB` | `#3B82F6` | Primary CTAs, active tab icon/label, links (`>= 4.5:1` with `text.inverse` in Light; Dark uses `#FFFFFF` text on `#2563EB` or `#0F172A` on `#60A5FA` — see Button spec) |
| `accent.primaryPressed` | `#1D4ED8` | `#2563EB` | Pressed primary button fill |
| `accent.primarySoft` | `#EFF6FF` | `rgba(59, 130, 246, 0.16)` | Selected chips, active segmented pill, subtle highlight |
| `accent.focus` | `#0D9488` | `#14B8A6` | Focus timer ring, deep-work badges, active Pomodoro pill |
| `accent.focusSoft` | `#F0FDFA` | `rgba(20, 184, 166, 0.16)` | Focus room active ambient surface |
| `accent.ai` | `#7C3AED` | `#A78BFA` | AI Tutor, AI Quiz, AI Plan badges (always paired with `Sparkles` icon) |
| `accent.aiSoft` | `#F5F3FF` | `rgba(167, 139, 250, 0.16)` | AI suggestion cards, RAG citation pills, Socratic mode pill |

### 2.3 Semantic Status & Mastery Tokens

> **Rule**: Status and mastery colors MUST ALWAYS be paired with an icon and/or explicit text label (never color alone).

| Token | Light Theme | Dark Theme | Usage |
| :--- | :--- | :--- | :--- |
| `status.success` | `#15803D` | `#22C55E` | Correct answers, completed tasks, goal met, synced |
| `status.successSoft` | `#F0FDF4` | `rgba(34, 197, 94, 0.15)` | Success banner / badge fill |
| `status.warning` | `#B45309` | `#F59E0B` | Stale mastery decay, schedule conflicts, partial credit |
| `status.warningSoft` | `#FFFBEB` | `rgba(245, 158, 11, 0.15)` | Warning banner / conflict highlight |
| `status.error` | `#B91C1C` | `#EF4444` | Form errors, incorrect quiz answers, destructive actions |
| `status.errorSoft` | `#FEF2F2` | `rgba(239, 68, 68, 0.15)` | Error banner / destructive button soft fill |
| `status.info` | `#0369A1` | `#38BDF8` | Informational callouts, sync status |
| `status.infoSoft` | `#F0F9FF` | `rgba(56, 189, 248, 0.15)` | Info banner fill |
| `mastery.low` | `#DC2626` | `#F87171` | 0–39% (`Needs Focus` + `AlertCircle` icon) |
| `mastery.mid` | `#D97706` | `#FBBF24` | 40–74% (`Developing` + `TrendingUp` icon) |
| `mastery.high` | `#15803D` | `#4ADE80` | 75–100% (`Proficient` / `Mastered` + `CheckCircle2` icon) |

### 2.4 Subject Accent Palette (User-Selectable, 8 Curated Swatches)

Used for subject color bars (`4pt` left accent), calendar block borders, and chart series.

| Swatch Key | Light Hex | Dark Hex |
| :--- | :--- | :--- |
| `subject.blue` | `#2563EB` | `#60A5FA` |
| `subject.teal` | `#0D9488` | `#2DD4BF` |
| `subject.violet` | `#7C3AED` | `#A78BFA` |
| `subject.amber` | `#D97706` | `#FBBF24` |
| `subject.rose` | `#E11D48` | `#FB7185` |
| `subject.emerald` | `#059669` | `#34D399` |
| `subject.indigo` | `#4F46E5` | `#818CF8` |
| `subject.slate` | `#475569` | `#94A3B8` |

---

## 3. Typography Scale

- **Primary Sans-Serif**: System native (`SF Pro Text` / `SF Pro Display` on iOS; `Roboto` on Android) for crisp rendering and zero bundle overhead.
- **Monospace**: `Menlo` (iOS) / `monospace` (Android) for programming quizzes, debugging snippets, and AI Tutor code blocks.
- **Tabular Numerals**: Apply `fontVariant: ['tabular-nums']` on all timers, percentages, countdowns, and metric counters to prevent horizontal jitter.
- **Dynamic Type**: `allowFontScaling={true}` globally, with `maxFontSizeMultiplier` capped only where circular/ring geometry would clip.

| Token | Size (`sp`) | Line Height (`sp`) | Weight | Letter Spacing | `maxFontSizeMultiplier` | Usage |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `type.timer` | `56` | `64` | `700` | `-1.0` | `1.15` | Focus Room countdown (`tabular-nums`) |
| `type.display` | `28` | `34` | `700` | `-0.5` | `1.30` | Hero titles, Quiz score %, Onboarding headers |
| `type.h1` | `22` | `28` | `700` | `-0.3` | `1.35` | Screen titles, Modal headers |
| `type.h2` | `18` | `24` | `600` | `-0.2` | `1.40` | Section headers, Card titles |
| `type.h3` | `16` | `22` | `600` | `0` | `1.40` | List row titles, Button labels, Input text |
| `type.body` | `15` | `22` | `400` | `0` | `1.50` | Primary reading copy, Notes, AI Tutor messages |
| `type.bodySmall` | `13` | `18` | `400` | `0.1` | `1.50` | Subtitles, metadata, helper text, error messages |
| `type.caption` | `11` | `15` | `500` | `0.3` | `1.40` | Badges, timestamps, bottom tab labels |
| `type.mono` | `13` | `19` | `400` | `0` | `1.30` | Code blocks, numerical unit formulas |

---

## 4. Spacing Scale (4pt / 8pt Grid)

| Token | Value (`pt`) | Primary Usage |
| :--- | :---: | :--- |
| `space.0` | `0` | Reset |
| `space.1` | `4` | Tight icon-to-text gap, badge internal vertical padding |
| `space.2` | `8` | Compact list item gaps, inline chip gaps, badge horizontal padding |
| `space.3` | `12` | Card internal element spacing, form label-to-input gap |
| `space.4` | `16` | **Standard screen horizontal gutter (`16pt`)**, standard card padding |
| `space.5` | `20` | Modal/bottom-sheet horizontal & header padding |
| `space.6` | `24` | Vertical separation between distinct sections |
| `space.8` | `32` | Major layout group separation |
| `space.12` | `48` | Empty state top/bottom breathing room |

**Layout Constants**:
- **Screen Horizontal Gutter**: `16pt` (`space.4`) on phones (`< 414pt`), `20pt` (`space.5`) on large phones.
- **Readable Max Width**: `640pt` centered horizontally on tablets/landscape (`>= 680pt`).
- **Card Stack Gap**: `12pt` (`space.3`) between cards in a vertical feed.
- **Scroll Bottom Clearance**: `24pt` + `insets.bottom` (or `80pt` when floating Focus Mini-Bar is visible).

---

## 5. Border Radii

| Token | Value (`pt`) | Usage |
| :--- | :---: | :--- |
| `radius.sm` | `8` | Badges, tags, code blocks, small icon containers |
| `radius.md` | `12` | Buttons, text inputs, list rows, segmented control inner pill |
| `radius.lg` | `16` | Cards, subject tiles, flashcard surfaces, modals/alerts |
| `radius.xl` | `24` | Bottom sheets (top corners), hero banners |
| `radius.full` | `9999` | Pills, filter chips, circular avatars, progress rings |

> **Nested Radius Rule**: Inner elements inside a `radius.lg` (`16pt`) card with `12pt` padding use `radius.sm` (`8pt`) or `radius.md` (`12pt`) for concentric visual harmony.

---

## 6. Shadows & Elevation

### 6.1 Light Theme (Subtle Shadows + `1pt` Hairline)
`shadowColor: '#0F172A'`

| Token | iOS Shadow | Android `elevation` | Border | Usage |
| :--- | :--- | :---: | :--- | :--- |
| `elevation.none` | `shadowOpacity: 0` | `0` | `1pt border.subtle` | Flat grouped rows, inline banners |
| `elevation.sm` | `opacity: 0.05, radius: 6, offset: {0, 2}` | `2` | `1pt border.subtle` | Standard cards, subject tiles |
| `elevation.md` | `opacity: 0.10, radius: 12, offset: {0, 4}` | `5` | `1pt border.subtle` | Floating Focus Mini-Bar, sticky bottom CTA bar |
| `elevation.lg` | `opacity: 0.16, radius: 20, offset: {0, 8}` | `10` | `1pt border.subtle` | Bottom sheets, modal dialogs, popovers |

### 6.2 Dark Theme (Surface Stepping)
Drop shadows are visually muted on `#0B0F19`. Dark theme conveys depth via **luminance stepping** + `1pt` `border.subtle`:
- Canvas: `bg.primary` (`#0B0F19`)
- Inset/Grouped: `bg.secondary` (`#111827`)
- Elevated Card/Sheet/TabBar: `bg.elevated` (`#1E293B`) + `1pt` `#334155` (`border.strong` on floating sheets)

---

## 7. Icons

- **Library**: `lucide-react-native` (clean, consistent `2px` rounded-cap geometry).
- **Stroke Width**: `1.75` for `16–20pt` icons; `2.0` for `24pt+` icons.
- **Size Scale**:
  - `icon.xs` (`14pt`): Inline badge icons, mastery tier dot-icons.
  - `icon.sm` (`16pt`): Input leading/trailing icons, chip icons, metadata icons.
  - `icon.md` (`20pt`): Button icons, list row leading icons, card header actions.
  - `icon.lg` (`24pt`): Bottom tab bar icons, header navigation icons (`Bell`, `ArrowLeft`, `X`, `Plus`).
  - `icon.xl` (`48pt`): Empty-state & error-state hero icons inside `72×72pt` tinted circular/rounded containers.
- **Touch Target Wrapper**: Any interactive icon-only control MUST be wrapped in a `Pressable` with `minWidth: 44, minHeight: 44` (or `hitSlop`) and explicit `accessibilityRole="button"` + `accessibilityLabel`.

---

## 8. Component Specifications

### 8.1 Buttons (`AppButton`)

All buttons enforce `minHeight: 44pt` (`48pt` default for `md`, `52pt` for `lg`), `radius.md` (`12pt`), centered `type.h3` (`16sp` semibold), and Reanimated press scale (`0.97` on press-in).

| Variant | Background | Text / Icon Color | Border | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `primary` | `accent.primary` (`#2563EB`) | `#FFFFFF` | None | Main screen CTA (`Start Focus`, `Save Task`, `Generate Quiz`) |
| `secondary` | `bg.elevated` | `text.primary` | `1pt border.strong` | Secondary actions (`Cancel`, `Add Task`, `Adjust`) |
| `ghost` | `transparent` (`bg.subtleHover` on press) | `accent.primary` | None | Inline actions (`View All`, `Skip for now`, `Edit`) |
| `destructive` | `status.error` | `#FFFFFF` | None | Confirmed destructive actions (`Delete Account`, `Delete Task`) |
| `destructiveSoft` | `status.errorSoft` | `status.error` | `1pt status.error` (25% opacity) | Non-final destructive triggers (`Disconnect Calendar`) |
| `icon` | `transparent` or `bg.secondary` | `text.primary` | Optional `1pt border.subtle` | `44×44pt` circular/rounded icon actions |

**States**:
- **Loading**: Replaces/prepends label with `ActivityIndicator` (`size="small"`), keeps width stable to prevent layout shift, sets `disabled={true}` and `accessibilityState={{ busy: true }}`.
- **Disabled**: `opacity: 0.45`, `disabled={true}`, `accessibilityState={{ disabled: true }}`.
- **Haptics**: `Haptics.impactAsync(Light)` on `primary` and `destructive` press.

### 8.2 Inputs (`AppInput`, `SearchInput`, `TextArea`, `NumericUnitInput`)

- **Container**: `minHeight: 48pt`, `bg.secondary` fill, `radius.md` (`12pt`), `1pt border.subtle` (`2pt border.focus` when focused; `2pt status.error` when invalid).
- **Label**: `type.bodySmall` (`13sp` medium) `text.secondary`, `space.1` (`4pt`) above input. Required fields mark `*` cleanly.
- **Variants**:
  - `text` / `email`: Standard single-line, `autoCapitalize` configured appropriately.
  - `password`: Trailing `Eye` / `EyeOff` `44×44pt` toggle button with `accessibilityLabel="Show password"`.
  - `search`: Leading `Search` (`16pt`) icon, trailing `X` clear button (`44×44pt` hit area) when `value.length > 0`.
  - `multiline`: `minHeight: 104pt`, `textAlignVertical="top"`, optional character counter (`type.caption`) in bottom-right.
  - `numeric`: `keyboardType="decimal-pad"`, `tabular-nums`, optional trailing unit selector pill (e.g., `m/s`, `mol`, `min`).
- **Helper & Error States**: `type.bodySmall` below input. Error state shows `AlertCircle` (`14pt` `status.error`) + error message and sets `accessibilityState={{ invalid: true }}`.

### 8.3 Cards (`AppCard`)

Base card: `bg.elevated`, `radius.lg` (`16pt`), `padding: 16pt` (`space.4`), `elevation.sm` (Light) / `1pt border.subtle` (Dark).

| Variant | Visual Anatomy | Interaction |
| :--- | :--- | :--- |
| `summary` | Title + metric/status + body summary | Static container (`accessible={false}` on container, children focusable) |
| `interactive` | Leading icon/accent + title + subtitle + trailing `ChevronRight` | `Pressable` with `0.985` scale on press, `minHeight: 56pt` |
| `subject` | `4pt` left `subject.*` color bar + title (`numberOfLines={2}`) + topic count + `MasteryBadge` + due cards pill | Navigates to `Subject Details` |
| `task` | Leading `44×44pt` checkbox + title + subject pill + due time + priority badge (`icon + text`) | Checkbox toggles completion optimistically; row opens `Task Details` |
| `quiz` | Question type badge + prompt + format-specific answer area + feedback banner (results) | Interactive during quiz; expandable in results |
| `metric` | `type.caption` label + `type.display` `tabular-nums` value + delta chip (`+12%` with `ArrowUpRight`) | Optional tap to filter/drill down |

### 8.4 Modals & Bottom Sheets (`AppSheet`, `ConfirmDialog`)

- **Bottom Sheet (`AppSheet`)**:
  - Top corners `radius.xl` (`24pt`), `bg.elevated`, `bg.overlay` backdrop (`tap to dismiss` unless `preventDismiss` during unsaved form).
  - Centered drag handle (`36×4pt`, `border.strong`, `radius.full`, `8pt` top margin).
  - Standard snap points: `['45%', '85%']` or content-sized with `maxHeight: '90%'`.
  - Header: Title (`type.h2`) + `44×44pt` close `X` button + `1pt border.subtle` divider.
  - Keyboard Avoidance: Wraps body in `KeyboardAvoidingView` + `ScrollView` with pinned bottom CTA footer above safe-area bottom inset.
  - Motion: Reanimated `withSpring({ damping: 22, stiffness: 220, mass: 0.8 })`.
- **Confirmation Dialog (`ConfirmDialog`)**:
  - Used for destructive/irreversible actions (`Delete Account`, `Discard Quiz`, `Disconnect Calendar`).
  - Centered `maxWidth: 340pt`, `radius.lg`, title + concise consequence copy + stacked or 2-up `Cancel` (`secondary`) and `Confirm` (`destructive`).

### 8.5 Tabs (Bottom Tab Bar & Segmented Control)

- **Bottom Tab Bar (5 Tabs)**:
  - Height: `60pt` + `insets.bottom`. Surface: `bg.elevated` + `1pt border.subtle` top border.
  - Tabs: `Today` (`Home`), `Plan` (`Calendar`), `Focus` (`Timer`), `Study` (`BookOpen`), `Tutor` (`Sparkles`).
  - Active state: `accent.primary` icon + `type.caption` label (`600` weight) + subtle top pill indicator (`24×3pt`, `radius.full`). Inactive: `text.tertiary`.
  - **Persistent Focus Mini-Bar**: When timer is active outside `Focus` tab, docks `8pt` above tab bar (`height: 48pt`, `radius.lg`, `bg.elevated`, `elevation.md`, `accent.focus` pulsing dot + subject name + `tabular-nums` countdown + `Pause`/`Resume` `44×44pt` button).
- **Segmented / Pill Tabs (`SegmentedTabs`)**:
  - Container: `bg.secondary`, `radius.md` (`12pt`), `padding: 4pt`.
  - Active pill: `bg.elevated`, `radius.sm` (`8pt`), `elevation.sm`, animated `translateX` via Reanimated `withSpring`.
  - Min height: `44pt` total touch height. Used for `Day | Week`, `Topics | Notes | Decks | Quizzes`, `7D | 30D | Semester`.

### 8.6 Progress Indicators

- **Linear Progress Bar (`ProgressBar`)**:
  - Track: `bg.secondary`, `height: 8pt`, `radius.full`.
  - Fill: `accent.primary` (or `accent.focus` / `mastery.*`), animated `width` via Reanimated `withTiming(350ms)`.
- **Circular Progress Ring (`ProgressRing`)**:
  - Built with `react-native-svg` (`Circle`) + Reanimated `useAnimatedProps` on `strokeDashoffset`.
  - Sizes: `sm` (`48pt`, `4pt` stroke — subject mastery), `md` (`88pt`, `8pt` stroke — dashboard daily goal & quiz score), `lg` (`240pt`, `12pt` stroke — Focus Room Pomodoro timer).
  - Track: `border.subtle`; Active arc: `accent.focus` (timer) or `accent.primary` / `mastery.*` (goals/mastery), `strokeLinecap="round"`.
- **Stepper (`StepIndicator`)**:
  - Horizontal segmented bars (`height: 4pt`, `radius.full`, `space.2` gap) for Onboarding and Quiz Setup; active/completed steps use `accent.primary`, upcoming use `border.subtle`.

### 8.7 Charts (Minimal, Accessible Data Visualization)

- **Bar Chart** (Weekly study minutes, 7-day consistency):
  - Rounded top bars (`radius.sm` top corners, max width `24pt`), `accent.primary` for current/goal-met days, `border.strong` for inactive/below-goal days, dashed `1pt` horizontal goal reference line.
  - Tap-to-inspect tooltip pill above selected bar (`44pt` column hit target).
- **Line / Trend Chart** (Mastery trajectory):
  - Smooth `2pt` stroke (`accent.primary`), subtle `10%` opacity area fill beneath (no heavy multi-color gradients), `4pt` data point dots, tap-to-inspect value + date.
- **Ring / Donut Chart** (Subject time breakdown):
  - `14pt` stroke width, `2pt` gap between segments using `subject.*` tokens, centered total metric (`tabular-nums`), paired with a clean vertical legend list (swatch + subject name + hours + %).
- **Empty Chart State**: Never render empty axes alone; show centered `BarChart2` icon + `"Complete a study session to see trends"` + action link.

### 8.8 Empty States (`EmptyState`)

- Centered vertically inside available container with `space.6` (`24pt`) horizontal padding.
- **Anatomy**:
  1. `72×72pt` `radius.xl` tinted container (`accent.primarySoft` or `bg.secondary`) with `32pt` `lucide` icon.
  2. Concise, encouraging title (`type.h2`, `text.primary`, centered).
  3. 1–2 line explanation (`type.bodySmall`, `text.secondary`, centered, `maxWidth: 280pt`).
  4. Single primary `AppButton` CTA (`Create First Subject`, `Add a Task`, `Start Focus Session`) + optional `ghost` secondary link.
- **Strict Rule**: Never populate empty states with fake sample tasks, subjects, or mock analytics.

### 8.9 Loading Skeletons (`SkeletonLoader`)

- **Geometry Matching**: Every screen's loading state mirrors the exact card heights, circle sizes, and text line widths of its `Success` layout to prevent layout shift.
- **Appearance**: `bg.secondary` (Light) / `#1E293B` (Dark) with `radius.sm` / `radius.md`.
- **Motion**: Reanimated opacity pulse `0.45 ↔ 0.85` (`duration: 900ms`, `Easing.inOut(Easing.ease)`, `withRepeat(-1, true)`). Static `0.65` opacity when `useReducedMotion()` is true.
- **Accessibility**: `importantForAccessibility="no-hide-descendants"` and `accessible={false}` on skeleton containers; parent announces `"Loading"` once if needed.

### 8.10 Error States (`ErrorState`, `InlineErrorBanner`, `OfflineBanner`)

- **Full-Screen / Card Error (`ErrorState`)**:
  - `AlertTriangle` (`32pt`, `status.error`) in `status.errorSoft` container + human-readable title (`"Couldn't load your schedule"`) + concise reason + `Retry` `AppButton` (`primary` or `secondary`).
- **Inline Error Banner (`InlineErrorBanner`)**:
  - `bg: status.errorSoft`, `1pt border: status.error`, `radius.md`, `padding: 12pt`, `AlertCircle` icon + message + `Retry` `ghost` button (`44pt` hit area).
- **Offline Banner (`OfflineBanner`)**:
  - Docked slim bar (`36pt` height) below header using `bg.secondary` + `WifiOff` (`14pt`) + `"Offline mode — changes will sync automatically"` (`type.bodySmall`). Never blocks offline-capable features (Timer, Flashcards, Notes).
