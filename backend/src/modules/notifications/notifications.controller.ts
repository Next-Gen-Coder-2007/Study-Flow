import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import {
  ObjectIdSchema,
  PaginationQuerySchema,
} from '../../shared/validation/common';
import {
  getOrCreatePreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerDeviceToken,
  unregisterDeviceToken,
  updatePreferences,
} from './notifications.service';

export const NotificationParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const UpdatePreferencesSchema = z
  .object({
    pushEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    quietHoursEnabled: z.boolean().optional(),
    quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    enabledTypes: z
      .object({
        study_reminder: z.boolean().optional(),
        deadline_reminder: z.boolean().optional(),
        missed_session: z.boolean().optional(),
        daily_goal_reminder: z.boolean().optional(),
        revision_reminder: z.boolean().optional(),
        weekly_review: z.boolean().optional(),
        timer_completion: z.boolean().optional(),
        calendar_conflict: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const RegisterDeviceTokenSchema = z
  .object({
    expoPushToken: z.string().trim().min(10).max(256),
    platform: z.enum(['ios', 'android', 'web']).default('android'),
  })
  .strict();

export async function getPreferencesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const prefs = await getOrCreatePreferences(req.user.id);
    sendSuccess(
      res,
      {
        pushEnabled: prefs.pushEnabled,
        emailEnabled: prefs.emailEnabled,
        quietHoursEnabled: prefs.quietHoursEnabled,
        quietHoursStart: prefs.quietHoursStart,
        quietHoursEnd: prefs.quietHoursEnd,
        enabledTypes: prefs.enabledTypes,
      },
      200,
    );
  } catch (err) {
    next(err);
  }
}

export async function updatePreferencesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const updated = await updatePreferences(
      req.user.id,
      req.body as z.infer<typeof UpdatePreferencesSchema>,
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
}

export async function registerDeviceTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { expoPushToken, platform } = req.body as z.infer<
      typeof RegisterDeviceTokenSchema
    >;
    const result = await registerDeviceToken(req.user.id, expoPushToken, platform);
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function unregisterDeviceTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { expoPushToken } = req.body as { expoPushToken: string };
    await unregisterDeviceToken(req.user.id, expoPushToken);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function listNotificationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { page, limit } = PaginationQuerySchema.parse(req.query);
    const result = await listNotifications(req.user.id, page, limit);
    sendSuccess(
      res,
      { items: result.items, unreadCount: result.unreadCount },
      200,
      result.meta,
    );
  } catch (err) {
    next(err);
  }
}

export async function markNotificationReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const updated = await markNotificationRead(
      req.user.id,
      String(req.params.id),
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await markAllNotificationsRead(req.user.id);
    sendSuccess(res, { markedAllRead: true }, 200);
  } catch (err) {
    next(err);
  }
}
