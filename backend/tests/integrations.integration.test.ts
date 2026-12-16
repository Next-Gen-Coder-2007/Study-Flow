import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { resetEnvCache } from '../src/config/env';
import { RefreshTokenModel } from '../src/modules/auth/refreshToken.model';
import { UserModel } from '../src/modules/auth/user.model';
import { CalendarEventModel } from '../src/modules/integrations/calendarEvent.model';
import { CalendarIntegrationModel } from '../src/modules/integrations/calendarIntegration.model';
import {
  GoogleAuthExpiredError,
  resetGoogleCalendarAdapter,
  setGoogleCalendarAdapter,
} from '../src/modules/integrations/googleCalendarClient';
import {
  DeviceTokenModel,
  NotificationLogModel,
} from '../src/modules/notifications/notificationLog.model';
import { NotificationPreferenceModel } from '../src/modules/notifications/notificationPreference.model';
import {
  dispatchOrScheduleNotification,
  resetPushSenderAdapter,
  runScheduledNotificationSweep,
  setPushSenderAdapter,
} from '../src/modules/notifications/notifications.service';
import { StudyBlockModel } from '../src/modules/planner/studyBlock.model';

describe('StudyFlow Phase 7 — Google Calendar & Smart Notifications', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4005';
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-minimum-32-characters-long';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-minimum-32-characters-long';
    process.env.TOKEN_ENCRYPTION_KEY = 'test-encryption-key-minimum-32-chars-!!';
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
    process.env.LOG_LEVEL = 'silent';

    resetEnvCache();
    await connectDatabase(process.env.MONGODB_URI);
    app = createApp();
  });

  beforeEach(async () => {
    resetGoogleCalendarAdapter();
    resetPushSenderAdapter();
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      CalendarIntegrationModel.deleteMany({}),
      CalendarEventModel.deleteMany({}),
      StudyBlockModel.deleteMany({}),
      NotificationPreferenceModel.deleteMany({}),
      NotificationLogModel.deleteMany({}),
      DeviceTokenModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  async function registerUser(email: string) {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Calendar Student',
      email,
      password: 'Password123',
      timezone: 'UTC',
    });
    return {
      token: res.body.data.tokens.accessToken as string,
      userId: res.body.data.user.id as string,
    };
  }

  it('connects Google Calendar with encrypted tokens, syncs events, protects personal events, and detects conflicts', async () => {
    const { token, userId } = await registerUser('cal1@example.com');

    setGoogleCalendarAdapter({
      exchangeAuthCode: async () => ({
        accessToken: 'raw-google-access-token',
        refreshToken: 'raw-google-refresh-token',
        expiresInSeconds: 3600,
        email: 'student@gmail.com',
      }),
      refreshAccessToken: async () => ({
        accessToken: 'refreshed-access',
        expiresInSeconds: 3600,
      }),
      listEvents: async () => ({
        events: [
          {
            id: 'g-ext-1',
            summary: 'Dentist Appointment',
            startTime: '2026-12-16T09:00:00.000Z',
            endTime: '2026-12-16T10:00:00.000Z',
          },
          {
            id: 'g-sf-1',
            summary: 'StudyFlow: Linear Algebra',
            startTime: '2026-12-16T14:00:00.000Z',
            endTime: '2026-12-16T15:00:00.000Z',
            extendedProperties: { private: { studyflowManaged: 'true' } },
          },
        ],
        nextSyncToken: 'sync-tok-2',
      }),
      createEvent: async () => ({ externalEventId: 'g-sf-created-99' }),
      updateEvent: async () => undefined,
      deleteEvent: async () => undefined,
    });

    const connectUrl = await request(app)
      .post('/api/v1/integrations/google-calendar/connect')
      .set('Authorization', `Bearer ${token}`);
    expect(connectUrl.status).toBe(200);
    expect(connectUrl.body.data.authorizationUrl).toContain('accounts.google.com');

    const cb = await request(app)
      .post('/api/v1/integrations/google-calendar/callback')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'oauth-code-123' });
    expect(cb.status).toBe(200);
    expect(cb.body.data.status).toBe('connected');

    // Verify tokens are encrypted in MongoDB (never plaintext)
    const rawDoc = await CalendarIntegrationModel.findOne({ userId }).select(
      '+accessTokenEncrypted +refreshTokenEncrypted',
    );
    expect(rawDoc?.accessTokenEncrypted).not.toBe('raw-google-access-token');
    expect(rawDoc?.refreshTokenEncrypted).not.toBe('raw-google-refresh-token');

    // Create a StudyBlock overlapping Dentist Appointment to verify conflict detection
    await StudyBlockModel.create({
      userId,
      date: '2026-12-16',
      title: 'Calculus Review',
      startTime: new Date('2026-12-16T09:30:00.000Z'),
      endTime: new Date('2026-12-16T10:30:00.000Z'),
      estimatedMinutes: 60,
      orderIndex: 0,
      status: 'scheduled',
      source: 'manual',
    });

    const syncRes = await request(app)
      .post('/api/v1/integrations/google-calendar/sync')
      .set('Authorization', `Bearer ${token}`);
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.syncedCount).toBe(2);
    expect(syncRes.body.data.conflictsCount).toBe(1);

    const eventsRes = await request(app)
      .get('/api/v1/integrations/google-calendar/events')
      .set('Authorization', `Bearer ${token}`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.data.events).toHaveLength(2);
    expect(eventsRes.body.data.conflicts).toHaveLength(1);

    const personalEvent = eventsRes.body.data.events.find(
      (e: { origin: string }) => e.origin === 'external_personal',
    );
    const sfEvent = eventsRes.body.data.events.find(
      (e: { origin: string }) => e.origin === 'studyflow_created',
    );

    // Modifying or deleting an external personal event MUST be forbidden (403)
    const patchPersonal = await request(app)
      .patch(`/api/v1/integrations/google-calendar/events/${personalEvent.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Overwritten' });
    expect(patchPersonal.status).toBe(403);

    const delPersonal = await request(app)
      .delete(`/api/v1/integrations/google-calendar/events/${personalEvent.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delPersonal.status).toBe(403);

    // StudyFlow-created events can be updated and deleted
    const patchSf = await request(app)
      .patch(`/api/v1/integrations/google-calendar/events/${sfEvent.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'StudyFlow: Linear Algebra Updated' });
    expect(patchSf.status).toBe(200);
  });

  it('transitions integration to needs_reauth when Google authorization expires', async () => {
    const { token } = await registerUser('cal2@example.com');

    setGoogleCalendarAdapter({
      exchangeAuthCode: async () => ({
        accessToken: 'acc',
        refreshToken: 'ref',
        expiresInSeconds: 3600,
        email: null,
      }),
      refreshAccessToken: async () => {
        throw new GoogleAuthExpiredError();
      },
      listEvents: async () => {
        throw new GoogleAuthExpiredError();
      },
      createEvent: async () => ({ externalEventId: 'x' }),
      updateEvent: async () => undefined,
      deleteEvent: async () => undefined,
    });

    await request(app)
      .post('/api/v1/integrations/google-calendar/callback')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'c1' });

    const syncFail = await request(app)
      .post('/api/v1/integrations/google-calendar/sync')
      .set('Authorization', `Bearer ${token}`);
    expect(syncFail.status).toBe(401);

    const statusRes = await request(app)
      .get('/api/v1/integrations/google-calendar/status')
      .set('Authorization', `Bearer ${token}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('needs_reauth');
  });

  it('respects quiet hours, preferences, push registration, server sweep, and read/unread state', async () => {
    const { token, userId } = await registerUser('notif@example.com');
    const pushSpy = vi.fn(async () => undefined);
    setPushSenderAdapter({ sendPush: pushSpy });

    // Register Expo push token
    const regPush = await request(app)
      .post('/api/v1/notifications/device-tokens')
      .set('Authorization', `Bearer ${token}`)
      .send({ expoPushToken: 'ExponentPushToken[abc123456789]', platform: 'ios' });
    expect(regPush.status).toBe(201);

    // Enable quiet hours 22:00 - 07:00
    await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({
        quietHoursEnabled: true,
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
      });

    // Dispatch at 23:00 UTC -> must be suppressed by quiet hours
    const quietNotif = await dispatchOrScheduleNotification({
      userId,
      type: 'study_reminder',
      title: 'Late Study',
      body: 'Time to study',
      idempotencyKey: 'n-quiet-1',
      now: new Date('2026-12-16T23:00:00.000Z'),
    });
    expect(quietNotif.status).toBe('suppressed_quiet_hours');
    expect(pushSpy).not.toHaveBeenCalled();

    // Schedule future reminder for 10:00 UTC and run server sweep
    await dispatchOrScheduleNotification({
      userId,
      type: 'deadline_reminder',
      title: 'Assignment Due Soon',
      body: 'Physics problem set due tomorrow',
      scheduledFor: new Date('2026-12-17T10:00:00.000Z'),
      idempotencyKey: 'n-sched-1',
      now: new Date('2026-12-17T08:00:00.000Z'),
    });

    const swept = await runScheduledNotificationSweep(
      new Date('2026-12-17T10:01:00.000Z'),
    );
    expect(swept).toBe(1);
    expect(pushSpy).toHaveBeenCalledTimes(1);

    // List notifications & mark read
    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.unreadCount).toBe(1);

    const sentItem = listRes.body.data.items.find(
      (i: { status: string }) => i.status === 'sent',
    );
    const readRes = await request(app)
      .patch(`/api/v1/notifications/${sentItem.id}/read`)
      .set('Authorization', `Bearer ${token}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.readAt).toBeTruthy();
  });
});
