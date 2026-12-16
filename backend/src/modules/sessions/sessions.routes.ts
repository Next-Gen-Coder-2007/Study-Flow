import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  cancelSessionHandler,
  finishSessionHandler,
  getActiveSessionHandler,
  getSessionHandler,
  interruptSessionHandler,
  listSessionsHandler,
  pauseSessionHandler,
  resumeSessionHandler,
  startSessionHandler,
  switchPhaseHandler,
} from './sessions.controller';
import {
  FinishSessionSchema,
  InterruptSessionSchema,
  ListSessionsQuerySchema,
  SessionParamsSchema,
  StartSessionSchema,
  SwitchPhaseSchema,
} from './sessions.schemas';

export const sessionsRouter = Router();

sessionsRouter.use(requireAuth, standardApiLimiter);

sessionsRouter.get('/active', getActiveSessionHandler);
sessionsRouter.get(
  '/',
  validateRequest({ query: ListSessionsQuerySchema }),
  listSessionsHandler,
);
sessionsRouter.post(
  '/start',
  validateRequest({ body: StartSessionSchema }),
  startSessionHandler,
);
sessionsRouter.get(
  '/:id',
  validateRequest({ params: SessionParamsSchema }),
  getSessionHandler,
);
sessionsRouter.post(
  '/:id/pause',
  validateRequest({ params: SessionParamsSchema }),
  pauseSessionHandler,
);
sessionsRouter.post(
  '/:id/resume',
  validateRequest({ params: SessionParamsSchema }),
  resumeSessionHandler,
);
sessionsRouter.post(
  '/:id/switch-phase',
  validateRequest({ params: SessionParamsSchema, body: SwitchPhaseSchema }),
  switchPhaseHandler,
);
sessionsRouter.post(
  '/:id/interrupt',
  validateRequest({ params: SessionParamsSchema, body: InterruptSessionSchema }),
  interruptSessionHandler,
);
sessionsRouter.post(
  '/:id/finish',
  validateRequest({ params: SessionParamsSchema, body: FinishSessionSchema }),
  finishSessionHandler,
);
sessionsRouter.post(
  '/:id/cancel',
  validateRequest({ params: SessionParamsSchema }),
  cancelSessionHandler,
);
