import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  createTaskHandler,
  deleteTaskHandler,
  getTaskHandler,
  listTasksHandler,
  updateTaskHandler,
} from './tasks.controller';
import {
  CreateTaskSchema,
  ListTasksQuerySchema,
  TaskParamsSchema,
  UpdateTaskSchema,
} from './tasks.schemas';

export const tasksRouter = Router();

tasksRouter.use(requireAuth, standardApiLimiter);

tasksRouter.get(
  '/',
  validateRequest({ query: ListTasksQuerySchema }),
  listTasksHandler,
);
tasksRouter.post(
  '/',
  validateRequest({ body: CreateTaskSchema }),
  createTaskHandler,
);
tasksRouter.get(
  '/:id',
  validateRequest({ params: TaskParamsSchema }),
  getTaskHandler,
);
tasksRouter.patch(
  '/:id',
  validateRequest({ params: TaskParamsSchema, body: UpdateTaskSchema }),
  updateTaskHandler,
);
tasksRouter.delete(
  '/:id',
  validateRequest({ params: TaskParamsSchema }),
  deleteTaskHandler,
);
