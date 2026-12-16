import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  deleteMeHandler,
  getMeHandler,
  updateMeHandler,
} from './users.controller';
import { DeleteMeSchema, UpdateMeSchema } from './users.schemas';

export const usersRouter = Router();

usersRouter.use(requireAuth, standardApiLimiter);

usersRouter.get('/me', getMeHandler);
usersRouter.patch('/me', validateRequest({ body: UpdateMeSchema }), updateMeHandler);
usersRouter.delete('/me', validateRequest({ body: DeleteMeSchema }), deleteMeHandler);
