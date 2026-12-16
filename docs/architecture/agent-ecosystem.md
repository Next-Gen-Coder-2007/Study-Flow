# StudyFlow Agent Ecosystem Architecture

This document defines the multi-agent topology, responsibility boundaries, and handoff protocols for building **StudyFlow**.

## 1. Agent Topology

```mermaid
flowchart TD
    MAA["Mobile App Architect"] --> MUX["Mobile UI/UX Designer"]
    MAA --> MFE["Mobile Frontend Engineer"]
    MAA --> BA["Backend Architect"]
    BA --> DBE["Database Engineer"]
    BA --> IE["Integrations Engineer"]
    BA --> AAA["AI Agent Architect"]
    AAA --> ASTE["AI Study Tutor Engineer"]
    AAA --> AQAE["AI Quiz & Assessment Engineer"]
    AAA --> ASPE["AI Study Planner Engineer"]
    MFE --> QA["QA & Testing Engineer"]
    BA --> QA
    AAA --> QA
    BA --> SEC["Security Engineer"]
    AAA --> SEC
    IE --> SEC
```

## 2. Responsibility Matrix & Boundaries

| Agent | Primary Ownership | Must Coordinate With | Explicit Boundary (Does NOT Own) |
| :--- | :--- | :--- | :--- |
| **Mobile App Architect** | App architecture, modularization, Expo Router structure, state strategy, cross-feature consistency, ADRs | All agents (technical tie-breaker) | Detailed visual styling, backend DB schemas, AI prompt internals |
| **Mobile UI/UX Designer** | Design system tokens, typography, spacing, layouts, Reanimated micro-interactions, accessibility specs | Mobile App Architect, Mobile Frontend Engineer | Writing production API/state logic or backend code |
| **Mobile Frontend Engineer** | React Native/Expo screens, components, RTK/TanStack Query, offline persistence, UI states | Mobile UI/UX Designer, Backend Architect | Designing DB schemas, server-side AI orchestration |
| **Backend Architect** | Node.js/Express modular APIs, contracts, auth middleware, validation, BullMQ orchestration, error handling | Mobile Frontend Engineer, Database Engineer, Security Engineer | Mobile UI components, raw Mongoose index tuning without DB Engineer |
| **Database Engineer** | MongoDB/Mongoose schemas, relationships, compound indexes, query optimization, migrations, seeds | Backend Architect, Security Engineer | Express route handlers, mobile state management |
| **AI Agent Architect** | Server-side AI orchestration, Gemini tool calling, structured outputs, RAG, memory, approval gates | Backend Architect, Domain AI Engineers, Security Engineer | Direct unrestricted DB queries, mobile UI rendering |
| **AI Study Tutor Engineer** | Concept explanations, Socratic mode, step-by-step numerical/code teaching, PDF/notes Q&A | AI Agent Architect, Backend Architect | Quiz grading rubrics, calendar scheduling |
| **AI Quiz & Assessment Engineer** | Multi-format quiz generation, difficulty calibration, MCQ/theoretical/numerical/code validation, explanations | AI Agent Architect, Database Engineer, QA | Study planning/calendar sync, UI animations |
| **AI Study Planner Engineer** | Daily/weekly plans, time analysis, prioritization, deadline awareness, conflict detection, rescheduling | AI Agent Architect, Integrations Engineer | OAuth token lifecycle, push notification delivery |
| **Integrations Engineer** | Google Calendar OAuth & sync, Expo push notifications, email notifications, external API error recovery | Backend Architect, Security Engineer, AI Study Planner | Core quiz/tutor AI logic, mobile screen layouts |
| **QA & Testing Engineer** | Unit, integration, E2E, API, mobile UI, regression, edge-case, and performance testing | All implementation agents | Approving security exceptions without Security Engineer |
| **Security Engineer** | Auth/JWT security, tenant isolation, OAuth token encryption, rate limiting, AI tool sandboxing, privacy | Backend Architect, Integrations Engineer, AI Agent Architect | Feature prioritization, UI visual design |

## 3. Dependency & Handoff Rules

1. **Architecture First**: `mobile-app-architect` and `backend-architect` establish module boundaries and API contracts before feature implementation begins.
2. **Design Before Screen Code**: `mobile-ui-ux-designer` documents screen specs, states (loading/empty/error/success), and tokens before `mobile-frontend-engineer` implements a screen.
3. **Contract-Driven Integration**: `mobile-frontend-engineer` and `backend-architect` agree on typed request/response schemas (Zod/OpenAPI) before parallelizing work.
4. **Schema Coordination**: `database-engineer` reviews all schema/index changes with `backend-architect` before `backend-architect` writes repository queries.
5. **Sandboxed AI Tools**: `ai-study-tutor-engineer`, `ai-quiz-assessment-engineer`, and `ai-study-planner-engineer` only access data through explicitly defined, user-scoped backend service functions approved by `ai-agent-architect` and `security-engineer`.
6. **Mandatory Gates**: No feature is complete until `qa-testing-engineer` verifies tests and `security-engineer` signs off on auth, permissions, data isolation, or external integrations.
