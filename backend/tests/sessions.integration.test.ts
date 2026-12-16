import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { resetEnvCache } from '../src/config/env';
import { RefreshTokenModel } from '../src/modules/auth/refreshToken.model';
import { UserModel } from '../src/modules/auth/user.model';
import { StudySessionModel } from '../src/modules/sessions/studySession.model';
import { SubjectModel } from '../src/modules/subjects/subject.model';

describe('StudyFlow Phase 6 — Focus Room & Persistent Study Timer', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4004';
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-minimum-32-characters-long';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-minimum-32-characters-long';
    process.env.LOG_LEVEL = 'silent';

    resetEnvCache();
    await connectDatabase(process.env.MONGODB_URI);
    app = createApp();
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      SubjectModel.deleteMany({}),
      StudySessionModel.deleteMany({}),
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
      name: 'Focus Student',
      email,
      password: 'Password123',
      timezone: 'UTC',
    });
    return res.body.data.tokens.accessToken as string;
  }

  it('prevents duplicate active sessions and supports idempotent start', async () => {
    const token = await registerUser('timer1@example.com');

    const start1 = await request(app)
      .post('/api/v1/study-sessions/start')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'pomodoro',
        targetFocusMinutes: 25,
        targetBreakMinutes: 5,
        idempotencyKey: 'idem-start-001',
      });
    expect(start1.status).toBe(201);
    expect(start1.body.data.status).toBe('active');

    // Idempotent retry with same key returns existing session
    const replay = await request(app)
      .post('/api/v1/study-sessions/start')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'pomodoro',
        idempotencyKey: 'idem-start-001',
      });
    expect(replay.status).toBe(201);
    expect(replay.body.data.id).toBe(start1.body.data.id);

    // Different idempotencyKey while active must fail with 409 Conflict
    const duplicate = await request(app)
      .post('/api/v1/study-sessions/start')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'stopwatch',
        idempotencyKey: 'idem-start-002',
      });
    expect(duplicate.status).toBe(409);
  });

  it('tracks focus and break time separately across pause, resume, phase switch, and finish', async () => {
    const token = await registerUser('timer2@example.com');

    const start = await request(app)
      .post('/api/v1/study-sessions/start')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'pomodoro',
        targetFocusMinutes: 25,
        targetBreakMinutes: 5,
        idempotencyKey: 'idem-pomodoro-1',
      });
    const sessionId = start.body.data.id as string;

    // Simulate 10 minutes elapsed in focus phase by adjusting phaseStartedAt
    await StudySessionModel.updateOne(
      { _id: sessionId },
      { $set: { phaseStartedAt: new Date(Date.now() - 10 * 60000) } },
    );

    const paused = await request(app)
      .post(`/api/v1/study-sessions/${sessionId}/pause`)
      .set('Authorization', `Bearer ${token}`);
    expect(paused.status).toBe(200);
    expect(paused.body.data.status).toBe('paused');
    expect(paused.body.data.accumulatedFocusMs).toBeGreaterThanOrEqual(9.9 * 60000);

    const resumed = await request(app)
      .post(`/api/v1/study-sessions/${sessionId}/resume`)
      .set('Authorization', `Bearer ${token}`);
    expect(resumed.status).toBe(200);
    expect(resumed.body.data.status).toBe('active');

    // Switch to break phase and simulate 5m break
    const brk = await request(app)
      .post(`/api/v1/study-sessions/${sessionId}/switch-phase`)
      .set('Authorization', `Bearer ${token}`)
      .send({ phase: 'break' });
    expect(brk.status).toBe(200);
    expect(brk.body.data.currentPhase).toBe('break');

    await StudySessionModel.updateOne(
      { _id: sessionId },
      { $set: { phaseStartedAt: new Date(Date.now() - 5 * 60000) } },
    );

    const interrupt = await request(app)
      .post(`/api/v1/study-sessions/${sessionId}/interrupt`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Phone call' });
    expect(interrupt.status).toBe(200);
    expect(interrupt.body.data.interruptionsCount).toBe(1);

    const finished = await request(app)
      .post(`/api/v1/study-sessions/${sessionId}/finish`)
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'Completed calculus integration practice' });
    expect(finished.status).toBe(200);
    expect(finished.body.data.status).toBe('completed');
    expect(finished.body.data.durationMinutes).toBeGreaterThanOrEqual(10);
    expect(finished.body.data.breakDurationMinutes).toBeGreaterThanOrEqual(5);
    expect(finished.body.data.notes).toBe('Completed calculus integration practice');

    // Active session should now be null
    const activeAfter = await request(app)
      .get('/api/v1/study-sessions/active')
      .set('Authorization', `Bearer ${token}`);
    expect(activeAfter.status).toBe(200);
    expect(activeAfter.body.data).toBeNull();
  });

  it('supports cancel and enforces tenant isolation', async () => {
    const tokenA = await registerUser('ta@example.com');
    const tokenB = await registerUser('tb@example.com');

    const startA = await request(app)
      .post('/api/v1/study-sessions/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ mode: 'open_focus', idempotencyKey: 'idem-a-1' });
    const sessionAId = startA.body.data.id as string;

    const pauseB = await request(app)
      .post(`/api/v1/study-sessions/${sessionAId}/pause`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(pauseB.status).toBe(404);

    const cancelA = await request(app)
      .post(`/api/v1/study-sessions/${sessionAId}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(cancelA.status).toBe(200);
    expect(cancelA.body.data.status).toBe('cancelled');
  });
});
