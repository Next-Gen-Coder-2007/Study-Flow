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
import {
  FlashcardModel,
  FlashcardReviewModel,
} from '../src/modules/flashcards/flashcard.model';
import { FormulaModel } from '../src/modules/formulas/formula.model';
import { computeMultiSignalMastery } from '../src/modules/intelligence/masteryEngine';
import { WeeklyReportModel } from '../src/modules/intelligence/weeklyReport.model';
import { StudyBlockModel } from '../src/modules/planner/studyBlock.model';
import { QuizAttemptModel } from '../src/modules/quizzes/quizAttempt.model';
import { StudySessionModel } from '../src/modules/sessions/studySession.model';
import { SubjectModel } from '../src/modules/subjects/subject.model';
import { AcademicTaskModel } from '../src/modules/tasks/task.model';
import { TopicModel } from '../src/modules/topics/topic.model';

describe('StudyFlow Phase 10 — Learning Intelligence, Revision & Analytics', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4008';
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
      StudyBlockModel.deleteMany({}),
      StudySessionModel.deleteMany({}),
      QuizAttemptModel.deleteMany({}),
      FlashcardModel.deleteMany({}),
      FlashcardReviewModel.deleteMany({}),
      FormulaModel.deleteMany({}),
      WeeklyReportModel.deleteMany({}),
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
      name: 'Analytics Student',
      email,
      password: 'Password123',
      timezone: 'UTC',
    });
    return {
      token: res.body.data.tokens.accessToken as string,
      userId: res.body.data.user.id as string,
    };
  }

  it('computes multi-signal mastery with difficulty weighting and time decay', () => {
    const fresh = computeMultiSignalMastery({
      currentScore: 0,
      attemptsCount: 0,
      quizAccuracyPercent: 100,
      difficulty: 'easy',
      daysSinceLastAssessment: 0,
    });
    // Single easy quiz must NOT jump mastery from 0 to 100
    expect(fresh.score).toBeLessThan(60);

    const decayed = computeMultiSignalMastery({
      currentScore: 80,
      attemptsCount: 4,
      quizAccuracyPercent: 75,
      difficulty: 'medium',
      daysSinceLastAssessment: 25,
    });
    expect(decayed.score).toBeLessThan(80);
    expect(decayed.confidence).toBeLessThan(1);
  });

  it('supports SM-2 flashcards, due queue, formulas, and idempotent reviews', async () => {
    const { token } = await registerUser('srs@example.com');

    const card = await request(app)
      .post('/api/v1/flashcards')
      .set('Authorization', `Bearer ${token}`)
      .send({ front: 'Newton 2nd Law', back: 'F = m * a' });
    expect(card.status).toBe(201);

    const due = await request(app)
      .get('/api/v1/flashcards/due')
      .set('Authorization', `Bearer ${token}`);
    expect(due.status).toBe(200);
    expect(due.body.data).toHaveLength(1);

    const rev = await request(app)
      .post(`/api/v1/flashcards/${card.body.data.id}/review`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rating: 'good', idempotencyKey: 'rev-1' });
    expect(rev.status).toBe(200);
    expect(rev.body.data.srsState.intervalDays).toBe(1);
    expect(rev.body.data.srsState.repetitions).toBe(1);

    const formula = await request(app)
      .post('/api/v1/formulas')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Quadratic Formula',
        expression: 'x = (-b ± sqrt(b^2 - 4ac)) / (2a)',
        variables: 'a, b, c',
      });
    expect(formula.status).toBe(201);

    const listF = await request(app)
      .get('/api/v1/formulas')
      .set('Authorization', `Bearer ${token}`);
    expect(listF.body.data).toHaveLength(1);
  });

  it('executes quiz recovery, missed-session comeback, real analytics, and weekly AI report', async () => {
    const { token, userId } = await registerUser('intel@example.com');

    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Thermodynamics' });
    const subjectId = subj.body.data.id as string;

    const topic = await request(app)
      .post('/api/v1/topics')
      .set('Authorization', `Bearer ${token}`)
      .send({ subjectId, name: 'Entropy', masteryLevel: 35 });

    // Seed real session, missed block, and poor quiz attempt
    await StudySessionModel.create({
      userId,
      subjectId,
      mode: 'pomodoro',
      status: 'completed',
      startedAt: new Date(),
      endedAt: new Date(),
      durationMinutes: 50,
      idempotencyKey: 'sess-intel-1',
    });

    const missedBlock = await StudyBlockModel.create({
      userId,
      date: '2026-12-15',
      subjectId,
      title: 'Entropy Reading',
      startTime: new Date('2026-12-15T09:00:00.000Z'),
      endTime: new Date('2026-12-15T10:00:00.000Z'),
      estimatedMinutes: 60,
      status: 'scheduled',
      source: 'manual',
    });

    const poorAttempt = await QuizAttemptModel.create({
      userId,
      quizId: subjectId,
      subjectId,
      status: 'submitted',
      submittedAt: new Date(),
      totalScore: 1,
      maxScore: 3,
      accuracyPercent: 33,
      answers: [
        {
          questionId: 'q1',
          type: 'short_theory',
          topicId: topic.body.data.id,
          topicName: 'Entropy',
          difficulty: 'medium',
          isCorrect: false,
          pointsEarned: 0,
          maxPoints: 2,
          feedback: 'Missed Clausius inequality.',
        },
      ],
    });

    // 1. Poor quiz recovery -> creates revision task + follow-up block
    const recovery = await request(app)
      .post(`/api/v1/intelligence/quiz-recovery/${poorAttempt._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(recovery.status).toBe(201);
    expect(recovery.body.data.weakConcepts).toContain('Entropy');

    // 2. Missed session detection -> supportive non-guilt comeback
    const missedList = await request(app)
      .get('/api/v1/intelligence/missed-sessions')
      .set('Authorization', `Bearer ${token}`);
    expect(missedList.status).toBe(200);
    expect(missedList.body.data).toHaveLength(1);
    expect(missedList.body.data[0].comebackSuggestion.suggestedMinutes).toBe(20);

    const comeback = await request(app)
      .post(`/api/v1/intelligence/missed-sessions/${missedBlock._id}/comeback`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetDate: '2026-12-17' });
    expect(comeback.status).toBe(201);
    expect(comeback.body.data.estimatedMinutes).toBe(20);

    // 3. Learning analytics overview grounded in real DB data
    const analytics = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${token}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.plannedVsActual.actualMinutesTotal).toBe(50);
    expect(analytics.body.data.weakTopics[0].name).toBe('Entropy');
    expect(analytics.body.data.recommendations.length).toBeGreaterThan(0);

    // 4. Weekly AI report
    setGeminiAdapter({
      embedText: async () => [],
      generateStructured: async () =>
        JSON.stringify({
          headline: 'Solid 50 minutes of Thermodynamics focus this week.',
          insights: ['Entropy needs targeted revision after 33% quiz accuracy.'],
          nextWeekPriorities: ['Complete the Entropy follow-up revision block.'],
        }),
    });

    const report = await request(app)
      .post('/api/v1/reports/weekly/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(report.status).toBe(201);
    expect(report.body.data.studyMinutes).toBe(50);
    expect(report.body.data.weakTopics).toContain('Entropy');
    expect(report.body.data.headline).toContain('50 minutes');
  });
});
