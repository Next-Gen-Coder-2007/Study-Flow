import { Router } from 'express';
import {
  aiComputeLimiter,
  standardApiLimiter,
} from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  checkPracticeQuestionHandler,
  CheckQuestionSchema,
  generateQuizHandler,
  GenerateQuizSchema,
  getAttemptResultHandler,
  getQuizHandler,
  listQuizzesHandler,
  QuizParamsSchema,
  startAttemptHandler,
  SubmitAttemptSchema,
  submitAttemptHandler,
} from './quizzes.controller';

export const quizzesRouter = Router();

quizzesRouter.use(requireAuth);

quizzesRouter.get('/', standardApiLimiter, listQuizzesHandler);
quizzesRouter.post(
  '/generate',
  aiComputeLimiter,
  validateRequest({ body: GenerateQuizSchema }),
  generateQuizHandler,
);
quizzesRouter.get(
  '/:id',
  standardApiLimiter,
  validateRequest({ params: QuizParamsSchema }),
  getQuizHandler,
);
quizzesRouter.post(
  '/:id/attempts',
  standardApiLimiter,
  validateRequest({ params: QuizParamsSchema }),
  startAttemptHandler,
);
quizzesRouter.post(
  '/:id/check-question',
  aiComputeLimiter,
  validateRequest({ params: QuizParamsSchema, body: CheckQuestionSchema }),
  checkPracticeQuestionHandler,
);
quizzesRouter.post(
  '/attempts/:id/submit',
  aiComputeLimiter,
  validateRequest({ params: QuizParamsSchema, body: SubmitAttemptSchema }),
  submitAttemptHandler,
);
quizzesRouter.get(
  '/attempts/:id',
  standardApiLimiter,
  validateRequest({ params: QuizParamsSchema }),
  getAttemptResultHandler,
);
