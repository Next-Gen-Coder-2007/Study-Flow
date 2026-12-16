import crypto from 'crypto';
import { loadEnv } from '../../config/env';
import {
  decryptSecret,
  encryptSecret,
} from '../../shared/crypto/tokenEncryption';
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  UnprocessableEntityError,
} from '../../shared/errors/AppError';
import { UserModel } from '../auth/user.model';
import { detectIntervalConflicts } from '../planner/plannerEngine';
import { StudyBlockModel } from '../planner/studyBlock.model';
import {
  CalendarEventModel,
  ICalendarEvent,
} from './calendarEvent.model';
import { CalendarIntegrationModel } from './calendarIntegration.model';
import {
  getGoogleCalendarAdapter,
  GoogleAuthExpiredError,
} from './googleCalendarClient';

export interface CalendarEventDTO {
  id: string;
  externalEventId: string;
  origin: 'external_personal' | 'studyflow_created';
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
  studyBlockId: string | null;
}

function toEventDTO(e: ICalendarEvent): CalendarEventDTO {
  return {
    id: e._id.toString(),
    externalEventId: e.externalEventId,
    origin: e.origin,
    title: e.title,
    description: e.description,
    startTime: e.startTime.toISOString(),
    endTime: e.endTime.toISOString(),
    isAllDay: e.isAllDay,
    studyBlockId: e.studyBlockId ? e.studyBlockId.toString() : null,
  };
}

export function buildGoogleConnectUrl(userId: string) {
  const env = loadEnv();
  if (!env.GOOGLE_CLIENT_ID) {
    throw new UnprocessableEntityError(
      'GOOGLE_CLIENT_ID is not configured on the server',
    );
  }
  const state = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(userId)
    .digest('hex')
    .slice(0, 24);
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID || 'studyflow-google-client',
    redirect_uri: env.GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.events',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return {
    authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    state,
  };
}

export async function handleGoogleCallback(userId: string, code: string) {
  const adapter = getGoogleCalendarAdapter();
  const tokens = await adapter.exchangeAuthCode(code);

  const integration = await CalendarIntegrationModel.findOneAndUpdate(
    { userId, provider: 'google' },
    {
      $set: {
        status: 'connected',
        externalEmail: tokens.email,
        accessTokenEncrypted: encryptSecret(tokens.accessToken),
        ...(tokens.refreshToken
          ? { refreshTokenEncrypted: encryptSecret(tokens.refreshToken) }
          : {}),
        tokenExpiresAt: new Date(Date.now() + tokens.expiresInSeconds * 1000),
        lastError: null,
      },
    },
    { upsert: true, new: true },
  );

  await UserModel.updateOne(
    { _id: userId },
    { $set: { googleCalendarConnected: true } },
  );

  return {
    status: integration.status,
    externalEmail: integration.externalEmail,
    lastSyncedAt: integration.lastSyncedAt
      ? integration.lastSyncedAt.toISOString()
      : null,
  };
}

export async function getCalendarStatus(userId: string) {
  const integration = await CalendarIntegrationModel.findOne({
    userId,
    provider: 'google',
  }).lean();

  if (!integration) {
    return {
      status: 'disconnected' as const,
      externalEmail: null,
      lastSyncedAt: null,
      lastError: null,
    };
  }

  return {
    status: integration.status,
    externalEmail: integration.externalEmail,
    lastSyncedAt: integration.lastSyncedAt
      ? integration.lastSyncedAt.toISOString()
      : null,
    lastError: integration.lastError,
  };
}

async function resolveValidAccessToken(userId: string): Promise<{
  accessToken: string;
  syncToken: string | null;
}> {
  const integration = await CalendarIntegrationModel.findOne({
    userId,
    provider: 'google',
  }).select('+accessTokenEncrypted +refreshTokenEncrypted +syncToken');

  if (!integration || integration.status === 'disconnected') {
    throw new UnprocessableEntityError('Google Calendar is not connected');
  }
  if (integration.status === 'needs_reauth') {
    throw new UnauthorizedError(
      'Google Calendar authorization expired. Please reconnect.',
    );
  }

  const adapter = getGoogleCalendarAdapter();
  const isExpired =
    !integration.tokenExpiresAt ||
    integration.tokenExpiresAt.getTime() <= Date.now() + 60_000;

  if (!isExpired && integration.accessTokenEncrypted) {
    return {
      accessToken: decryptSecret(integration.accessTokenEncrypted),
      syncToken: integration.syncToken,
    };
  }

  if (!integration.refreshTokenEncrypted) {
    integration.status = 'needs_reauth';
    integration.lastError = 'Missing refresh token';
    await integration.save();
    throw new UnauthorizedError('Google Calendar authorization expired.');
  }

  try {
    const refreshed = await adapter.refreshAccessToken(
      decryptSecret(integration.refreshTokenEncrypted),
    );
    integration.accessTokenEncrypted = encryptSecret(refreshed.accessToken);
    integration.tokenExpiresAt = new Date(
      Date.now() + refreshed.expiresInSeconds * 1000,
    );
    await integration.save();
    return {
      accessToken: refreshed.accessToken,
      syncToken: integration.syncToken,
    };
  } catch (err) {
    if (err instanceof GoogleAuthExpiredError) {
      integration.status = 'needs_reauth';
      integration.lastError = err.message;
      await integration.save();
      throw new UnauthorizedError(err.message);
    }
    throw err;
  }
}

export async function syncGoogleCalendar(userId: string) {
  const { accessToken, syncToken } = await resolveValidAccessToken(userId);
  const adapter = getGoogleCalendarAdapter();

  try {
    const { events, nextSyncToken } = await adapter.listEvents(
      accessToken,
      syncToken,
    );

    for (const raw of events) {
      const isStudyFlow =
        raw.extendedProperties?.private?.studyflowManaged === 'true';
      await CalendarEventModel.findOneAndUpdate(
        { userId, externalEventId: raw.id },
        {
          $set: {
            origin: isStudyFlow ? 'studyflow_created' : 'external_personal',
            title: raw.summary,
            description: raw.description ?? '',
            startTime: new Date(raw.startTime),
            endTime: new Date(raw.endTime),
            isAllDay: Boolean(raw.isAllDay),
            ...(raw.extendedProperties?.private?.studyBlockId
              ? { studyBlockId: raw.extendedProperties.private.studyBlockId }
              : {}),
          },
        },
        { upsert: true, new: true },
      );
    }

    const now = new Date();
    await CalendarIntegrationModel.updateOne(
      { userId, provider: 'google' },
      {
        $set: {
          lastSyncedAt: now,
          lastError: null,
          ...(nextSyncToken ? { syncToken: nextSyncToken } : {}),
        },
      },
    );

    const conflicts = await detectCalendarConflicts(userId);
    return {
      syncedCount: events.length,
      lastSyncedAt: now.toISOString(),
      conflictsCount: conflicts.length,
    };
  } catch (err) {
    if (err instanceof GoogleAuthExpiredError) {
      await CalendarIntegrationModel.updateOne(
        { userId, provider: 'google' },
        { $set: { status: 'needs_reauth', lastError: err.message } },
      );
      throw new UnauthorizedError(err.message);
    }
    throw err;
  }
}

export async function listCalendarEvents(userId: string) {
  const events = await CalendarEventModel.find({ userId })
    .sort({ startTime: 1 })
    .limit(100);
  const conflicts = await detectCalendarConflicts(userId);
  return {
    events: events.map(toEventDTO),
    conflicts,
  };
}

export async function createStudyFlowCalendarEvent(
  userId: string,
  input: {
    title: string;
    description: string;
    startTime: string;
    endTime: string;
    studyBlockId?: string | null;
  },
): Promise<CalendarEventDTO> {
  if (new Date(input.endTime) <= new Date(input.startTime)) {
    throw new UnprocessableEntityError('endTime must be after startTime');
  }

  if (input.studyBlockId) {
    const ownedBlock = await StudyBlockModel.exists({
      _id: input.studyBlockId,
      userId,
    });
    if (!ownedBlock) {
      throw new NotFoundError('Referenced study block not found');
    }
  }

  const { accessToken } = await resolveValidAccessToken(userId);
  const adapter = getGoogleCalendarAdapter();
  const { externalEventId } = await adapter.createEvent(accessToken, input);

  const created = await CalendarEventModel.create({
    userId,
    externalEventId,
    origin: 'studyflow_created',
    title: input.title,
    description: input.description,
    startTime: new Date(input.startTime),
    endTime: new Date(input.endTime),
    studyBlockId: input.studyBlockId ?? null,
  });

  return toEventDTO(created);
}

export async function updateStudyFlowCalendarEvent(
  userId: string,
  id: string,
  input: {
    title?: string;
    description?: string;
    startTime?: string;
    endTime?: string;
  },
): Promise<CalendarEventDTO> {
  const event = await CalendarEventModel.findOne({ _id: id, userId });
  if (!event) throw new NotFoundError('Calendar event not found');

  if (event.origin === 'external_personal') {
    throw new ForbiddenError(
      'External personal calendar events cannot be modified without explicit authorization',
    );
  }

  const nextStart = input.startTime
    ? new Date(input.startTime)
    : event.startTime;
  const nextEnd = input.endTime ? new Date(input.endTime) : event.endTime;
  if (nextEnd <= nextStart) {
    throw new UnprocessableEntityError('endTime must be after startTime');
  }

  const { accessToken } = await resolveValidAccessToken(userId);
  await getGoogleCalendarAdapter().updateEvent(
    accessToken,
    event.externalEventId,
    input,
  );

  if (input.title !== undefined) event.title = input.title;
  if (input.description !== undefined) event.description = input.description;
  event.startTime = nextStart;
  event.endTime = nextEnd;
  await event.save();

  return toEventDTO(event);
}

export async function deleteStudyFlowCalendarEvent(
  userId: string,
  id: string,
): Promise<void> {
  const event = await CalendarEventModel.findOne({ _id: id, userId });
  if (!event) throw new NotFoundError('Calendar event not found');

  if (event.origin === 'external_personal') {
    throw new ForbiddenError(
      'External personal calendar events cannot be deleted without explicit authorization',
    );
  }

  const { accessToken } = await resolveValidAccessToken(userId);
  await getGoogleCalendarAdapter().deleteEvent(
    accessToken,
    event.externalEventId,
  );
  await CalendarEventModel.deleteOne({ _id: event._id, userId });
}

export async function disconnectGoogleCalendar(userId: string): Promise<void> {
  await CalendarIntegrationModel.updateOne(
    { userId, provider: 'google' },
    {
      $set: {
        status: 'disconnected',
        accessTokenEncrypted: null,
        refreshTokenEncrypted: null,
        syncToken: null,
        tokenExpiresAt: null,
        lastError: null,
      },
    },
  );
  await UserModel.updateOne(
    { _id: userId },
    { $set: { googleCalendarConnected: false } },
  );
}

export async function detectCalendarConflicts(userId: string) {
  const [blocks, externalEvents] = await Promise.all([
    StudyBlockModel.find({ userId, status: 'scheduled' }).lean(),
    CalendarEventModel.find({
      userId,
      origin: 'external_personal',
    }).lean(),
  ]);

  const intervals = [
    ...blocks.map((b) => ({
      id: `block:${b._id.toString()}`,
      title: `Study: ${b.title}`,
      startTime: b.startTime,
      endTime: b.endTime,
    })),
    ...externalEvents.map((e) => ({
      id: `ext:${e._id.toString()}`,
      title: `Personal: ${e.title}`,
      startTime: e.startTime,
      endTime: e.endTime,
    })),
  ];

  // Report only conflicts between a StudyBlock and an external personal event
  return detectIntervalConflicts(intervals).filter(
    (c) =>
      (c.blockAId.startsWith('block:') && c.blockBId.startsWith('ext:')) ||
      (c.blockAId.startsWith('ext:') && c.blockBId.startsWith('block:')),
  );
}

/**
 * Best-effort automatic sync of an AcademicTask to Google Calendar when connected.
 */
export async function syncTaskToGoogleCalendar(
  userId: string,
  task: {
    id: string;
    title: string;
    description: string;
    estimatedDurationMinutes: number;
    dueDate: string | null;
    scheduledDate: string | null;
    status: string;
  },
): Promise<void> {
  try {
    const integration = await CalendarIntegrationModel.findOne({
      userId,
      provider: 'google',
      status: 'connected',
    }).lean();
    if (!integration) return;

    const anchorIso = task.scheduledDate ?? task.dueDate;
    if (!anchorIso) return;

    const durationMs = Math.max(15, task.estimatedDurationMinutes) * 60_000;
    const startDate = task.scheduledDate
      ? new Date(task.scheduledDate)
      : new Date(new Date(anchorIso).getTime() - durationMs);
    const endDate = new Date(startDate.getTime() + durationMs);
    const marker = `[task:${task.id}]`;

    const existing = await CalendarEventModel.findOne({
      userId,
      origin: 'studyflow_created',
      description: { $regex: `\\[task:${task.id}\\]` },
    });

    const titlePrefix = task.status === 'completed' ? '✅ ' : '📚 ';
    const payload = {
      title: `${titlePrefix}${task.title}`.slice(0, 240),
      description: `${task.description ? `${task.description}\n\n` : ''}${marker}`,
      startTime: startDate.toISOString(),
      endTime: endDate.toISOString(),
    };

    if (existing) {
      await updateStudyFlowCalendarEvent(userId, existing._id.toString(), payload);
    } else {
      await createStudyFlowCalendarEvent(userId, payload);
    }
  } catch {
    // Best-effort sync: never fail task CRUD if Google Calendar is temporarily unreachable
  }
}

export async function removeTaskFromGoogleCalendar(
  userId: string,
  taskId: string,
): Promise<void> {
  try {
    const existing = await CalendarEventModel.findOne({
      userId,
      origin: 'studyflow_created',
      description: { $regex: `\\[task:${taskId}\\]` },
    });
    if (existing) {
      await deleteStudyFlowCalendarEvent(userId, existing._id.toString());
    }
  } catch {
    // Best-effort removal
  }
}

export async function syncStudyBlockToGoogleCalendar(
  userId: string,
  block: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    status: string;
  },
): Promise<void> {
  try {
    const integration = await CalendarIntegrationModel.findOne({
      userId,
      provider: 'google',
      status: 'connected',
    }).lean();
    if (!integration) return;

    const existing = await CalendarEventModel.findOne({
      userId,
      origin: 'studyflow_created',
      studyBlockId: block.id,
    });
    const titlePrefix = block.status === 'completed' ? '✅ ' : '⏱️ ';
    const payload = {
      title: `${titlePrefix}${block.title}`.slice(0, 240),
      description: `StudyFlow study block [block:${block.id}]`,
      startTime: block.startTime,
      endTime: block.endTime,
      studyBlockId: block.id,
    };

    if (existing) {
      await updateStudyFlowCalendarEvent(userId, existing._id.toString(), payload);
    } else {
      await createStudyFlowCalendarEvent(userId, payload);
    }
  } catch {
    // Best-effort sync
  }
}

export async function removeStudyBlockFromGoogleCalendar(
  userId: string,
  blockId: string,
): Promise<void> {
  try {
    const existing = await CalendarEventModel.findOne({
      userId,
      origin: 'studyflow_created',
      studyBlockId: blockId,
    });
    if (existing) {
      await deleteStudyFlowCalendarEvent(userId, existing._id.toString());
    }
  } catch {
    // Best-effort removal
  }
}
