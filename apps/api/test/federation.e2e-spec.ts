import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { rmSync } from 'node:fs';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './../src/app.module.js';
import { DatabaseService } from './../src/database/database.service.js';
import {
  FEDERATION_OAUTH_CLIENT,
  type FederationOAuthClient,
  type FederationProfile,
} from './../src/federation/federation.tokens.js';

describe('Federation SSO API (e2e)', () => {
  let app: INestApplication<App>;
  let mockProfile: FederationProfile;
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousSeedPassword = process.env.ADMIN_SEED_PASSWORD;
  const previousAppUrl = process.env.APP_URL;

  const mockClient: FederationOAuthClient = {
    async exchangeCodeForProfile() {
      return mockProfile;
    },
  };

  beforeEach(async () => {
    rmSync('./.tmp/federation-e2e.sqlite', { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/federation-e2e.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 19).toString('base64');
    process.env.APP_URL = 'https://auth.example.com';
    delete process.env.ADMIN_SEED_PASSWORD;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    mockProfile = {
      providerUserId: 'google-e2e-1',
      email: 'sso-user@example.com',
      emailVerified: true,
      displayName: 'SSO User',
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FEDERATION_OAUTH_CLIENT)
      .useValue(mockClient)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    // Browser-originated cookie mutations carry Origin; emulate that in E2E
    // requests; explicit missing-Origin rejection remains covered by guard tests.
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
    rmSync('./.tmp/federation-e2e.sqlite', { force: true });
    rmSync('./.tmp/federation-e2e.sqlite-wal', { force: true });
    rmSync('./.tmp/federation-e2e.sqlite-shm', { force: true });
    const restore = (k: string, v: string | undefined) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    };
    restore('NODE_ENV', previousNodeEnv);
    restore('DATABASE_URL', previousDatabaseUrl);
    restore('AUTH_ENCRYPTION_KEY', previousEncryptionKey);
    restore('ADMIN_SEED_PASSWORD', previousSeedPassword);
    restore('APP_URL', previousAppUrl);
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
    if (!sessionCookie) throw new Error('Missing session cookie');
    return sessionCookie.split(';')[0]!;
  }

  it('requires admin auth for provider management, masks secrets, and completes SSO login + unlink lifecycle', async () => {
    // Public discovery starts empty
    await request(app.getHttpServer())
      .get('/v1/auth/sso/providers')
      .expect(200)
      .expect({ providers: [] });

    // Unauthenticated admin endpoint rejected
    await request(app.getHttpServer())
      .get('/v1/admin/federation/providers')
      .expect(401);

    const adminCookie = await bootstrapAndLoginAdmin();

    // Configure Google via admin API
    const patchRes = await request(app.getHttpServer())
      .patch('/v1/admin/federation/providers/google')
      .set('Cookie', adminCookie)
      .send({
        enabled: true,
        clientId: 'google-e2e-client-id',
        clientSecret: 'google-e2e-secret-value',
        allowedDomains: ['example.com'],
      })
      .expect(200);

    expect(patchRes.body.enabled).toBe(true);
    expect(patchRes.body.configured).toBe(true);
    expect(patchRes.body.hasSecret).toBe(true);
    expect(JSON.stringify(patchRes.body)).not.toContain(
      'google-e2e-secret-value',
    );

    // Public discovery now lists google without exposing clientId
    const publicRes = await request(app.getHttpServer())
      .get('/v1/auth/sso/providers')
      .expect(200);
    expect(publicRes.body).toEqual({
      providers: [{ provider: 'google', enabled: true }],
    });

    // Initiate authorization URL and capture unpartitioned oauth_state_nonce cookie
    const urlRes = await request(app.getHttpServer())
      .get('/v1/auth/sso/google/url')
      .expect(200);

    const setCookies = urlRes.headers['set-cookie'] as unknown as string[];
    const stateCookie = setCookies.find((c) =>
      c.startsWith('oauth_state_nonce='),
    );
    expect(stateCookie).toBeTruthy();
    expect(stateCookie).not.toContain('Partitioned');
    const cookieNonce = decodeURIComponent(
      stateCookie!.split(';')[0]!.split('=')[1]!,
    );
    const state = new URL(urlRes.body.url).searchParams.get('state')!;

    // Exchange callback
    const cbRes = await request(app.getHttpServer())
      .post('/v1/auth/sso/callback')
      .send({ code: 'auth-code-123', state, cookieNonce })
      .expect(200);

    expect(cbRes.body.ok).toBe(true);
    expect(cbRes.body.intent).toBe('login');
    expect(cbRes.body.provider).toBe('google');
    expect(cbRes.body.sessionToken).toBeTruthy();

    const ssoCookie = `momken_auth_session=${cbRes.body.sessionToken}`;

    // SSO user can list linked identities
    const idsRes = await request(app.getHttpServer())
      .get('/v1/auth/identities')
      .set('Cookie', ssoCookie)
      .expect(200);
    expect(idsRes.body.identities).toHaveLength(1);
    expect(idsRes.body.identities[0].provider).toBe('google');

    // SSO-only user cannot unlink their last sign-in method
    await request(app.getHttpServer())
      .delete('/v1/auth/identities/google')
      .set('Cookie', ssoCookie)
      .expect(409);

    // Non-admin SSO user cannot access admin federation endpoints
    await request(app.getHttpServer())
      .get('/v1/admin/federation/providers')
      .set('Cookie', ssoCookie)
      .expect(403);

    // Admin can inspect diagnostics and mint a live test-link URL
    const diagRes = await request(app.getHttpServer())
      .get('/v1/admin/federation/providers/google/diagnostics')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(diagRes.body.provider).toBe('google');
    expect(diagRes.body.configured).toBe(true);
    expect(diagRes.body.linkedPrincipalCount).toBe(1);
    expect(diagRes.body.previewAuthorizeUrl).toContain('google-e2e-client-id');

    const testUrlRes = await request(app.getHttpServer())
      .post('/v1/admin/federation/providers/google/test-url')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(testUrlRes.body.url).toContain('accounts.google.com');

    // Admin sees linked externalIdentities in principal detail and enforces lockout guard on unlink
    const principalsRes = await request(app.getHttpServer())
      .get('/v1/admin/principals')
      .set('Cookie', adminCookie)
      .expect(200);
    const ssoPrincipal = (
      principalsRes.body.principals as Array<{ id: string; email: string | null }>
    ).find((p) => p.email === 'sso-user@example.com');
    expect(ssoPrincipal).toBeTruthy();

    const detailRes = await request(app.getHttpServer())
      .get(`/v1/admin/principals/${ssoPrincipal!.id}`)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(detailRes.body.externalIdentities).toHaveLength(1);
    expect(detailRes.body.externalIdentities[0].provider).toBe('google');

    await request(app.getHttpServer())
      .delete(`/v1/admin/principals/${ssoPrincipal!.id}/identities/google`)
      .set('Cookie', adminCookie)
      .expect(409);

    // SSO-only user sees hasPassword=false and can verify via SSO step-up to begin passkey enrollment without a password
    const statusBefore = await request(app.getHttpServer())
      .get('/v1/auth/step-up/status')
      .set('Cookie', ssoCookie)
      .expect(200);
    expect(statusBefore.body.hasPassword).toBe(false);
    expect(statusBefore.body.linkedProviders).toEqual(['google']);
    expect(statusBefore.body.stepUpValidUntil).toBeNull();

    await request(app.getHttpServer())
      .post('/v1/auth/passkeys/registration/options')
      .set('Cookie', ssoCookie)
      .send({})
      .expect(401);

    const stepUpUrlRes = await request(app.getHttpServer())
      .post('/v1/auth/sso/google/step-up/url')
      .set('Cookie', ssoCookie)
      .expect(200);
    const stepUpSetCookies = stepUpUrlRes.headers['set-cookie'] as unknown as string[];
    const stepUpStateCookie = stepUpSetCookies.find((c) =>
      c.startsWith('oauth_state_nonce='),
    );
    const stepUpCookieNonce = decodeURIComponent(
      stepUpStateCookie!.split(';')[0]!.split('=')[1]!,
    );
    const stepUpState = new URL(stepUpUrlRes.body.url).searchParams.get('state')!;

    const stepUpCb = await request(app.getHttpServer())
      .post('/v1/auth/sso/callback')
      .send({
        code: 'step-up-code-1',
        state: stepUpState,
        cookieNonce: stepUpCookieNonce,
      })
      .expect(200);
    expect(stepUpCb.body.intent).toBe('step_up');
    expect(stepUpCb.body.stepUpValidUntil).toBeTruthy();

    const statusAfter = await request(app.getHttpServer())
      .get('/v1/auth/step-up/status')
      .set('Cookie', ssoCookie)
      .expect(200);
    expect(statusAfter.body.stepUpValidUntil).toBeTruthy();

    const passkeyOpts = await request(app.getHttpServer())
      .post('/v1/auth/passkeys/registration/options')
      .set('Cookie', ssoCookie)
      .send({})
      .expect(200);
    expect(passkeyOpts.body.challengeId).toBeTruthy();
    expect(passkeyOpts.body.options.challenge).toBeTruthy();
  });
});
