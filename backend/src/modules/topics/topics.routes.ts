import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  addTopicRevisionHandler,
  createTopicHandler,
  deleteTopicHandler,
  getTopicHandler,
  listTopicsHandler,
  updateTopicHandler,
} from './topics.controller';
import {
  AddRevisionSchema,
  CreateTopicSchema,
  ListTopicsQuerySchema,
  TopicParamsSchema,
  UpdateTopicSchema,
} from './topics.schemas';

export const topicsRouter = Router();

topicsRouter.use(requireAuth, standardApiLimiter);

topicsRouter.get(
  '/',
  validateRequest({ query: ListTopicsQuerySchema }),
  listTopicsHandler,
);
topicsRouter.post(
  '/',
  validateRequest({ body: CreateTopicSchema }),
  createTopicHandler,
);
topicsRouter.get(
  '/:id',
  validateRequest({ params: TopicParamsSchema }),
  getTopicHandler,
);
topicsRouter.patch(
  '/:id',
  validateRequest({ params: TopicParamsSchema, body: UpdateTopicSchema }),
  updateTopicHandler,
);
topicsRouter.post(
  '/:id/revisions',
  validateRequest({ params: TopicParamsSchema, body: AddRevisionSchema }),
  addTopicRevisionHandler,
);
topicsRouter.delete(
  '/:id',
  validateRequest({ params: TopicParamsSchema }),
  deleteTopicHandler,
);
