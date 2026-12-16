# StudyFlow Technical Documentation

Implementation-ready product, architecture, database, API, mobile UX, and AI specifications for **StudyFlow**.

## Phase 1 Deliverables Index

| Section | Document | Owner | Description |
| :--- | :--- | :--- | :--- |
| **A. PRD** | [PRD.md](file:///e:/Notes/docs/product/PRD.md) | `mobile-app-architect` | Product vision, personas, user journeys, functional & non-functional requirements for all 16 modules, edge cases, permissions, error states. |
| **B. System Architecture** | [system-architecture.md](file:///e:/Notes/docs/architecture/system-architecture.md) | `mobile-app-architect` | Mobile, backend, database, AI, notification, integration, auth flow, and Mermaid data-flow diagrams. |
| **C. Database Spec** | [mongodb-specification.md](file:///e:/Notes/docs/database/mongodb-specification.md) | `database-engineer` | All 24 MongoDB collections, Mongoose schemas, `userId` ownership rules, ESR compound indexes, TTL/encryption, and validation. |
| **D. API Spec** | [rest-api-specification.md](file:///e:/Notes/docs/api/rest-api-specification.md) | `backend-architect` | 88 versioned `/api/v1` REST endpoints, Zod request/response contracts, auth, pagination, idempotency, rate limits, error codes. |
| **E. Navigation & UX** | [navigation-and-ux-spec.md](file:///e:/Notes/docs/mobile/navigation-and-ux-spec.md) | `mobile-ui-ux-designer` | Complete Expo Router tree (`(auth)`, `(tabs)`, `(modals)`), deep links, 4-state screen specs, design tokens, accessibility. |
| **F. AI Spec** | [ai-specification.md](file:///e:/Notes/docs/ai/ai-specification.md) | `ai-agent-architect` | Gemini model tiering, agent roles, 11 user-scoped tool contracts, RAG pipeline, Zod structured outputs, approval gates, evals. |
| **G. Dependency Map** | [dependency-map.md](file:///e:/Notes/docs/architecture/dependency-map.md) | `mobile-app-architect` | Module dependency DAG and 6-phase implementation order. |

## Ecosystem & ADR References
- [agent-ecosystem.md](file:///e:/Notes/docs/architecture/agent-ecosystem.md) — Agent topology, boundaries, and handoff rules.
- [tech-stack-decisions.md](file:///e:/Notes/docs/architecture/tech-stack-decisions.md) — Initial tech stack baseline and ADR template.

## Phase 2 Deliverables Index (Mobile UI/UX & Design System)

| Deliverable | Document | Owner | Description |
| :--- | :--- | :--- | :--- |
| **Design System** | [design-system.md](file:///e:/Notes/docs/design/design-system.md) | `mobile-ui-ux-designer` | Light-first + Dark theme color tokens, typography scale, 4pt/8pt spacing, radii, shadows, icons, and specs for all core UI elements & states. |
| **Screen Specs (27 Screens)** | [screen-specifications.md](file:///e:/Notes/docs/design/screen-specifications.md) | `mobile-ui-ux-designer` | Wireframes, components, interactions, navigation, and Loading/Empty/Error states for all 27 StudyFlow screens. |
| **Component Inventory** | [component-inventory.md](file:///e:/Notes/docs/design/component-inventory.md) | `mobile-app-architect` | 23 components (12 primitives + 11 domain widgets) with TypeScript prop contracts, tokens, Reanimated motion, and accessibility. |
| **Navigation Map** | [navigation-map.md](file:///e:/Notes/docs/design/navigation-map.md) | `mobile-app-architect` | Mermaid topology, Expo Router file mapping, transition/gesture guards, auth gate, and deep links. |
| **UI Implementation Plan** | [ui-implementation-plan.md](file:///e:/Notes/docs/design/ui-implementation-plan.md) | `mobile-frontend-engineer` | Toolchain setup, `mobile/src/` layout, 6-stage UI build order, zero-fake-data rules, and RNTL testing plan. |

## Phase 11 Deliverables Index (Production Readiness & Quality)

| Deliverable | Document | Description |
| :--- | :--- | :--- |
| **Deployment Guide** | [deployment-guide.md](file:///e:/Notes/docs/deployment/deployment-guide.md) | Backend Docker/env production config, MongoDB Atlas, EAS Android/iOS build instructions, push & logging setup. |
| **Testing Report** | [testing-report.md](file:///e:/Notes/docs/quality/testing-report.md) | Verified test results across all 9 backend suites (35 tests), 8 mobile suites (14 tests), and security audit. |
| **Known Limitations & Roadmap** | [known-limitations-and-roadmap.md](file:///e:/Notes/docs/quality/known-limitations-and-roadmap.md) | Honest assessment of local vs. live-deployment gaps and v1.1–v1.3 roadmap. |
