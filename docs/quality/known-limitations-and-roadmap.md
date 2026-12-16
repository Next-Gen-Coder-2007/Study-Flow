# StudyFlow — Known Limitations & Future Roadmap

## 1. Known Limitations (Current State)
1. **Live Cloud Deployment & Physical Device Testing Not Executed Locally:**
   - Production Dockerfiles, `eas.json` build profiles, and [deployment-guide.md](file:///e:/Notes/docs/deployment/deployment-guide.md) are prepared, but live cloud deployment (MongoDB Atlas, hosted Node.js service) and physical Android/iOS EAS release build testing require external cloud/Apple/Google credentials and physical devices outside this local workspace.
2. **External Service Boundaries Mocked in Automated Tests:**
   - Integration tests run against real `mongodb-memory-server` and Express HTTP, while Google Gemini, Google Calendar, and Expo Push HTTP calls are deterministically mocked via their adapter interfaces.
3. **Programming Sandbox Language Scope:**
   - `codeSandbox.ts` executes JavaScript inside an isolated Node `vm` context; supporting Python/C++/Java requires an external container/Firecracker runner.
4. **OAuth `state` Nonce Verification:**
   - Google Calendar `buildGoogleConnectUrl` generates an HMAC `state`, while `handleGoogleCallback` currently exchanges `code` without enforcing a short-lived nonce/PKCE `code_verifier` check on callback.
5. **Server-Side Notification Sweep Scaling:**
   - The periodic reminder sweep runs via `setInterval` in `server.ts`; multi-instance horizontal scaling should migrate this to Redis + BullMQ repeatable jobs.
6. **Mobile Native Extras:**
   - `expo-notifications` and `expo-document-picker` (for binary PDF selection from device storage) are designed/supported on the backend and use graceful adapters; native package linking should be finalized when building the physical Dev Client.

---

## 2. Future Improvement Roadmap
1. **v1.1 (Pre-Store Launch):**
   - Add `%PDF-` magic-byte check on PDF uploads, nonce-backed OAuth `state` + PKCE verification, and Redis + BullMQ workers for notifications & async PDF embedding.
   - Install `expo-notifications` + `expo-document-picker` in `mobile/` and run Maestro E2E on physical Android & iOS release builds.
2. **v1.2 (Rich Pedagogy & Multi-Language Coding):**
   - Add isolated multi-language code execution sandbox (Python, Java, C++).
   - Add KaTeX math rendering and true token-by-token Gemini SSE streaming in mobile Tutor Chat.
3. **v1.3 (Scale & Telemetry):**
   - MongoDB Atlas Vector Search (`$vectorSearch` index) for large note libraries, Sentry crash reporting, and automated golden-dataset AI eval CI gates.
