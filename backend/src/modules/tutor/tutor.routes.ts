import { Router } from 'express';
import {
  aiComputeLimiter,
  standardApiLimiter,
} from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  ConversationParamsSchema,
  createConversationHandler,
  CreateConversationSchema,
  listConversationMessagesHandler,
  listConversationsHandler,
  sendTutorMessageHandler,
  SendTutorMessageSchema,
} from './tutor.controller';

export const tutorRouter = Router();

tutorRouter.use(requireAuth);

tutorRouter.get('/conversations', standardApiLimiter, listConversationsHandler);
tutorRouter.post(
  '/conversations',
  standardApiLimiter,
  validateRequest({ body: CreateConversationSchema }),
  createConversationHandler,
);
tutorRouter.get(
  '/conversations/:id/messages',
  standardApiLimiter,
  validateRequest({ params: ConversationParamsSchema }),
  listConversationMessagesHandler,
);
tutorRouter.post(
  '/conversations/:id/messages',
  aiComputeLimiter,
  validateRequest({
    params: ConversationParamsSchema,
    body: SendTutorMessageSchema,
  }),
  sendTutorMessageHandler,
);
