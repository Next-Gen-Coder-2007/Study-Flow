import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  createSubjectHandler,
  deleteSubjectHandler,
  getSubjectHandler,
  listSubjectsHandler,
  updateSubjectHandler,
} from './subjects.controller';
import {
  CreateSubjectSchema,
  ListSubjectsQuerySchema,
  SubjectParamsSchema,
  UpdateSubjectSchema,
} from './subjects.schemas';

export const subjectsRouter = Router();

subjectsRouter.use(requireAuth, standardApiLimiter);

subjectsRouter.get(
  '/',
  validateRequest({ query: ListSubjectsQuerySchema }),
  listSubjectsHandler,
);
subjectsRouter.post(
  '/',
  validateRequest({ body: CreateSubjectSchema }),
  createSubjectHandler,
);
subjectsRouter.get(
  '/:id',
  validateRequest({ params: SubjectParamsSchema }),
  getSubjectHandler,
);
subjectsRouter.patch(
  '/:id',
  validateRequest({ params: SubjectParamsSchema, body: UpdateSubjectSchema }),
  updateSubjectHandler,
);
subjectsRouter.delete(
  '/:id',
  validateRequest({ params: SubjectParamsSchema }),
  deleteSubjectHandler,
);
