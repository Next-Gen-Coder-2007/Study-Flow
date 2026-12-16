# StudyFlow Technology Stack & ADR Policy

## 1. Initial Technology Baseline

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Mobile App** | React Native, Expo, TypeScript | Cross-platform iOS/Android mobile client |
| **Navigation** | Expo Router | File-based typed routing & deep linking |
| **State & Data** | Redux Toolkit + TanStack Query | Client UI/session state + server state caching/sync |
| **Animations & Styling** | React Native Reanimated + NativeWind (or typed StyleSheet design system) | 60fps micro-interactions and consistent design tokens |
| **Backend Runtime** | Node.js, Express.js, TypeScript | Modular REST API & server-side orchestration |
| **Database** | MongoDB + Mongoose | Document storage, schema validation, indexing |
| **Cache & Jobs** | Redis + BullMQ | Background jobs (sync, notifications, weekly reports, spaced repetition) |
| **AI Platform** | Google Gemini API (server-side) | Structured outputs, tool calling, embeddings/RAG |
| **Integrations** | Google Calendar API, Expo Notifications | Calendar sync, OAuth 2.0, push & email notifications |

## 2. Changing Technology Direction

Agents may recommend alternatives when there is a strong technical reason (e.g., FlashList over FlatList for large lists, FSRS over SM-2 for spaced repetition, or StyleSheet tokens over NativeWind for build stability), **provided they document an Architecture Decision Record (ADR)** before changing direction.

### ADR Template

```markdown
# ADR-XXX: <Title>
- **Status**: Proposed | Accepted | Superseded
- **Owner**: <Agent Role>
- **Context**: What problem or limitation prompted this decision?
- **Decision**: What is the chosen approach?
- **Alternatives Considered**: What else was evaluated?
- **Trade-offs**: Pros, cons, migration cost, and impact on other agents.
```
