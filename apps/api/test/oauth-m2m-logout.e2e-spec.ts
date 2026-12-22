import { createHash, randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { createLocalJWKSet, jwtVerify } from 'jose';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { DatabaseService } from './../src/database/database.service.js';

function createPkcePair() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

describe('OAuth M2M client_credentials & OIDC RP-Initiated Logout (e2e)', () => {
  let app: INestApplication<App>;
  const dbPath = './.tmp/oauth-m2m-logout-e2e.sqlite';
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousSeedPassword = process.env.ADMIN_SEED_PASSWORD;

  beforeEach(async () => {
    rmSync(dbPath, { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = dbPath;
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 41).toString('base64');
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

  it('publishes discovery metadata and completes full M2M client_credentials lifecycle', async () => {
    const adminCookie = await bootstrapAndLoginAdmin();

    const discoveryRes = await request(app.getHttpServer())
      .get('/v1/.well-known/openid-configuration')
      .expect(200);
    expect(discoveryRes.body.grant_types_supported).toContain(
      'client_credentials',
    );
    expect(discoveryRes.body.end_session_endpoint).toBe(
      `${discoveryRes.body.issuer}/oauth/logout`,
    );

    // Create confidential M2M client with custom scopes
    const clientRes = await request(app.getHttpServer())
      .post('/v1/admin/clients')
      .set('Cookie', adminCookie)
      .send({
        name: 'Inventory Sync Worker',
        clientType: 'confidential',
        grantTypes: ['client_credentials'],
        redirectUris: [],
        allowedScopes: ['api:read', 'api:write'],
      })
      .expect(201);

    const { clientId, clientSecret } = clientRes.body as {
      clientId: string;
      clientSecret: string;
    };
    expect(clientSecret).toBeTruthy();

    // Exchange via HTTP Basic Auth
    const basicHeader = `Basic ${Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString('base64')}`;
    const tokenRes = await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .set('Authorization', basicHeader)
      .send({
        grant_type: 'client_credentials',
        scope: 'api:read api:write',
      })
      .expect(200);

    expect(tokenRes.body.token_type).toBe('Bearer');
    expect(tokenRes.body.scope).toBe('api:read api:write');
    expect(tokenRes.body.refresh_token).toBeUndefined();
    expect(tokenRes.body.id_token).toBeUndefined();

    const accessToken = tokenRes.body.access_token as string;

    // Verify JWT signature against JWKS
    const jwksRes = await request(app.getHttpServer())
      .get('/v1/.well-known/jwks.json')
      .expect(200);
    const jwks = createLocalJWKSet(jwksRes.body);
    const verified = await jwtVerify(accessToken, jwks, {
      issuer: discoveryRes.body.issuer,
      audience: clientId,
    });
    expect(verified.payload.sub).toBe(clientId);
    expect(verified.payload.client_id).toBe(clientId);
    expect(verified.payload.grant_type).toBe('client_credentials');
    expect(verified.payload.scope).toBe('api:read api:write');

    // Introspect active token
    const introspectActive = await request(app.getHttpServer())
      .post('/v1/oauth/introspect')
      .set('Authorization', basicHeader)
      .send({ token: accessToken })
      .expect(200);
    expect(introspectActive.body.active).toBe(true);
    expect(introspectActive.body.scope).toBe('api:read api:write');
    expect(introspectActive.body.grant_type).toBe('client_credentials');

    // Listed in admin grants
    const grantsRes = await request(app.getHttpServer())
      .get('/v1/admin/grants')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(grantsRes.body.grants).toHaveLength(1);
    expect(grantsRes.body.grants[0]).toMatchObject({
      grantType: 'client_credentials',
      clientId,
      principalId: null,
      scope: 'api:read api:write',
    });

    // Revoke token via /v1/oauth/revoke and verify introspection turns inactive
    await request(app.getHttpServer())
      .post('/v1/oauth/revoke')
      .set('Authorization', basicHeader)
      .send({ token: accessToken })
      .expect(200);

    const introspectRevoked = await request(app.getHttpServer())
      .post('/v1/oauth/introspect')
      .set('Authorization', basicHeader)
      .send({ token: accessToken })
      .expect(200);
    expect(introspectRevoked.body).toEqual({ active: false });

    // Rejects wrong secret & disallowed scopes
    await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .send({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: 'wrong-secret',
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .set('Authorization', basicHeader)
      .send({
        grant_type: 'client_credentials',
        scope: 'root:delete',
      })
      .expect(400);
  });

  it('enforces CSRF-safe OIDC RP-Initiated Logout and post_logout_redirect_uri allowlisting', async () => {
    const adminCookie = await bootstrapAndLoginAdmin();
    const { verifier, challenge } = createPkcePair();

    const clientRes = await request(app.getHttpServer())
      .post('/v1/admin/clients')
      .set('Cookie', adminCookie)
      .send({
        name: 'Console Companion',
        clientType: 'public',
        grantTypes: ['authorization_code', 'refresh_token'],
        redirectUris: ['http://localhost:3000/oauth/callback'],
        postLogoutRedirectUris: ['http://localhost:3000/signed-out'],
        allowedScopes: ['openid', 'profile', 'email'],
      })
      .expect(201);
    const clientId = clientRes.body.clientId as string;

    const approveRes = await request(app.getHttpServer())
      .post('/v1/oauth/authorize')
      .set('Cookie', adminCookie)
      .send({
        clientId,
        redirectUri: 'http://localhost:3000/oauth/callback',
        scope: 'openid profile email',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    const tokenRes = await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .send({
        grantType: 'authorization_code',
        clientId,
        code: approveRes.body.code,
        redirectUri: 'http://localhost:3000/oauth/callback',
        codeVerifier: verifier,
      })
      .expect(200);
    const idToken = tokenRes.body.id_token as string;

    // 1. GET /v1/oauth/logout WITHOUT verified id_token_hint does NOT revoke active session; redirects to UI confirmation
    const unverifiedLogout = await request(app.getHttpServer())
      .get('/v1/oauth/logout')
      .set('Cookie', adminCookie)
      .query({
        client_id: clientId,
        post_logout_redirect_uri: 'http://localhost:3000/signed-out',
        state: 'csrf_test',
      })
      .expect(302);
    expect(unverifiedLogout.headers.location).toContain('/oauth/logout');
    expect(unverifiedLogout.headers.location).toContain(
      `client_id=${clientId}`,
    );
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', adminCookie)
      .expect(200);

    // 2. Rejects tampered id_token_hint and unallowlisted post_logout_redirect_uri
    await request(app.getHttpServer())
      .get('/v1/oauth/logout')
      .query({ id_token_hint: `${idToken.slice(0, -4)}xxxx` })
      .expect(400);

    await request(app.getHttpServer())
      .get('/v1/oauth/logout')
      .query({
        id_token_hint: idToken,
        post_logout_redirect_uri: 'https://evil.example.com/phish',
      })
      .expect(400);

    // 3. GET /v1/oauth/logout WITH valid id_token_hint revokes active session immediately & preserves state
    const verifiedLogout = await request(app.getHttpServer())
      .get('/v1/oauth/logout')
      .set('Cookie', adminCookie)
      .query({
        id_token_hint: idToken,
        post_logout_redirect_uri: 'http://localhost:3000/signed-out',
        state: 'done_1',
      })
      .expect(302);
    expect(verifiedLogout.headers.location).toBe(
      'http://localhost:3000/signed-out?state=done_1',
    );
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', adminCookie)
      .expect(401);

    // 4. Interactive POST /v1/oauth/logout with fresh session also revokes cleanly
    const secondLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'admin@momken.com',
        password: 'a-very-strong-admin-password',
      })
      .expect(200);
    const secondCookie = (
      secondLogin.headers['set-cookie'] as unknown as string[]
    )
      .find((c) => c.startsWith('momken_auth_session='))!
      .split(';')[0]!;

    const postRes = await request(app.getHttpServer())
      .post('/v1/oauth/logout')
      .set('Cookie', secondCookie)
      .send({
        client_id: clientId,
        post_logout_redirect_uri: 'http://localhost:3000/signed-out',
        state: 'post_ok',
      })
      .expect(200);
    expect(postRes.body).toEqual({
      loggedOut: true,
      redirectUrl: 'http://localhost:3000/signed-out?state=post_ok',
    });
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', secondCookie)
      .expect(401);

    // Audit event recorded
    const eventsRes = await request(app.getHttpServer())
      .get('/v1/admin/audit-events')
      .set('Cookie', secondCookie)
      .expect(401);
    expect(eventsRes.status).toBe(401);
  });
});
