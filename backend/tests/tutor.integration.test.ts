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
import { NoteChunkModel, NoteModel } from '../src/modules/notes/note.model';
import { SubjectModel } from '../src/modules/subjects/subject.model';
import { TopicModel } from '../src/modules/topics/topic.model';
import {
  TutorConversationModel,
  TutorMessageModel,
} from '../src/modules/tutor/tutor.model';

describe('StudyFlow Phase 8 — Gemini AI Study Assistant & RAG Notes', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4006';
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
      NoteModel.deleteMany({}),
      NoteChunkModel.deleteMany({}),
      TutorConversationModel.deleteMany({}),
      TutorMessageModel.deleteMany({}),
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
      name: 'Tutor Student',
      email,
      password: 'Password123',
      timezone: 'UTC',
    });
    return res.body.data.tokens.accessToken as string;
  }

  it('indexes notes, injects academic + RAG context, and strips fabricated citations', async () => {
    const token = await registerUser('tutor1@example.com');

    const subj = await request(app)
      .post('/api/v1/subjects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Linear Algebra', category: 'Mathematics' });
    const subjectId = subj.body.data.id as string;

    const topic = await request(app)
      .post('/api/v1/topics')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subjectId,
        name: 'Eigenvalues',
        description: 'Characteristic equation det(A - lambda I) = 0',
        masteryLevel: 45,
      });
    const topicId = topic.body.data.id as string;

    setGeminiAdapter({
      embedText: async () => [0.5, 0.5, 0.5],
      generateStructured: async (req) => {
        // Verify subject, topic, and student note were injected into prompt
        expect(req.prompt).toContain('Linear Algebra');
        expect(req.prompt).toContain('Eigenvalues');
        expect(req.prompt).toContain('characteristic polynomial');

        const noteMatch = req.prompt.match(/noteId="([a-f0-9]{24})"/);
        const realNoteId = noteMatch?.[1] ?? '';

        return JSON.stringify({
          answer: 'An eigenvalue satisfies A v = lambda v.',
          summary: 'Definition and characteristic equation.',
          steps: ['1. Form A - lambda I', '2. Solve det(A - lambda I) = 0'],
          commonMistakes: ['Forgetting to subtract lambda only from the main diagonal'],
          followUpQuestions: ['Want to try a 2x2 matrix example?'],
          // Include 1 real noteId and 1 fabricated noteId to test stripping
          citedNoteIds: [realNoteId, '000000000000000000000999'],
          uncertain: false,
        });
      },
    });

    const noteRes = await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Eigenvalue Lecture Notes',
        subjectId,
        topicId,
        content: 'To find eigenvalues, solve the characteristic polynomial det(A - lambda I) = 0.',
      });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.data.status).toBe('indexed');
    expect(noteRes.body.data.chunkCount).toBe(1);

    const conv = await request(app)
      .post('/api/v1/tutor/conversations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Eigenvalues Help',
        subjectId,
        topicId,
        mode: 'socratic',
      });
    expect(conv.status).toBe(201);

    const msgRes = await request(app)
      .post(`/api/v1/tutor/conversations/${conv.body.data.id}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'How do I compute eigenvalues?' });

    expect(msgRes.status).toBe(201);
    expect(msgRes.body.data.assistantMessage.content).toContain('A v = lambda v');
    expect(msgRes.body.data.assistantMessage.structured.steps).toHaveLength(2);
    // Fabricated citation must be stripped; only the real note citation remains
    expect(msgRes.body.data.assistantMessage.citations).toHaveLength(1);
    expect(msgRes.body.data.assistantMessage.citations[0].noteId).toBe(
      noteRes.body.data.id,
    );
  });

  it('prevents cross-user RAG note leakage and conversation access', async () => {
    const tokenA = await registerUser('ra@example.com');
    const tokenB = await registerUser('rb@example.com');

    setGeminiAdapter({
      embedText: async () => [0.1, 0.2, 0.3],
      generateStructured: async (req) => {
        // User B's prompt must NEVER contain User A's secret note title or content
        expect(req.prompt).not.toContain('Alice Private Notes');
        expect(req.prompt).not.toContain('SECRET_ALICE_FORMULA = 42');
        return JSON.stringify({
          answer: 'I do not have notes on that topic yet.',
          summary: '',
          steps: [],
          commonMistakes: [],
          followUpQuestions: [],
          citedNoteIds: [],
          uncertain: true,
        });
      },
    });

    await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Alice Private Notes',
        content: 'SECRET_ALICE_FORMULA = 42',
      });

    const convB = await request(app)
      .post('/api/v1/tutor/conversations')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Bob Session', mode: 'beginner' });

    const msgB = await request(app)
      .post(`/api/v1/tutor/conversations/${convB.body.data.id}/messages`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ question: 'What is SECRET_ALICE_FORMULA?' });

    expect(msgB.status).toBe(201);
    expect(msgB.body.data.assistantMessage.structured.uncertain).toBe(true);
    expect(msgB.body.data.assistantMessage.citations).toHaveLength(0);

    // User A cannot read User B's conversation messages
    const crossRead = await request(app)
      .get(`/api/v1/tutor/conversations/${convB.body.data.id}/messages`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(crossRead.status).toBe(404);
  });

  it('rejects non-PDF file uploads on /notes/upload', async () => {
    const token = await registerUser('pdfcheck@example.com');
    const res = await request(app)
      .post('/api/v1/notes/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('not a pdf'), {
        filename: 'malicious.txt',
        contentType: 'text/plain',
      });
    expect(res.status).toBe(400);
  });
});
