---
description: Global engineering standards, product context, and multi-agent collaboration rules for StudyFlow.
---

# StudyFlow — Global Engineering Instructions

**StudyFlow** is an AI-powered personal study management mobile application built to feel like a polished, production-grade academic companion—never a basic student CRUD app.

## 1. Initial Technology Direction
- **Mobile**: React Native, Expo, TypeScript, Expo Router, Redux Toolkit, TanStack Query, React Native Reanimated, NativeWind (or typed StyleSheet design system).
- **Backend**: Node.js, Express.js, TypeScript, MongoDB, Mongoose, Redis, BullMQ.
- **AI**: Server-side Google Gemini API (structured outputs, function/tool calling, embeddings & vector retrieval).
- **Integrations**: Google Calendar API (OAuth 2.0), Expo Notifications, transactional email.
- **Deviation Rule**: Agents may recommend alternatives when there is a strong technical reason, but **must document an ADR** in `docs/architecture/tech-stack-decisions.md` with trade-offs before changing direction.

## 2. Global Engineering Standards (Mandatory)
1. **TypeScript-first development**: Strict mode (`strict: true`); avoid `any` and unsafe casts.
2. **Clean architecture & modular code**: Feature-modular mobile structure; layered backend (`Route -> Controller -> Service -> Repository`).
3. **Reusable components**: Build composable, token-driven UI primitives without duplicating logic.
4. **Strong typing**: Share or mirror Zod schemas and DTOs across API boundaries.
5. **Clear naming conventions**: Descriptive, domain-accurate names for files, symbols, and endpoints.
6. **Separation of concerns**: Keep UI, state, transport, business logic, persistence, and AI prompts cleanly separated.
7. **No unnecessary dependencies**: Justify every new package; prefer standard library or existing stack tools.
8. **No hardcoded secrets**: Never commit API keys, JWT secrets, or OAuth credentials.
9. **Environment-based configuration**: Validate all env vars at startup with Zod; fail fast on missing config.
10. **Proper error handling**: Typed error taxonomy, centralized Express error middleware, recoverable mobile error states.
11. **Secure API communication**: HTTPS, short-lived JWTs + rotating refresh tokens, strict per-user `userId` ownership checks.
12. **Accessible mobile interfaces**: Minimum 44x44pt touch targets, WCAG AA contrast, screen-reader labels, Light & Dark themes.
13. **Consistent design tokens**: Zero magic colors/spacing; use centralized theme tokens.
14. **Meaningful tests**: Unit, integration, API contract, and AI eval tests covering edge cases and failure modes.
15. **Documentation for architectural decisions**: Record ADRs in `docs/architecture/`.
16. **No fake backend functionality**: Never stub endpoints to return hardcoded success while pretending persistence exists.
17. **No hardcoded dummy data presented as real user data**: Use real empty states when a student has no data yet.
18. **No placeholder buttons that appear functional**: Every visible interactive control must have a real handler or explicit disabled/unreleased gating.
19. **No unnecessary abstraction or overengineering**: Solve the current requirement cleanly without speculative frameworks.

## 3. Agent Collaboration Rules (Mandatory)
1. **Architecture Authority**: `mobile-app-architect` is responsible for overall technical consistency across features.
2. **Design Before Screen Code**: `mobile-ui-ux-designer` must document UI/UX specs (including loading, empty, error, and success states) before major screen implementation.
3. **Contract-First Integration**: `mobile-frontend-engineer` and `backend-architect` must agree on typed API contracts before parallelizing implementation.
4. **Coordinated Schema Changes**: `database-engineer` and `backend-architect` must coordinate all MongoDB schema and index changes.
5. **No Unrestricted AI DB Access**: AI agents must **never** directly access unrestricted databases.
6. **Validated AI Tools Only**: AI tools must invoke explicitly defined, user-scoped, Zod-validated backend service functions.
7. **Approval Gates**: Consequential actions (deleting data, overwriting/rescheduling study plans, modifying Google Calendar) require explicit user approval.
8. **Mandatory QA Gate**: `qa-testing-engineer` must validate features with real test execution before they are considered complete.
9. **Mandatory Security Gate**: `security-engineer` must review authentication, permissions, tenant isolation, AI tool execution, and sensitive integrations.
10. **Explicit Communication**: Agents must surface assumptions, cross-agent dependencies, and unresolved issues immediately.
11. **Zero Duplication of Ownership**: Respect agent boundaries in `docs/architecture/agent-ecosystem.md` to avoid conflicting implementations.
12. **Evidence-Only Completion**: Never invent completed functionality or claim tests passed without running them and observing output.

## 4. Workspace Ecosystem Map
- **Specialized Agents**: `.agents/plugins/studyflow-agents/agents/` (12 domain agents)
- **Reusable Skills**: `.agents/skills/` (42 engineering & domain skills + 12 `workflow-*` skills)
- **Architecture Docs**: `docs/architecture/agent-ecosystem.md`, `docs/architecture/tech-stack-decisions.md`
