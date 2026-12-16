import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { resetEnvCache } from '../src/config/env';
import {
  resetGeminiAdapter,
  setGeminiAdapter,
} from '../src/modules/ai/geminiClient';
import { RefreshTokenModel } from '../src/modules/auth/refreshToken.model';
import { UserModel } from '../src/modules/auth/user.model';
import { StudyGoalModel } from '../src/modules/goals/goal.model';
import { CalendarEventModel } from '../src/modules/integrations/calendarEvent.model';
import { StudyBlockModel } from '../src/modules/planner/studyBlock.model';
import { StudySessionModel } from '../src/modules/sessions/studySession.model';
import { SubjectModel } from '../src/modules/subjects/subject.model';
import { AcademicTaskModel } from '../src/modules/tasks/task.model';
import { TopicModel } from '../src/modules/topics/topic.model';

describe('StudyFlow Phase 5 — Dashboard & Deterministic Study Planner', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4003';
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-minimum-32-characters-long';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-minimum-32-characters-long';
    process.env.LOG_LEVEL = 'silent';

    resetEnvCache();
    await connectDatabase(process.env.MONGODB_URI);
    app = createApp();
  });

  beforeEach(async () => {
    resetGeminiAdapter();
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      SubjectModel.deleteMany({}),
      TopicModel.deleteMany({}),
      AcademicTaskModel.deleteMany({}),
      StudyGoalModel.deleteMany({}),
      StudyBlockModel.deleteMany({}),
      StudySessionModel.deleteMany({}),
      CalendarEventModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  async function registerUser(email: string, name = 'Student') {
    const res = await request(app).post('/api/v1/auth/register').send({
      name,
      email,
      password: 'Password123',
      timezone: 'UTC',
    });
    return {
      token: res.body.data.tokens.accessToken as string,
      userId: res.body.data.user.id as string,
    };
  }

  it('generates deterministic daily schedule prioritizing urgent/due tasks without overlaps', async () => {
    const { token } = await registerUser('planner1@example.com');

    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Calculus' });
    const subjectId = subj.body.data.id as string;

    await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        title: 'Low priority reading',
        priority: 'low',
        estimatedDurationMinutes: 30,
      });

    await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        title: 'Urgent problem set',
        priority: 'urgent',
        estimatedDurationMinutes: 45,
        dueDate: '2026-12-16T18:00:00.000Z',
      });

    const genRes = await request(app)
      .post('/api/v1/planner/daily/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-12-16' });

    expect(genRes.status).toBe(200);
    expect(genRes.body.data.blocks).toHaveLength(2);
    expect(genRes.body.data.blocks[0].title).toBe('Urgent problem set');
    expect(genRes.body.data.blocks[1].title).toBe('Low priority reading');
    expect(genRes.body.data.conflicts).toHaveLength(0);
    expect(genRes.body.data.plannedMinutes).toBe(75);
  });

  it('detects interval conflicts, supports reordering/rescheduling, and aggregates weekly planner', async () => {
    const { token } = await registerUser('planner2@example.com');

    const b1 = await request(app)
      .post('/api/v1/planner/blocks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        date: '2026-12-16',
        title: 'Block 1',
        startTime: '2026-12-16T09:00:00.000Z',
        endTime: '2026-12-16T10:00:00.000Z',
      });
    expect(b1.status).toBe(201);

    // Overlapping block
    const b2 = await request(app)
      .post('/api/v1/planner/blocks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        date: '2026-12-16',
        title: 'Block 2',
        startTime: '2026-12-16T09:30:00.000Z',
        endTime: '2026-12-16T10:30:00.000Z',
      });
    expect(b2.status).toBe(201);

    const dailyWithConflict = await request(app)
      .get('/api/v1/planner/daily?date=2026-12-16')
      .set('Authorization', `Bearer ${token}`);
    expect(dailyWithConflict.body.data.conflicts).toHaveLength(1);
    expect(dailyWithConflict.body.data.conflicts[0].overlapMinutes).toBe(30);

    // Reschedule Block 2 to resolve conflict and reorder
    const patchRes = await request(app)
      .patch(`/api/v1/planner/blocks/${b2.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        startTime: '2026-12-16T10:00:00.000Z',
        endTime: '2026-12-16T11:00:00.000Z',
        orderIndex: 0,
      });
    expect(patchRes.status).toBe(200);

    const dailyResolved = await request(app)
      .get('/api/v1/planner/daily?date=2026-12-16')
      .set('Authorization', `Bearer ${token}`);
    expect(dailyResolved.body.data.conflicts).toHaveLength(0);

    const weekly = await request(app)
      .get('/api/v1/planner/weekly?weekStart=2026-12-14')
      .set('Authorization', `Bearer ${token}`);
    expect(weekly.status).toBe(200);
    expect(weekly.body.data.plannedSessionsCount).toBe(2);
    expect(weekly.body.data.plannedTotalMinutes).toBe(120);
    expect(weekly.body.data.workloadDistribution).toHaveLength(7);
  });

  it('updates dashboard summary immediately when tasks and study sessions change', async () => {
    const { token, userId } = await registerUser('dash@example.com', 'Aarav');

    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Biology' });
    const subjectId = subj.body.data.id as string;

    const task = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        title: 'Cell respiration notes',
        priority: 'high',
        dueDate: '2026-12-18T12:00:00.000Z',
      });

    const dashBefore = await request(app)
      .get('/api/v1/dashboard/summary?date=2026-12-16')
      .set('Authorization', `Bearer ${token}`);
    expect(dashBefore.status).toBe(200);
    expect(dashBefore.body.data.userName).toBe('Aarav');
    expect(dashBefore.body.data.todayStudyDurationMinutes).toBe(0);
    expect(dashBefore.body.data.plannedVsCompletedTasks.completedTasksToday).toBe(0);

    // Complete task & record a completed study session
    await request(app)
      .patch(`/api/v1/tasks/${task.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    await StudySessionModel.create({
      userId,
      subjectId,
      mode: 'pomodoro',
      status: 'completed',
      startedAt: new Date('2026-12-16T09:00:00.000Z'),
      endedAt: new Date('2026-12-16T09:45:00.000Z'),
      durationMinutes: 45,
      idempotencyKey: 'session-1',
    });

    const dashAfter = await request(app)
      .get('/api/v1/dashboard/summary?date=2026-12-16')
      .set('Authorization', `Bearer ${token}`);
    expect(dashAfter.status).toBe(200);
    expect(dashAfter.body.data.todayStudyDurationMinutes).toBe(45);
    expect(dashAfter.body.data.weeklyProgress.completedMinutes).toBe(45);
    expect(dashAfter.body.data.weeklyConsistency).toHaveLength(7);
  });

  it('isolates planner blocks across accounts', async () => {
    const userA = await registerUser('pa@example.com');
    const userB = await registerUser('pb@example.com');

    const blockA = await request(app)
      .post('/api/v1/planner/blocks')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        date: '2026-12-16',
        title: 'Private Block',
        startTime: '2026-12-16T09:00:00.000Z',
        endTime: '2026-12-16T10:00:00.000Z',
      });

    const patchB = await request(app)
      .patch(`/api/v1/planner/blocks/${blockA.body.data.id}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ status: 'completed' });
    expect(patchB.status).toBe(404);
  });

  it('generates AI daily & weekly plans avoiding Google Calendar busy intervals and returns daily stats', async () => {
    const { token, userId } = await registerUser('ai-planner@example.com');

    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Algorithms' });
    const subjectId = subj.body.data.id as string;

    await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        title: 'Graph Traversal',
        priority: 'high',
        estimatedDurationMinutes: 45,
        dueDate: '2026-12-16T20:00:00.000Z',
      });

    await CalendarEventModel.create({
      userId,
      externalEventId: 'gcal-busy-1',
      origin: 'external_personal',
      title: 'Team Standup',
      startTime: new Date('2026-12-16T09:00:00.000Z'),
      endTime: new Date('2026-12-16T10:00:00.000Z'),
      isAllDay: false,
    });

    setGeminiAdapter({
      embedText: async () => [],
      generateStructured: async () =>
        JSON.stringify({
          blocks: [
            {
              date: '2026-12-16',
              title: 'Graph Traversal',
              startHour: 10,
              durationMinutes: 45,
              subjectId,
            },
          ],
        }),
    });

    const aiDaily = await request(app)
      .post('/api/v1/planner/daily/generate-ai')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-12-16' });

    expect([200, 201]).toContain(aiDaily.status);
    expect(aiDaily.body.data.blocks.length).toBeGreaterThan(0);

    const busyStart = new Date('2026-12-16T09:00:00.000Z').getTime();
    const busyEnd = new Date('2026-12-16T10:00:00.000Z').getTime();
    for (const blk of aiDaily.body.data.blocks as Array<{ startTime: string; endTime: string }>) {
      const s = new Date(blk.startTime).getTime();
      const e = new Date(blk.endTime).getTime();
      expect(e <= busyStart || s >= busyEnd).toBe(true);
    }

    const dailyGet = await request(app)
      .get('/api/v1/planner/daily?date=2026-12-16')
      .set('Authorization', `Bearer ${token}`);
    expect(dailyGet.status).toBe(200);
    expect(typeof dailyGet.body.data.completedMinutes).toBe('number');
    expect(typeof dailyGet.body.data.completionPercent).toBe('number');
    expect(dailyGet.body.data.googleEvents).toHaveLength(1);
    expect(dailyGet.body.data.googleEvents[0].title).toBe('Team Standup');

    const aiWeekly = await request(app)
      .post('/api/v1/planner/weekly/generate-ai')
      .set('Authorization', `Bearer ${token}`)
      .send({ weekStart: '2026-12-14' });
    expect([200, 201]).toContain(aiWeekly.status);
    expect(aiWeekly.body.data.weekStart).toBe('2026-12-14');
  });
});
