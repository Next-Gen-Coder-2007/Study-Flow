import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import {
  aiComputeLimiter,
  standardApiLimiter,
} from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { IsoDateOnlySchema, ObjectIdSchema } from '../../shared/validation/common';
import { requireAuth } from '../auth/auth.middleware';
import {
  createQuizRecoveryPlan,
  generateWeeklyReport,
  getLearningAnalytics,
  listMissedSessions,
  listWeeklyReports,
  scheduleComebackSession,
} from './intelligence.service';

const AttemptParamSchema = z.object({ attemptId: ObjectIdSchema }).strict();
const BlockParamSchema = z.object({ blockId: ObjectIdSchema }).strict();

export const intelligenceRouter = Router();
intelligenceRouter.use(requireAuth);

intelligenceRouter.get(
  '/analytics/overview',
  standardApiLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      sendSuccess(res, await getLearningAnalytics(req.user.id), 200);
    } catch (err) {
      next(err);
    }
  },
);

intelligenceRouter.post(
  '/intelligence/quiz-recovery/:attemptId',
  standardApiLimiter,
  validateRequest({ params: AttemptParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      sendSuccess(
        res,
        await createQuizRecoveryPlan(
          req.user.id,
          String(req.params.attemptId),
        ),
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

intelligenceRouter.get(
  '/intelligence/missed-sessions',
  standardApiLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      sendSuccess(res, await listMissedSessions(req.user.id), 200);
    } catch (err) {
      next(err);
    }
  },
);

intelligenceRouter.post(
  '/intelligence/missed-sessions/:blockId/comeback',
  standardApiLimiter,
  validateRequest({
    params: BlockParamSchema,
    body: z.object({ targetDate: IsoDateOnlySchema.optional() }).strict(),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { targetDate } = req.body as { targetDate?: string };
      sendSuccess(
        res,
        await scheduleComebackSession(
          req.user.id,
          String(req.params.blockId),
          targetDate,
        ),
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

intelligenceRouter.get(
  '/reports/weekly',
  standardApiLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      sendSuccess(res, await listWeeklyReports(req.user.id), 200);
    } catch (err) {
      next(err);
    }
  },
);

intelligenceRouter.post(
  '/reports/weekly/generate',
  aiComputeLimiter,
  validateRequest({
    body: z.object({ weekStart: IsoDateOnlySchema.optional() }).strict(),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { weekStart } = req.body as { weekStart?: string };
      sendSuccess(res, await generateWeeklyReport(req.user.id, weekStart), 201);
    } catch (err) {
      next(err);
    }
  },
);
