import { Router } from 'express';
import { z } from 'zod';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { PaginationQuerySchema } from '../../shared/validation/common';
import { requireAuth } from '../auth/auth.middleware';
import {
  getPreferencesHandler,
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
  NotificationParamsSchema,
  registerDeviceTokenHandler,
  RegisterDeviceTokenSchema,
  unregisterDeviceTokenHandler,
  updatePreferencesHandler,
  UpdatePreferencesSchema,
} from './notifications.controller';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth, standardApiLimiter);

notificationsRouter.get(
  '/',
  validateRequest({ query: PaginationQuerySchema }),
  listNotificationsHandler,
);
notificationsRouter.post('/read-all', markAllNotificationsReadHandler);
notificationsRouter.patch(
  '/:id/read',
  validateRequest({ params: NotificationParamsSchema }),
  markNotificationReadHandler,
);
notificationsRouter.get('/preferences', getPreferencesHandler);
notificationsRouter.patch(
  '/preferences',
  validateRequest({ body: UpdatePreferencesSchema }),
  updatePreferencesHandler,
);
notificationsRouter.post(
  '/device-tokens',
  validateRequest({ body: RegisterDeviceTokenSchema }),
  registerDeviceTokenHandler,
);
notificationsRouter.delete(
  '/device-tokens',
  validateRequest({
    body: z.object({ expoPushToken: z.string().min(10).max(256) }).strict(),
  }),
  unregisterDeviceTokenHandler,
);
