# StudyFlow — Production Deployment Guide

## 1. Backend Production Configuration (`e:/Notes/backend`)

### Required Environment Variables
All variables are validated at startup in [env.ts](file:///e:/Notes/backend/src/config/env.ts). The server fails fast if any required secret is missing or invalid:

| Variable | Requirement in Production |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `PORT` | `4000` (or platform-assigned port) |
| `MONGODB_URI` | MongoDB Atlas SRV connection string (`mongodb+srv://...`) |
| `JWT_ACCESS_SECRET` | `>= 32` random characters |
| `JWT_REFRESH_SECRET` | `>= 32` random characters (distinct from access secret) |
| `TOKEN_ENCRYPTION_KEY` | `>= 32` random characters (must NOT be the dev default) |
| `CORS_ORIGINS` | Comma-separated allowlist of HTTPS origins |
| `GEMINI_API_KEY` | Server-side Google Gemini API key |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth 2.0 Client ID |
| `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth 2.0 Client Secret |
| `GOOGLE_REDIRECT_URI` | `studyflow://oauth/google-calendar/callback` |
| `LOG_LEVEL` | `info` |

### Docker Build & Run
```bash
cd backend
docker build -t studyflow-backend:latest .
docker run -p 4000:4000 --env-file .env.production studyflow-backend:latest
```
- **Health Check:** `GET /healthz` (`200 OK`)
- **Readiness Check:** `GET /readyz` (`200 OK` when MongoDB is connected, `503` otherwise)

### Production Database (MongoDB Atlas)
1. Provision a MongoDB 7.x cluster with TLS enforced and IP allowlisting / VPC peering.
2. Disable `autoIndex` in production (already configured in `database.ts`) and ensure all compound indexes from [mongodb-specification.md](file:///e:/Notes/docs/database/mongodb-specification.md) are built prior to traffic cutover.
3. Enable automated daily snapshots and point-in-time recovery.

---

## 2. Mobile Production Configuration (`e:/Notes/mobile`)

### API Endpoint Configuration
Set `EXPO_PUBLIC_API_URL` to your HTTPS production API base URL before building:
```bash
EXPO_PUBLIC_API_URL=https://api.studyflow.app/api/v1
```

### Push Notification Infrastructure (Expo + FCM / APNs)
1. Install `expo-notifications` in `mobile/` and configure FCM v1 service account credentials (Android) and APNs Auth Key (iOS) in Expo EAS.
2. Ensure the mobile client uploads its `ExponentPushToken` to `POST /api/v1/notifications/device-tokens` after login.

### Android Release Build (EAS)
Build profiles are configured in [eas.json](file:///e:/Notes/mobile/eas.json):
```bash
cd mobile
npx eas build --platform android --profile preview     # Internal APK for physical device testing
npx eas build --platform android --profile production  # Play Store AAB
```

### iOS Build Requirements
- **Apple Developer Account** (enrolled in Apple Developer Program).
- **EAS Credentials / Provisioning:** Managed via `npx eas credentials` (Distribution Certificate + App Store Provisioning Profile) with Push Notifications capability enabled for `studyflow`.
- **Command:** `npx eas build --platform ios --profile production` (runs on EAS macOS builders; local Xcode 16+ required only for local simulator/archive builds).

---

## 3. Error Monitoring & Logging
- **Backend Structured Logging:** Pino JSON logs (`src/config/logger.ts`) include `X-Request-Id` correlation and automatically redact `authorization`, `cookie`, `password`, `passwordHash`, `refreshToken`, `accessToken`, and `tokenHash`.
- **Recommended Production Telemetry:** Ship stdout JSON logs to your log aggregator (Datadog / CloudWatch / Grafana Loki) and attach Sentry SDKs to both `backend` and `mobile` for unhandled crash reporting.
