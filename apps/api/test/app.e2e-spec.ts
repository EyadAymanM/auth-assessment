import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../src/app.factory';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Solis Auth API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testEmail = `e2e-${Date.now()}@solis.example`;
  const testPassword = 'Solis#2026!';
  const testName = 'Jordan Ellis';

  let accessToken = '';
  let refreshToken = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.THROTTLE_LIMIT = '1000';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (prisma) {
      const user = await prisma.user.findUnique({
        where: { email: testEmail },
        select: { id: true },
      });
      if (user) {
        await prisma.activityLog.deleteMany({ where: { userId: user.id } });
        await prisma.session.deleteMany({ where: { userId: user.id } });
        await prisma.oAuthAccount.deleteMany({ where: { userId: user.id } });
        await prisma.user.delete({ where: { id: user.id } });
      }
    }
    if (app) {
      await app.close();
    }
  });

  it('GET /api/health reports connected database', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('POST /api/auth/signup rejects invalid fields with field-level details', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        email: 'not-an-email',
        name: 'Al',
        password: 'weak',
      })
      .expect(400);

    expect(res.body.statusCode).toBe(400);
    expect(Array.isArray(res.body.details)).toBe(true);
    const fields = res.body.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'name', 'password']));
  });

  it('POST /api/auth/signup registers a user and issues session tokens', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        email: testEmail,
        name: testName,
        password: testPassword,
      })
      .expect(201);

    expect(res.body.user.email).toBe(testEmail);
    expect(res.body.user.name).toBe(testName);
    expect(res.body.tokens.accessToken).toBeTruthy();
    expect(res.body.tokens.refreshToken).toBeTruthy();

    accessToken = res.body.tokens.accessToken;
    refreshToken = res.body.tokens.refreshToken;
  });

  it('POST /api/auth/signup rejects duplicate email with 409', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        email: testEmail,
        name: testName,
        password: testPassword,
      })
      .expect(409);
  });

  it('GET /api/auth/me rejects unauthenticated requests', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('GET /api/auth/me returns profile for authenticated user', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.user.email).toBe(testEmail);
    expect(res.body.user.name).toBe(testName);
    expect(res.body.session.activeSessions).toBeGreaterThanOrEqual(1);
    expect(res.body.session.linkedProviders).toEqual([]);
  });

  it('POST /api/activity/visit and GET /api/activity log and return user visits', async () => {
    await request(app.getHttpServer())
      .post('/api/activity/visit')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'PAGE_VISIT',
        path: '/app',
      })
      .expect(201);

    const res = await request(app.getHttpServer())
      .get('/api/activity?limit=10')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.total).toBeGreaterThanOrEqual(2);
    const types = res.body.items.map((item: { type: string }) => item.type);
    expect(types).toContain('PAGE_VISIT');
    expect(types).toContain('SIGN_UP');
  });

  it('POST /api/auth/refresh rotates tokens and rejects reused refresh token', async () => {
    const previousRefreshToken = refreshToken;

    const refreshed = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken: previousRefreshToken })
      .expect(200);

    expect(refreshed.body.tokens.accessToken).toBeTruthy();
    expect(refreshed.body.tokens.refreshToken).not.toBe(previousRefreshToken);

    accessToken = refreshed.body.tokens.accessToken;
    refreshToken = refreshed.body.tokens.refreshToken;

    // Presenting the already-rotated refresh token must fail and revoke the session
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken: previousRefreshToken })
      .expect(401);
  });

  it('POST /api/auth/signin fails with wrong password and succeeds with valid password', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/signin')
      .send({ email: testEmail, password: 'WrongPassword1!' })
      .expect(401);

    const res = await request(app.getHttpServer())
      .post('/api/auth/signin')
      .send({ email: testEmail, password: testPassword })
      .expect(200);

    expect(res.body.user.email).toBe(testEmail);
    accessToken = res.body.tokens.accessToken;
  });

  it('POST /api/auth/logout immediately revokes the active session', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Same access token must be rejected immediately after logout
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);
  });

  it('POST /api/auth/logout revokes the MongoDB session via refreshToken when access token is expired/invalid', async () => {
    const signInRes = await request(app.getHttpServer())
      .post('/api/auth/signin')
      .send({ email: testEmail, password: testPassword })
      .expect(200);

    const sessionRefreshToken: string = signInRes.body.tokens.refreshToken;
    const sessionAccessToken: string = signInRes.body.tokens.accessToken;

    // Simulate expired access token in Authorization header while providing valid refreshToken
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', 'Bearer expired.or.invalid.token')
      .send({ refreshToken: sessionRefreshToken })
      .expect(200);

    // Both the refresh token and the session's access token must now be rejected
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken: sessionRefreshToken })
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${sessionAccessToken}`)
      .expect(401);
  });

  it('POST /api/auth/logout rejects requests with neither valid access nor refresh token', async () => {
    await request(app.getHttpServer()).post('/api/auth/logout').expect(401);
  });

  it('POST /api/auth/google validates credential payload and rejects invalid tokens', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/google')
      .send({})
      .expect(400);

    const res = await request(app.getHttpServer())
      .post('/api/auth/google')
      .send({ credential: 'invalid-google-jwt' });

    // Returns 503 when GOOGLE_CLIENT_ID is unset locally, or 401 when configured
    expect([401, 503]).toContain(res.status);
  });
});
