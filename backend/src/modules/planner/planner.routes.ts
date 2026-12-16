import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  createBlockHandler,
  deleteBlockHandler,
  generateAiDailyPlanHandler,
  generateAiWeeklyPlanHandler,
  generateDailyPlanHandler,
  getDailyPlannerHandler,
  getWeeklyPlannerHandler,
  updateBlockHandler,
} from './planner.controller';
import {
  BlockParamsSchema,
  CreateBlockSchema,
  DailyPlannerQuerySchema,
  GenerateDailyPlanSchema,
  UpdateBlockSchema,
  WeeklyPlannerQuerySchema,
} from './planner.schemas';

export const plannerRouter = Router();

plannerRouter.use(requireAuth, standardApiLimiter);

plannerRouter.get(
  '/daily',
  validateRequest({ query: DailyPlannerQuerySchema }),
  getDailyPlannerHandler,
);
plannerRouter.post(
  '/daily/generate',
  validateRequest({ body: GenerateDailyPlanSchema }),
  generateDailyPlanHandler,
);
plannerRouter.post(
  '/daily/generate-ai',
  validateRequest({ body: GenerateDailyPlanSchema }),
  generateAiDailyPlanHandler,
);
plannerRouter.post(
  '/weekly/generate-ai',
  validateRequest({ body: WeeklyPlannerQuerySchema }),
  generateAiWeeklyPlanHandler,
);
plannerRouter.post(
  '/blocks',
  validateRequest({ body: CreateBlockSchema }),
  createBlockHandler,
);
plannerRouter.patch(
  '/blocks/:id',
  validateRequest({ params: BlockParamsSchema, body: UpdateBlockSchema }),
  updateBlockHandler,
);
plannerRouter.delete(
  '/blocks/:id',
  validateRequest({ params: BlockParamsSchema }),
  deleteBlockHandler,
);
plannerRouter.get(
  '/weekly',
  validateRequest({ query: WeeklyPlannerQuerySchema }),
  getWeeklyPlannerHandler,
);
