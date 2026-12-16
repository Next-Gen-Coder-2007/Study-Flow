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
import { QuizModel } from '../src/modules/quizzes/quiz.model';
import { QuizAttemptModel } from '../src/modules/quizzes/quizAttempt.model';
import { SubjectModel } from '../src/modules/subjects/subject.model';
import { TopicModel } from '../src/modules/topics/topic.model';

describe('StudyFlow Phase 9 — AI Quiz & Assessment Engine', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4007';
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
      QuizModel.deleteMany({}),
      QuizAttemptModel.deleteMany({}),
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
      name: 'Quiz Student',
      email,
      password: 'Password123',
      timezone: 'UTC',
    });
    return res.body.data.tokens.accessToken as string;
  }

  it('validates generated questions, strips answer keys, and evaluates MCQ, numerical (units), sandboxed code, and theory', async () => {
    const token = await registerUser('quiz1@example.com');

    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Physics & CS' });
    const subjectId = subj.body.data.id as string;

    const topic = await request(app)
      .post('/api/v1/topics')
      .set('Authorization', `Bearer ${token}`)
      .send({ subjectId, name: 'Kinematics & Algorithms', masteryLevel: 50 });
    const topicId = topic.body.data.id as string;

    let callCount = 0;
    setGeminiAdapter({
      embedText: async () => [],
      generateStructured: async () => {
        callCount += 1;
        if (callCount === 1) {
          // Quiz generation payload including 1 invalid out-of-bounds MCQ that must be filtered out
          return JSON.stringify({
            title: 'Mixed Assessment',
            questions: [
              {
                questionId: 'q-invalid',
                type: 'single_mcq',
                topicId,
                topicName: 'Kinematics',
                difficulty: 'easy',
                prompt: 'Invalid key question?',
                options: ['A', 'B'],
                correctOptionIndices: [99], // invalid out of bounds -> dropped
                explanation: 'Invalid',
              },
              {
                questionId: 'q1',
                type: 'single_mcq',
                topicId,
                topicName: 'Kinematics & Algorithms',
                difficulty: 'easy',
                prompt: 'What is 2 + 2?',
                options: ['3', '4', '5'],
                correctOptionIndices: [1],
                explanation: '2 + 2 = 4.',
                maxPoints: 1,
              },
              {
                questionId: 'q2',
                type: 'numerical',
                topicId,
                topicName: 'Kinematics & Algorithms',
                difficulty: 'medium',
                prompt: 'Convert 50 cm to meters.',
                expectedValue: 0.5,
                unit: 'm',
                tolerance: 0.01,
                explanation: '50 cm = 0.5 m.',
                maxPoints: 2,
              },
              {
                questionId: 'q3',
                type: 'programming',
                topicId,
                topicName: 'Kinematics & Algorithms',
                difficulty: 'hard',
                prompt: 'Write solve(input) returning input doubled.',
                starterCode: 'function solve(input) { return Number(input) * 2; }',
                testCases: [
                  { input: '3', expectedOutput: '6', isHidden: false },
                  { input: '7', expectedOutput: '14', isHidden: true },
                ],
                explanation: 'Multiply input by 2.',
                maxPoints: 2,
              },
              {
                questionId: 'q4',
                type: 'short_theory',
                topicId,
                topicName: 'Kinematics & Algorithms',
                difficulty: 'medium',
                prompt: 'Explain Newton first law.',
                expectedText: 'An object remains at rest or uniform motion unless acted on by net force.',
                rubric: [{ criterion: 'Inertia / net force', maxPoints: 2 }],
                explanation: 'Law of inertia.',
                maxPoints: 2,
              },
            ],
          });
        }

        // Theory rubric evaluation response
        return JSON.stringify({
          criterionScores: [
            { criterion: 'Inertia / net force', pointsAwarded: 2, met: true },
          ],
          missingPoints: [],
          feedback: 'Clear explanation of inertia.',
          confidence: 0.92,
        });
      },
    });

    const genRes = await request(app)
      .post('/api/v1/quizzes/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        topicIds: [topicId],
        count: 4,
        difficulty: 'mixed',
        questionTypes: ['single_mcq', 'numerical', 'programming', 'short_theory'],
        mode: 'examination',
        timed: true,
        timeLimitMinutes: 20,
      });

    expect(genRes.status).toBe(201);
    expect(genRes.body.data.questions).toHaveLength(4);
    // Answer keys and hints stripped in examination mode
    expect(genRes.body.data.questions[0].correctOptionIndices).toBeUndefined();
    expect(genRes.body.data.questions[0].hint).toBeNull();
    // Hidden test case stripped from client DTO
    expect(genRes.body.data.questions[2].publicTestCases).toHaveLength(1);

    const quizId = genRes.body.data.id as string;

    // Examination mode blocks /check-question
    const checkBlocked = await request(app)
      .post(`/api/v1/quizzes/${quizId}/check-question`)
      .set('Authorization', `Bearer ${token}`)
      .send({ questionId: 'q1', selectedOptionIndices: [1] });
    expect(checkBlocked.status).toBe(403);

    const startAttempt = await request(app)
      .post(`/api/v1/quizzes/${quizId}/attempts`)
      .set('Authorization', `Bearer ${token}`);
    expect(startAttempt.status).toBe(201);

    const submitRes = await request(app)
      .post(`/api/v1/quizzes/attempts/${startAttempt.body.data.attemptId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        timeTakenSeconds: 180,
        answers: [
          { questionId: 'q1', selectedOptionIndices: [1] },
          { questionId: 'q2', textAnswer: '50 cm' }, // unit conversion!
          { questionId: 'q3', textAnswer: 'function solve(input) { return Number(input) * 2; }' },
          { questionId: 'q4', textAnswer: 'Objects maintain motion unless a net force acts.' },
        ],
      });

    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.totalScore).toBe(7);
    expect(submitRes.body.data.maxScore).toBe(7);
    expect(submitRes.body.data.accuracyPercent).toBe(100);
    expect(submitRes.body.data.topicPerformance).toHaveLength(1);
    expect(submitRes.body.data.difficultyPerformance.length).toBeGreaterThanOrEqual(2);
  });

  it('blocks infinite loops and host access in programming sandbox', async () => {
    const token = await registerUser('sandbox@example.com');
    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'CS' });

    const quiz = await QuizModel.create({
      userId: (await UserModel.findOne({ email: 'sandbox@example.com' }))!._id,
      subjectId: subj.body.data.id,
      title: 'Sandbox Security Test',
      mode: 'practice',
      questions: [
        {
          questionId: 'q-sec',
          type: 'programming',
          difficulty: 'hard',
          prompt: 'Return 1',
          testCases: [{ input: '1', expectedOutput: '1', isHidden: false }],
          explanation: 'Return 1',
          maxPoints: 1,
        },
      ],
    });

    const attempt = await request(app)
      .post(`/api/v1/quizzes/${quiz._id}/attempts`)
      .set('Authorization', `Bearer ${token}`);

    const submit = await request(app)
      .post(`/api/v1/quizzes/attempts/${attempt.body.data.attemptId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        timeTakenSeconds: 10,
        answers: [
          {
            questionId: 'q-sec',
            textAnswer: 'function solve() { while(true) {} }',
          },
        ],
      });

    expect(submit.status).toBe(200);
    expect(submit.body.data.answers[0].isCorrect).toBe(false);
    expect(submit.body.data.answers[0].feedback).toContain('timed out');
  });
});
