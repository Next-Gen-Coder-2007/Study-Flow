# StudyFlow — Module Dependency Map & Phased Build Order

**Version**: 1.0  
**Owner**: Mobile App Architect  
**Status**: Implementation-Ready Specification  

---

## 1. Module-by-Module Dependency Graph

All 16 StudyFlow modules follow a strict directed acyclic graph (DAG). Lower-level domain modules never import or depend on higher-level orchestration/analytics modules.

```mermaid
flowchart TD
    CORE["Phase 0: Core Infra, Design Tokens, DB & Auth Middleware"]

    AUTH["1. Authentication & Profile"]
    SUBJ["3. Subjects & Topics"]
    NOTIF["9. Notifications"]

    TASKS["4. Academic Tasks"]
    GOALS["5. Daily & Weekly Goals"]
    NOTES["14. Notes & Learning Materials"]
    GCAL["8. Google Calendar"]

    TIMER["7. Focus Room & Timer"]
    FLASH["13. Flashcards"]
    MAST["15. Topic Mastery"]

    QUIZ["11. AI Quiz Engine"]
    ATTEMPT["12. Quiz Attempts & Evaluation"]
    TUTOR["10. AI Study Tutor"]
    PLAN["6. Study Planner"]

    DASH["2. Dashboard"]
    ANALYT["16. Analytics & Weekly Reports"]

    CORE --> AUTH
    CORE --> NOTIF

    AUTH --> SUBJ
    AUTH --> GOALS
    AUTH --> GCAL

    SUBJ --> TASKS
    SUBJ --> NOTES
    SUBJ --> TIMER
    SUBJ --> FLASH
    SUBJ --> MAST

    TASKS --> TIMER
    GOALS --> TIMER
    AUTH --> NOTIF

    NOTES --> TUTOR
    NOTES --> QUIZ
    NOTES --> FLASH

    QUIZ --> ATTEMPT
    ATTEMPT --> MAST
    FLASH --> MAST
    TIMER --> MAST

    SUBJ --> TUTOR
    MAST --> TUTOR

    TASKS --> PLAN
    GOALS --> PLAN
    GCAL --> PLAN
    MAST --> PLAN
    NOTIF --> PLAN

    TIMER --> DASH
    TASKS --> DASH
    GOALS --> DASH
    FLASH --> DASH
    PLAN --> DASH

    TIMER --> ANALYT
    ATTEMPT --> ANALYT
    FLASH --> ANALYT
    MAST --> ANALYT
    GOALS --> ANALYT
    NOTIF --> ANALYT
```

---

## 2. Phased Build Order

### Phase 0: Foundation & Shared Infrastructure (Prerequisite for All)
- **Scope**: Monorepo/repo scaffolding, TypeScript strict config, design tokens (Light/Dark), shared UI primitives, Express error/logging middleware, MongoDB connection, Redis + BullMQ setup, Zod request validation, Gemini client wrapper, and API contract conventions.
- **Unlocks**: Phase 1.

### Phase 1: Identity & Core Academic Taxonomy
| Module | Depends On | Key Outputs Needed by Downstream Modules |
| :--- | :--- | :--- |
| **1. Authentication & Profile** | Phase 0 | `req.user.id`, JWT + rotating refresh tokens, IANA timezone, Pomodoro defaults, `expo-secure-store` session manager. |
| **3. Subjects & Topics** | Module 1 | `subjectId` and `topicId` ownership validation, subject color tokens, topic difficulty metadata. |
| **9. Notifications (Core)** | Phase 0, Module 1 | Device push token registration, `NotificationPreference` (quiet hours), local notification scheduler, BullMQ dispatch queue. |

### Phase 2: Execution Primitives & External Context
| Module | Depends On | Key Outputs Needed by Downstream Modules |
| :--- | :--- | :--- |
| **4. Academic Tasks** | Modules 1, 3 | Task CRUD, due dates, priority, status transitions. |
| **5. Daily & Weekly Goals** | Module 1 | Target minutes/tasks, timezone-aware streak calculation service. |
| **14. Notes & Learning Materials** | Modules 1, 3 | Markdown notes, PDF upload, BullMQ text extraction + chunking + Gemini embeddings (`NoteChunk`). |
| **8. Google Calendar** | Module 1 | OAuth 2.0 encrypted token store, incremental `syncToken` busy-event cache, `reauth_required` state handling. |

### Phase 3: Active Study & Knowledge Retention
| Module | Depends On | Key Outputs Needed by Downstream Modules |
| :--- | :--- | :--- |
| **7. Focus Room & Timer** | Modules 1, 3, 4, 5, 9 | Offline-resilient RTK timer slice, local phase notifications, `FocusSession` idempotent sync, goal progress updates. |
| **13. Flashcards** | Modules 1, 3, 14 | FSRS/SM-2 scheduling engine, offline review queue, AI draft flashcards from notes. |
| **15. Topic Mastery (Base)** | Modules 1, 3, 7, 13 | Initial `TopicMastery` schema, time-on-task & flashcard retention signals, daily decay BullMQ job. |

### Phase 4: AI Assessment & Grounded Tutoring
| Module | Depends On | Key Outputs Needed by Downstream Modules |
| :--- | :--- | :--- |
| **11. AI Quiz Engine** | Modules 1, 3, 14 | Multi-format Gemini quiz generation (`responseSchema` + Zod), note-grounded & curriculum-based quizzes. |
| **12. Quiz Attempts & Evaluation** | Modules 11, 15 | Deterministic MCQ/Numerical graders, sandboxed Code/Debugging runner, Gemini rubric grader, `TopicMastery` accuracy updates. |
| **10. AI Study Tutor** | Modules 1, 3, 14, 15 | User-scoped RAG retrieval, Explain/Socratic/Step-by-Step modes, sliding-window memory, sandboxed tool calls. |

### Phase 5: Intelligent Planning & Synthesis
| Module | Depends On | Key Outputs Needed by Downstream Modules |
| :--- | :--- | :--- |
| **6. Study Planner** | Modules 4, 5, 8, 9, 15 | Conflict-free AI/deterministic schedule generation, **approval-gated** `proposed -> active` workflow, optional Calendar export & session reminders. |
| **2. Dashboard** | Modules 4, 5, 6, 7, 13 | Unified daily snapshot aggregating today's plan, due tasks/cards, active timer banner, goal ring, and streak. |

### Phase 6: Longitudinal Insights & Reporting
| Module | Depends On | Key Outputs Needed by Downstream Modules |
| :--- | :--- | :--- |
| **16. Analytics & Weekly Reports** | Modules 5, 7, 9, 12, 13, 15 | Study velocity, consistency heatmap, subject breakdown, scheduled Sunday BullMQ Weekly Report + push/email digest. |

---

## 3. Parallelization Rules for Engineering Teams

1. **Backend & Mobile Parallelism**: Once API contracts (Zod schemas + OpenAPI) for a phase are locked, `mobile-frontend-engineer` can build against typed contracts while `backend-architect` and `database-engineer` implement repositories and routes.
2. **AI Engineering Parallelism**: `ai-study-tutor-engineer`, `ai-quiz-assessment-engineer`, and `ai-study-planner-engineer` can develop prompts, Zod `responseSchema`s, and golden eval datasets in parallel as soon as Phase 2 (`Notes` & `Tasks`) and Phase 3 (`TopicMastery`) interfaces are defined.
3. **No Cross-Feature Mobile Imports**: Even in Phase 5 (`Dashboard`), the Dashboard feature consumes aggregated API endpoints (`GET /api/v1/dashboard`) or public barrel hooks—never internal components or private Redux internals of `timer`, `tasks`, or `flashcards`.
