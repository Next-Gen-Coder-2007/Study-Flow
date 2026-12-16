import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  deleteGoalHandler,
  listGoalsHandler,
  upsertGoalHandler,
} from './goals.controller';
import {
  GoalParamsSchema,
  ListGoalsQuerySchema,
  UpsertGoalSchema,
} from './goals.schemas';

export const goalsRouter = Router();

goalsRouter.use(requireAuth, standardApiLimiter);

goalsRouter.get(
  '/',
  validateRequest({ query: ListGoalsQuerySchema }),
  listGoalsHandler,
);
goalsRouter.put(
  '/',
  validateRequest({ body: UpsertGoalSchema }),
  upsertGoalHandler,
);
goalsRouter.delete(
  '/:id',
  validateRequest({ params: GoalParamsSchema }),
  deleteGoalHandler,
);
