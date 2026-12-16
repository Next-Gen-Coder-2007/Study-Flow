import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { isDatabaseReady } from './config/database';
import { loadEnv } from './config/env';
import { logger } from './config/logger';
import { authRouter } from './modules/auth/auth.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { flashcardsRouter } from './modules/flashcards/flashcards.routes';
import { formulasRouter } from './modules/formulas/formulas.routes';
import { goalsRouter } from './modules/goals/goals.routes';
import { calendarRouter } from './modules/integrations/calendar.routes';
import { intelligenceRouter } from './modules/intelligence/intelligence.routes';
import { notesRouter } from './modules/notes/notes.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { plannerRouter } from './modules/planner/planner.routes';
import { quizzesRouter } from './modules/quizzes/quizzes.routes';
import { sessionsRouter } from './modules/sessions/sessions.routes';
import { subjectsRouter } from './modules/subjects/subjects.routes';
import { tasksRouter } from './modules/tasks/tasks.routes';
import { topicsRouter } from './modules/topics/topics.routes';
import { tutorRouter } from './modules/tutor/tutor.routes';
import { usersRouter } from './modules/users/users.routes';
import { ForbiddenError, NotFoundError } from './shared/errors/AppError';
import { errorMiddleware } from './shared/middleware/errorMiddleware';
import { requestIdMiddleware } from './shared/middleware/requestId';

export function createApp() {
  const env = loadEnv();
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(helmet());

  const allowedOrigins = env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Native mobile apps omit Origin; allow when absent or explicitly listed.
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError('CORS origin not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-Id',
        'Idempotency-Key',
      ],
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req) => req.requestId ?? 'unknown',
      }),
    );
  }

  app.get('/', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'studyflow-backend',
      health: '/healthz',
      ready: '/readyz',
      api: '/api/v1',
    });
  });

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'studyflow-backend' });
  });

  app.get('/readyz', (_req, res) => {
    const dbReady = isDatabaseReady();
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ready' : 'not_ready',
      database: dbReady ? 'connected' : 'disconnected',
    });
  });

  const apiV1 = express.Router();
  apiV1.use('/auth', authRouter);
  apiV1.use('/users', usersRouter);
  apiV1.use('/dashboard', dashboardRouter);
  apiV1.use('/planner', plannerRouter);
  apiV1.use('/study-sessions', sessionsRouter);
  apiV1.use('/integrations/google-calendar', calendarRouter);
  apiV1.use('/notifications', notificationsRouter);
  apiV1.use('/notes', notesRouter);
  apiV1.use('/tutor', tutorRouter);
  apiV1.use('/quizzes', quizzesRouter);
  apiV1.use('/flashcards', flashcardsRouter);
  apiV1.use('/formulas', formulasRouter);
  apiV1.use('/', intelligenceRouter);
  apiV1.use('/subjects', subjectsRouter);
  apiV1.use('/topics', topicsRouter);
  apiV1.use('/tasks', tasksRouter);
  apiV1.use('/goals', goalsRouter);

  app.use('/api/v1', apiV1);

  app.use((req, _res, next) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorMiddleware);
  return app;
}
