import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  DashboardQuerySchema,
  getDashboardSummaryHandler,
} from './dashboard.controller';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, standardApiLimiter);

dashboardRouter.get(
  '/summary',
  validateRequest({ query: DashboardQuerySchema }),
  getDashboardSummaryHandler,
);
