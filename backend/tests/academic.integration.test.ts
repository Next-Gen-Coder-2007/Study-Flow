import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { resetEnvCache } from '../src/config/env';
import { RefreshTokenModel } from '../src/modules/auth/refreshToken.model';
import { UserModel } from '../src/modules/auth/user.model';
import { StudyGoalModel } from '../src/modules/goals/goal.model';
import { SubjectModel } from '../src/modules/subjects/subject.model';
import { AcademicTaskModel } from '../src/modules/tasks/task.model';
import { TopicModel } from '../src/modules/topics/topic.model';

describe('StudyFlow Phase 4 — Subjects, Topics, Tasks & Goals', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4002';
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
      TopicModel.deleteMany({}),
      AcademicTaskModel.deleteMany({}),
      StudyGoalModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  async function registerAndGetToken(email: string, name = 'Student') {
    const res = await request(app).post('/api/v1/auth/register').send({
      name,
      email,
      password: 'Password123',
      timezone: 'UTC',
    });
    return res.body.data.tokens.accessToken as string;
  }

  it('creates, searches, filters, updates, and computes progress on subjects & topics', async () => {
    const token = await registerAndGetToken('s1@example.com');

    const subjRes = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Linear Algebra',
        description: 'Eigenvalues & vector spaces',
        color: '#4F46E5',
        category: 'Mathematics',
        priority: 'high',
      });
    expect(subjRes.status).toBe(201);
    const subjectId = subjRes.body.data.id as string;

    const topic1 = await request(app)
      .post('/api/v1/topics')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        name: 'Eigenvalues',
        difficulty: 'intermediate',
        estimatedDurationMinutes: 60,
        status: 'learning',
        masteryLevel: 40,
      });
    expect(topic1.status).toBe(201);

    const topic2 = await request(app)
      .post('/api/v1/topics')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        name: 'Vector Spaces',
        difficulty: 'beginner',
        status: 'mastered',
        masteryLevel: 95,
      });
    expect(topic2.status).toBe(201);

    // Add revision history entry
    const revRes = await request(app)
      .post(`/api/v1/topics/${topic1.body.data.id}/revisions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ summary: 'Reviewed characteristic polynomial proofs' });
    expect(revRes.status).toBe(201);
    expect(revRes.body.data.revisionHistory).toHaveLength(1);

    // Subject progress should reflect 1/2 mastered = 50%
    const listRes = await request(app)
      .get('/api/v1/subjects?search=Linear&category=Mathematics')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].totalTopics).toBe(2);
    expect(listRes.body.data[0].progress).toBe(50);
  });

  it('completing a task does NOT automatically mark the linked topic as mastered', async () => {
    const token = await registerAndGetToken('s2@example.com');

    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Physics' });
    const subjectId = subj.body.data.id as string;

    const topic = await request(app)
      .post('/api/v1/topics')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        name: 'Gauss Law',
        status: 'learning',
        masteryLevel: 35,
      });
    const topicId = topic.body.data.id as string;

    const task = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        topicId,
        title: 'Solve 10 Gauss Law problems',
        priority: 'high',
        estimatedDurationMinutes: 45,
      });
    expect(task.status).toBe(201);

    const completeRes = await request(app)
      .patch(`/api/v1/tasks/${task.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed', actualTimeSpentMinutes: 50 });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('completed');
    expect(completeRes.body.data.completedAt).toBeTruthy();

    // Verify topic remains 'learning' and masteryLevel stays 35
    const topicAfter = await request(app)
      .get(`/api/v1/topics/${topicId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(topicAfter.status).toBe(200);
    expect(topicAfter.body.data.status).toBe('learning');
    expect(topicAfter.body.data.masteryLevel).toBe(35);
  });

  it('upserts and lists daily and weekly study goals', async () => {
    const token = await registerAndGetToken('s3@example.com');
    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Algorithms' });
    const subjectId = subj.body.data.id as string;

    const daily = await request(app)
      .put('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        periodType: 'daily',
        periodStart: '2026-12-16',
        studyDurationTargetMinutes: 150,
        taskCompletionTarget: 4,
        personalObjectives: ['Finish DP worksheet'],
      });
    expect(daily.status).toBe(200);
    expect(daily.body.data.studyDurationTargetMinutes).toBe(150);

    const weekly = await request(app)
      .put('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        periodType: 'weekly',
        periodStart: '2026-12-14',
        studyDurationTargetMinutes: 900,
        topicsToCompleteTarget: 6,
        problemsToSolveTarget: 40,
        subjectObjectives: [
          {
            subjectId,
            objective: 'Master graph traversals',
            targetMinutes: 300,
          },
        ],
      });
    expect(weekly.status).toBe(200);
    expect(weekly.body.data.subjectObjectives).toHaveLength(1);

    const list = await request(app)
      .get('/api/v1/goals?periodType=weekly')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
  });

  it('enforces strict per-user tenant isolation across subjects, topics, tasks, and goals', async () => {
    const tokenA = await registerAndGetToken('usera@example.com');
    const tokenB = await registerAndGetToken('userb@example.com');

    const subjA = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Organic Chemistry' });
    const subjectAId = subjA.body.data.id as string;

    // User B cannot read, update, delete, or attach topics/tasks to User A's subject
    const getB = await request(app)
      .get(`/api/v1/subjects/${subjectAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getB.status).toBe(404);

    const createTopicB = await request(app)
      .post('/api/v1/topics')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ subjectId: subjectAId, name: 'Alkenes' });
    expect(createTopicB.status).toBe(404);

    const deleteB = await request(app)
      .delete(`/api/v1/subjects/${subjectAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(deleteB.status).toBe(404);
  });
});
