import { Router } from 'express';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  CalendarEventParamsSchema,
  callbackGoogleCalendarHandler,
  connectGoogleCalendarHandler,
  createCalendarEventHandler,
  CreateCalendarEventSchema,
  deleteCalendarEventHandler,
  disconnectGoogleCalendarHandler,
  getCalendarStatusHandler,
  GoogleCallbackSchema,
  listCalendarEventsHandler,
  oauthBrowserRedirectHandler,
  syncGoogleCalendarHandler,
  updateCalendarEventHandler,
  UpdateCalendarEventSchema,
} from './calendar.controller';

export const calendarRouter = Router();

// Public browser OAuth redirect bridge (for Google Web OAuth redirect URIs)
calendarRouter.get('/oauth-redirect', oauthBrowserRedirectHandler);

calendarRouter.use(requireAuth, standardApiLimiter);

calendarRouter.post('/connect', connectGoogleCalendarHandler);
calendarRouter.post(
  '/callback',
  validateRequest({ body: GoogleCallbackSchema }),
  callbackGoogleCalendarHandler,
);
calendarRouter.get('/status', getCalendarStatusHandler);
calendarRouter.post('/sync', syncGoogleCalendarHandler);
calendarRouter.delete('/disconnect', disconnectGoogleCalendarHandler);
calendarRouter.get('/events', listCalendarEventsHandler);
calendarRouter.post(
  '/events',
  validateRequest({ body: CreateCalendarEventSchema }),
  createCalendarEventHandler,
);
calendarRouter.patch(
  '/events/:id',
  validateRequest({
    params: CalendarEventParamsSchema,
    body: UpdateCalendarEventSchema,
  }),
  updateCalendarEventHandler,
);
calendarRouter.delete(
  '/events/:id',
  validateRequest({ params: CalendarEventParamsSchema }),
  deleteCalendarEventHandler,
);
