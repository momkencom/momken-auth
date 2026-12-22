import { createHash, randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { DatabaseService } from './../src/database/database.service.js';

function createPkcePair() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

describe('OAuth Consent Policy API (e2e)', () => {
  let app: INestApplication<App>;
  const dbPath = './.tmp/consent-policy-e2e.sqlite';
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousSeedPassword = process.env.ADMIN_SEED_PASSWORD;

  beforeEach(async () => {
    rmSync(dbPath, { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = dbPath;
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 31).toString('base64');
    delete process.env.ADMIN_SEED_PASSWORD;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    // Browser-originated cookie mutations carry Origin; emulate that in E2E
    // requests while unit tests cover explicit missing-Origin rejection.
    app.use((request: Request, _response: Response, next: NextFunction) => {
      const method = request.method.toUpperCase();
      if (
        request.headers.cookie &&
        method !== 'GET' &&
        method !== 'HEAD' &&
        method !== 'OPTIONS' &&
        !request.headers.origin &&
        request.headers.host
      ) {
        request.headers.origin = 'http://' + request.headers.host;
      }
      next();
    });
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.get(DatabaseService).applySqliteMigrations();
  });

  afterEach(async () => {
    await app.close();
    rmSync(dbPath, { force: true });
    rmSync(`${dbPath}-wal`, { force: true });
    rmSync(`${dbPath}-shm`, { force: true });
    const restore = (k: string, v: string | undefined) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    };
    restore('NODE_ENV', previousNodeEnv);
    restore('DATABASE_URL', previousDatabaseUrl);
    restore('AUTH_ENCRYPTION_KEY', previousEncryptionKey);
    restore('ADMIN_SEED_PASSWORD', previousSeedPassword);
  });

  async function bootstrapAndLoginAdmin(): Promise<string> {
    await request(app.getHttpServer())
      .post('/v1/auth/admin/bootstrap')
      .send({ password: 'a-very-strong-admin-password', displayName: 'Admin' })
      .expect(201);

    const loginRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'admin@momken.com',
        password: 'a-very-strong-admin-password',
      })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies.find((c) =>
      c.startsWith('momken_auth_session='),
    );
    if (!sessionCookie) throw new Error('Missing admin session cookie');
    return sessionCookie.split(';')[0]!;
  }

  it('persists client consentPolicy, skips remembered consent until scope changes or grant is revoked, and supports first_party', async () => {
    const adminCookie = await bootstrapAndLoginAdmin();
    const { verifier, challenge } = createPkcePair();

    // Create a client with remember consent policy
    const createdRes = await request(app.getHttpServer())
      .post('/v1/admin/clients')
      .set('Cookie', adminCookie)
      .send({
        name: 'Workspace App',
        clientType: 'public',
        redirectUris: ['http://localhost:3000/oauth/callback'],
        allowedScopes: ['openid', 'profile', 'email'],
        consentPolicy: 'remember',
      })
      .expect(201);

    const clientId = createdRes.body.clientId as string;
    expect(createdRes.body.consentPolicy).toBe('remember');

    // Context before approval requires consent
    const beforeCtx = await request(app.getHttpServer())
      .get('/v1/oauth/authorize/context')
      .set('Cookie', adminCookie)
      .query({
        clientId,
        redirectUri: 'http://localhost:3000/oauth/callback',
        scope: 'openid profile',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    expect(beforeCtx.body.consentPolicy).toBe('remember');
    expect(beforeCtx.body.consentRequired).toBe(true);
    expect(beforeCtx.body.hasExistingConsent).toBe(false);

    // Approve and issue code + token family
    const approveRes = await request(app.getHttpServer())
      .post('/v1/oauth/authorize')
      .set('Cookie', adminCookie)
      .send({
        clientId,
        redirectUri: 'http://localhost:3000/oauth/callback',
        scope: 'openid profile',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .send({
        grantType: 'authorization_code',
        clientId,
        code: approveRes.body.code,
        redirectUri: 'http://localhost:3000/oauth/callback',
        codeVerifier: verifier,
      })
      .expect(200);

    // Context after approval skips consent for same scopes
    const afterCtx = await request(app.getHttpServer())
      .get('/v1/oauth/authorize/context')
      .set('Cookie', adminCookie)
      .query({
        clientId,
        redirectUri: 'http://localhost:3000/oauth/callback',
        scope: 'openid profile',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    expect(afterCtx.body.consentRequired).toBe(false);
    expect(afterCtx.body.hasExistingConsent).toBe(true);
    expect(afterCtx.body.newlyRequestedScopes).toEqual([]);

    // Requesting email scope triggers re-prompt
    const expandedCtx = await request(app.getHttpServer())
      .get('/v1/oauth/authorize/context')
      .set('Cookie', adminCookie)
      .query({
        clientId,
        redirectUri: 'http://localhost:3000/oauth/callback',
        scope: 'openid profile email',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    expect(expandedCtx.body.consentRequired).toBe(true);
    expect(expandedCtx.body.newlyRequestedScopes).toEqual(['email']);

    // Revoking via admin grants clears remembered consent
    const grantsRes = await request(app.getHttpServer())
      .get('/v1/admin/grants')
      .set('Cookie', adminCookie)
      .expect(200);
    const familyId = grantsRes.body.grants[0].id as string;

    await request(app.getHttpServer())
      .post(`/v1/admin/grants/${familyId}/revoke`)
      .set('Cookie', adminCookie)
      .expect(200);

    const revokedCtx = await request(app.getHttpServer())
      .get('/v1/oauth/authorize/context')
      .set('Cookie', adminCookie)
      .query({
        clientId,
        redirectUri: 'http://localhost:3000/oauth/callback',
        scope: 'openid profile',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    expect(revokedCtx.body.consentRequired).toBe(true);
    expect(revokedCtx.body.hasExistingConsent).toBe(false);

    // Update policy to first_party and verify consent is skipped
    await request(app.getHttpServer())
      .patch(`/v1/admin/clients/${clientId}`)
      .set('Cookie', adminCookie)
      .send({ consentPolicy: 'first_party' })
      .expect(200);

    const firstPartyCtx = await request(app.getHttpServer())
      .get('/v1/oauth/authorize/context')
      .set('Cookie', adminCookie)
      .query({
        clientId,
        redirectUri: 'http://localhost:3000/oauth/callback',
        scope: 'openid profile',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    expect(firstPartyCtx.body.consentPolicy).toBe('first_party');
    expect(firstPartyCtx.body.consentRequired).toBe(false);

    // Invalid policy rejected
    await request(app.getHttpServer())
      .patch(`/v1/admin/clients/${clientId}`)
      .set('Cookie', adminCookie)
      .send({ consentPolicy: 'invalid_mode' })
      .expect(400);
  });
});
