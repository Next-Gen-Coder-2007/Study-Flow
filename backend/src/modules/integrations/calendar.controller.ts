import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { ObjectIdSchema } from '../../shared/validation/common';
import {
  buildGoogleConnectUrl,
  createStudyFlowCalendarEvent,
  deleteStudyFlowCalendarEvent,
  disconnectGoogleCalendar,
  getCalendarStatus,
  handleGoogleCallback,
  listCalendarEvents,
  syncGoogleCalendar,
  updateStudyFlowCalendarEvent,
} from './calendar.service';

export const CalendarEventParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const GoogleCallbackSchema = z
  .object({
    code: z.string().min(1).max(1024),
  })
  .strict();

export const CreateCalendarEventSchema = z
  .object({
    title: z.string().trim().min(1).max(250),
    description: z.string().max(2000).default(''),
    startTime: z.string().datetime({ offset: true }),
    endTime: z.string().datetime({ offset: true }),
    studyBlockId: ObjectIdSchema.nullable().optional(),
  })
  .strict();

export const UpdateCalendarEventSchema = z
  .object({
    title: z.string().trim().min(1).max(250).optional(),
    description: z.string().max(2000).optional(),
    startTime: z.string().datetime({ offset: true }).optional(),
    endTime: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field required',
  });

export async function oauthBrowserRedirectHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const error = typeof req.query.error === 'string' ? req.query.error : '';

  const deepLink = error
    ? `studyflow://oauth/google-calendar/callback?error=${encodeURIComponent(error)}`
    : `studyflow://oauth/google-calendar/callback?code=${encodeURIComponent(code)}`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`<!doctype html>
<html>
  <head><meta name="viewport" content="width=device-width,initial-scale=1"><title>StudyFlow OAuth</title></head>
  <body style="font-family:sans-serif;padding:24px;max-width:520px;margin:auto;">
    <h2>StudyFlow Google Calendar</h2>
    ${error ? `<p style="color:#dc2626">OAuth Error: ${error.replace(/[<>&]/g, '')}</p>` : `
    <p><a href="${deepLink}" style="display:inline-block;padding:12px 18px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;">Return to StudyFlow App</a></p>
    <p>If you are using Expo Go and the button does not reopen the app, copy this authorization code and paste it in StudyFlow:</p>
    <pre style="padding:12px;background:#f1f5f9;border-radius:8px;overflow-x:auto;user-select:all;">${code.replace(/[<>&]/g, '')}</pre>
    <script>window.location.href = ${JSON.stringify(deepLink)};</script>
    `}
  </body>
</html>`);
}

export async function connectGoogleCalendarHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    sendSuccess(res, buildGoogleConnectUrl(req.user.id), 200);
  } catch (err) {
    next(err);
  }
}

export async function callbackGoogleCalendarHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { code } = req.body as { code: string };
    const status = await handleGoogleCallback(req.user.id, code);
    sendSuccess(res, status, 200);
  } catch (err) {
    next(err);
  }
}

export async function getCalendarStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    sendSuccess(res, await getCalendarStatus(req.user.id), 200);
  } catch (err) {
    next(err);
  }
}

export async function syncGoogleCalendarHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    sendSuccess(res, await syncGoogleCalendar(req.user.id), 200);
  } catch (err) {
    next(err);
  }
}

export async function listCalendarEventsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    sendSuccess(res, await listCalendarEvents(req.user.id), 200);
  } catch (err) {
    next(err);
  }
}

export async function createCalendarEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const created = await createStudyFlowCalendarEvent(
      req.user.id,
      req.body as z.infer<typeof CreateCalendarEventSchema>,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateCalendarEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const updated = await updateStudyFlowCalendarEvent(
      req.user.id,
      String(req.params.id),
      req.body as z.infer<typeof UpdateCalendarEventSchema>,
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
}

export async function deleteCalendarEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await deleteStudyFlowCalendarEvent(req.user.id, String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function disconnectGoogleCalendarHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await disconnectGoogleCalendar(req.user.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
