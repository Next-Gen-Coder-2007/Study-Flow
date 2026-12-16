import { NotFoundError } from '../../shared/errors/AppError';
import { UserModel } from '../auth/user.model';
import {
  DeviceTokenModel,
  INotificationLog,
  NotificationLogModel,
  NotificationStatus,
} from './notificationLog.model';
import {
  INotificationPreference,
  NotificationPreferenceModel,
  NotificationType,
} from './notificationPreference.model';

export interface PushSenderAdapter {
  sendPush(messages: Array<{ to: string; title: string; body: string; data?: Record<string, string> }>): Promise<void>;
}

const defaultPushAdapter: PushSenderAdapter = {
  async sendPush(messages) {
    if (messages.length === 0) return;
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  },
};

let activePushAdapter: PushSenderAdapter = defaultPushAdapter;

export function setPushSenderAdapter(adapter: PushSenderAdapter): void {
  activePushAdapter = adapter;
}

export function resetPushSenderAdapter(): void {
  activePushAdapter = defaultPushAdapter;
}

function parseMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number.parseInt(hStr ?? '0', 10) * 60 + Number.parseInt(mStr ?? '0', 10);
}

export function isWithinQuietHours(
  now: Date,
  startHHmm: string,
  endHHmm: string,
  timezone: string,
): boolean {
  let localHour = now.getUTCHours();
  let localMinute = now.getUTCMinutes();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const h = parts.find((p) => p.type === 'hour')?.value;
    const m = parts.find((p) => p.type === 'minute')?.value;
    if (h && m) {
      localHour = Number.parseInt(h, 10) % 24;
      localMinute = Number.parseInt(m, 10);
    }
  } catch {
    // Fallback to UTC if timezone invalid
  }

  const currentMins = localHour * 60 + localMinute;
  const startMins = parseMinutes(startHHmm);
  const endMins = parseMinutes(endHHmm);

  if (startMins <= endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  // Wraps across midnight (e.g., 22:00 -> 07:00)
  return currentMins >= startMins || currentMins < endMins;
}

export async function getOrCreatePreferences(
  userId: string,
): Promise<INotificationPreference> {
  let prefs = await NotificationPreferenceModel.findOne({ userId });
  if (!prefs) {
    prefs = await NotificationPreferenceModel.create({ userId });
  }
  return prefs;
}

export async function updatePreferences(
  userId: string,
  patch: {
    pushEnabled?: boolean;
    emailEnabled?: boolean;
    quietHoursEnabled?: boolean;
    quietHoursStart?: string;
    quietHoursEnd?: string;
    enabledTypes?: Partial<Record<NotificationType, boolean>>;
  },
) {
  const prefs = await getOrCreatePreferences(userId);
  if (patch.pushEnabled !== undefined) prefs.pushEnabled = patch.pushEnabled;
  if (patch.emailEnabled !== undefined) prefs.emailEnabled = patch.emailEnabled;
  if (patch.quietHoursEnabled !== undefined) {
    prefs.quietHoursEnabled = patch.quietHoursEnabled;
  }
  if (patch.quietHoursStart !== undefined) {
    prefs.quietHoursStart = patch.quietHoursStart;
  }
  if (patch.quietHoursEnd !== undefined) {
    prefs.quietHoursEnd = patch.quietHoursEnd;
  }
  if (patch.enabledTypes) {
    prefs.enabledTypes = {
      ...prefs.enabledTypes,
      ...patch.enabledTypes,
    };
  }
  await prefs.save();
  return {
    pushEnabled: prefs.pushEnabled,
    emailEnabled: prefs.emailEnabled,
    quietHoursEnabled: prefs.quietHoursEnabled,
    quietHoursStart: prefs.quietHoursStart,
    quietHoursEnd: prefs.quietHoursEnd,
    enabledTypes: prefs.enabledTypes,
  };
}

export async function registerDeviceToken(
  userId: string,
  expoPushToken: string,
  platform: 'ios' | 'android' | 'web',
) {
  await DeviceTokenModel.findOneAndUpdate(
    { userId, expoPushToken },
    { $set: { platform } },
    { upsert: true, new: true },
  );
  return { registered: true };
}

export async function unregisterDeviceToken(
  userId: string,
  expoPushToken: string,
): Promise<void> {
  await DeviceTokenModel.deleteOne({ userId, expoPushToken });
}

function toNotificationDTO(n: INotificationLog) {
  return {
    id: n._id.toString(),
    type: n.type,
    title: n.title,
    body: n.body,
    dataRoute: n.dataRoute,
    status: n.status,
    scheduledFor: n.scheduledFor.toISOString(),
    deliveredAt: n.deliveredAt ? n.deliveredAt.toISOString() : null,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  };
}

export async function listNotifications(
  userId: string,
  page = 1,
  limit = 20,
) {
  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    NotificationLogModel.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    NotificationLogModel.countDocuments({ userId }),
    NotificationLogModel.countDocuments({
      userId,
      readAt: null,
      status: { $in: ['sent', 'scheduled'] },
    }),
  ]);

  return {
    items: items.map(toNotificationDTO),
    unreadCount,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: skip + items.length < total,
    },
  };
}

export async function markNotificationRead(userId: string, id: string) {
  const updated = await NotificationLogModel.findOneAndUpdate(
    { _id: id, userId },
    { $set: { readAt: new Date() } },
    { new: true },
  );
  if (!updated) throw new NotFoundError('Notification not found');
  return toNotificationDTO(updated);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await NotificationLogModel.updateMany(
    { userId, readAt: null },
    { $set: { readAt: new Date() } },
  );
}

export async function dispatchOrScheduleNotification(input: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  dataRoute?: string | null;
  scheduledFor?: Date;
  idempotencyKey: string;
  now?: Date;
}) {
  const existing = await NotificationLogModel.findOne({
    userId: input.userId,
    idempotencyKey: input.idempotencyKey,
  });
  if (existing) return toNotificationDTO(existing);

  const now = input.now ?? new Date();
  const scheduledFor = input.scheduledFor ?? now;

  if (scheduledFor.getTime() > now.getTime()) {
    const created = await NotificationLogModel.create({
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      dataRoute: input.dataRoute ?? null,
      status: 'scheduled',
      scheduledFor,
      idempotencyKey: input.idempotencyKey,
    });
    return toNotificationDTO(created);
  }

  return deliverNotificationNow({
    ...input,
    scheduledFor,
    now,
  });
}

async function deliverNotificationNow(input: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  dataRoute?: string | null;
  scheduledFor: Date;
  idempotencyKey: string;
  now: Date;
}) {
  const [user, prefs, tokens] = await Promise.all([
    UserModel.findOne({ _id: input.userId, deletedAt: null }).lean(),
    getOrCreatePreferences(input.userId),
    DeviceTokenModel.find({ userId: input.userId }).lean(),
  ]);

  let status: NotificationStatus = 'sent';
  let deliveredAt: Date | null = input.now;

  if (!prefs.enabledTypes[input.type]) {
    status = 'suppressed_preference';
    deliveredAt = null;
  } else if (
    prefs.quietHoursEnabled &&
    isWithinQuietHours(
      input.now,
      prefs.quietHoursStart,
      prefs.quietHoursEnd,
      user?.timezone ?? 'UTC',
    )
  ) {
    status = 'suppressed_quiet_hours';
    deliveredAt = null;
  } else if (prefs.pushEnabled && tokens.length > 0) {
    try {
      await activePushAdapter.sendPush(
        tokens.map((t) => ({
          to: t.expoPushToken,
          title: input.title,
          body: input.body,
          ...(input.dataRoute ? { data: { route: input.dataRoute } } : {}),
        })),
      );
    } catch {
      status = 'failed';
      deliveredAt = null;
    }
  }

  const log = await NotificationLogModel.create({
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    dataRoute: input.dataRoute ?? null,
    status,
    scheduledFor: input.scheduledFor,
    deliveredAt,
    idempotencyKey: input.idempotencyKey,
  });

  return toNotificationDTO(log);
}

/**
 * Server-side scheduler sweep: delivers due scheduled notifications even when
 * the mobile app is closed, respecting preferences and quiet hours.
 */
export async function runScheduledNotificationSweep(now = new Date()): Promise<number> {
  const due = await NotificationLogModel.find({
    status: 'scheduled',
    scheduledFor: { $lte: now },
  }).limit(100);

  let processed = 0;
  for (const item of due) {
    const [user, prefs, tokens] = await Promise.all([
      UserModel.findOne({ _id: item.userId, deletedAt: null }).lean(),
      getOrCreatePreferences(item.userId.toString()),
      DeviceTokenModel.find({ userId: item.userId }).lean(),
    ]);

    if (!prefs.enabledTypes[item.type]) {
      item.status = 'suppressed_preference';
    } else if (
      prefs.quietHoursEnabled &&
      isWithinQuietHours(
        now,
        prefs.quietHoursStart,
        prefs.quietHoursEnd,
        user?.timezone ?? 'UTC',
      )
    ) {
      item.status = 'suppressed_quiet_hours';
    } else {
      if (prefs.pushEnabled && tokens.length > 0) {
        try {
          await activePushAdapter.sendPush(
            tokens.map((t) => ({
              to: t.expoPushToken,
              title: item.title,
              body: item.body,
              ...(item.dataRoute ? { data: { route: item.dataRoute } } : {}),
            })),
          );
          item.status = 'sent';
          item.deliveredAt = now;
        } catch {
          item.status = 'failed';
        }
      } else {
        item.status = 'sent';
        item.deliveredAt = now;
      }
    }

    await item.save();
    processed += 1;
  }

  return processed;
}
