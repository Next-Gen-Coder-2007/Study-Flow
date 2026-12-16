import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { resetEnvCache } from '../src/config/env';
import { RefreshTokenModel } from '../src/modules/auth/refreshToken.model';
import { UserModel } from '../src/modules/auth/user.model';

describe('StudyFlow Phase 3 — Auth & Account Isolation', () => {
  let mongoServer: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  const ACCESS_SECRET = 'test-access-secret-minimum-32-characters-long';
  const REFRESH_SECRET = 'test-refresh-secret-minimum-32-characters-long';

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.PORT = '4001';
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.JWT_ACCESS_SECRET = ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;
    process.env.JWT_ACCESS_TTL_SECONDS = '900';
    process.env.JWT_REFRESH_TTL_DAYS = '30';
    process.env.CORS_ORIGINS = 'http://localhost:8081';
    process.env.LOG_LEVEL = 'silent';

    resetEnvCache();
    await connectDatabase(process.env.MONGODB_URI);
    app = createApp();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
    await RefreshTokenModel.deleteMany({});
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('serves healthz and readyz endpoints', async () => {
    const health = await request(app).get('/healthz');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const ready = await request(app).get('/readyz');
    expect(ready.status).toBe(200);
    expect(ready.body.database).toBe('connected');
  });

  it('registers a new student and returns profile + tokens without passwordHash', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Sharma',
      email: 'Aarav@Example.com',
      password: 'Password123',
      timezone: 'Asia/Kolkata',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('aarav@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.preferences.theme).toBe('light');
    expect(res.body.data.tokens.accessToken).toBeTypeOf('string');
    expect(res.body.data.tokens.refreshToken).toBeTypeOf('string');
  });

  it('rejects duplicate email registration with 409 CONFLICT', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Sharma',
      email: 'dup@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Other User',
      email: 'DUP@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('logs in with valid credentials and rejects incorrect password', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Maya Patel',
      email: 'maya@example.com',
      password: 'Password123',
    });

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'maya@example.com',
      password: 'WrongPassword1',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('UNAUTHORIZED');

    const goodLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'maya@example.com',
      password: 'Password123',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.data.tokens.accessToken).toBeTypeOf('string');
  });

  it('rejects unauthorized API requests and expired access tokens', async () => {
    const noAuth = await request(app).get('/api/v1/users/me');
    expect(noAuth.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', role: 'student' },
      ACCESS_SECRET,
      { expiresIn: -10 },
    );

    const expiredRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.message).toContain('expired');
  });

  it('rotates refresh tokens and revokes token family on replay', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Liam Chen',
      email: 'liam@example.com',
      password: 'Password123',
    });
    const initialRefresh = reg.body.data.tokens.refreshToken as string;

    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefresh });
    expect(rotated.status).toBe(200);
    const secondRefresh = rotated.body.data.refreshToken as string;
    expect(secondRefresh).not.toBe(initialRefresh);

    // Replaying the old rotated refresh token must fail and revoke the family.
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefresh });
    expect(replay.status).toBe(401);

    // The second refresh token in the same family is now also revoked.
    const afterCompromise = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: secondRefresh });
    expect(afterCompromise.status).toBe(401);
  });

  it('revokes refresh token on logout', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Nora Kim',
      email: 'nora@example.com',
      password: 'Password123',
    });
    const { accessToken, refreshToken } = reg.body.data.tokens;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ refreshToken });
    expect(logoutRes.status).toBe(204);

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('enforces strict per-account data isolation on /users/me', async () => {
    const userA = await request(app).post('/api/v1/auth/register').send({
      name: 'Student A',
      email: 'studenta@example.com',
      password: 'Password123',
    });
    const userB = await request(app).post('/api/v1/auth/register').send({
      name: 'Student B',
      email: 'studentb@example.com',
      password: 'Password123',
    });

    const tokenA = userA.body.data.tokens.accessToken as string;
    const tokenB = userB.body.data.tokens.accessToken as string;

    const patchA = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Student A Updated',
        preferences: { dailyStudyGoalMinutes: 180, theme: 'dark' },
      });
    expect(patchA.status).toBe(200);
    expect(patchA.body.data.name).toBe('Student A Updated');
    expect(patchA.body.data.preferences.dailyStudyGoalMinutes).toBe(180);

    const getB = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getB.status).toBe(200);
    expect(getB.body.data.email).toBe('studentb@example.com');
    expect(getB.body.data.name).toBe('Student B');
    expect(getB.body.data.preferences.dailyStudyGoalMinutes).toBe(120);
  });
});
