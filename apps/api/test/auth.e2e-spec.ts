import { createHash } from 'node:crypto';
import { createLocalJWKSet, jwtVerify } from 'jose';
import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { rmSync } from 'node:fs';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './../src/app.module.js';
import { DatabaseService } from './../src/database/database.service.js';
import { AUTH_MAILER } from './../src/auth/auth.tokens.js';
import type { OutgoingEmail } from './../src/auth/email.service.js';
import { generateTotp } from './../src/auth/totp.js';

class FakeMailer {
  readonly messages: OutgoingEmail[] = [];
  async send(message: OutgoingEmail): Promise<void> {
    this.messages.push(message);
  }
}

describe('Authentication API (e2e)', () => {
  let app: INestApplication<App>;
  let mailer: FakeMailer;
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousSeedPassword = process.env.ADMIN_SEED_PASSWORD;
  const previousWebAuthnRpId = process.env.WEBAUTHN_RP_ID;
  const previousWebAuthnOrigin = process.env.WEBAUTHN_ORIGIN;

  beforeEach(async () => {
    rmSync('./.tmp/auth-api-e2e.sqlite', { force: true });
    rmSync('./.tmp/auth-api-e2e.sqlite-wal', { force: true });
    rmSync('./.tmp/auth-api-e2e.sqlite-shm', { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/auth-api-e2e.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 13).toString('base64');
    delete process.env.ADMIN_SEED_PASSWORD;
    process.env.WEBAUTHN_RP_ID = 'localhost';
    process.env.WEBAUTHN_ORIGIN = 'http://localhost:3000';
    mailer = new FakeMailer();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_MAILER)
      .useValue(mailer)
      .compile();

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
        request.headers.origin = `http://${request.headers.host}`;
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
    const database = app.get(DatabaseService);
    await database.applySqliteMigrations();
  });

  afterEach(async () => {
    await app.close();
    rmSync('./.tmp', { recursive: true, force: true });
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousEncryptionKey === undefined)
      delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = previousEncryptionKey;
    if (previousSeedPassword === undefined)
      delete process.env.ADMIN_SEED_PASSWORD;
    else process.env.ADMIN_SEED_PASSWORD = previousSeedPassword;
    if (previousWebAuthnRpId === undefined) delete process.env.WEBAUTHN_RP_ID;
    else process.env.WEBAUTHN_RP_ID = previousWebAuthnRpId;
    if (previousWebAuthnOrigin === undefined)
      delete process.env.WEBAUTHN_ORIGIN;
    else process.env.WEBAUTHN_ORIGIN = previousWebAuthnOrigin;
  });

  it('registers, verifies, signs in with an HttpOnly cookie, and logs out', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'user@example.com',
        password: 'a sufficiently long password',
        displayName: 'Example',
      })
      .expect(202)
      .expect({ accepted: true });

    const verificationUrl =
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0];
    const verificationToken = new URL(verificationUrl).searchParams.get(
      'token',
    );
    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200)
      .expect({ verified: true });

    const login = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'user@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    expect(login.body.authenticated).toBe(true);
    const setCookie = login.headers['set-cookie'];
    const cookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');

    const me = await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', cookie!.split(';')[0]!)
      .expect(200);
    expect(me.body.principalId).toBeTruthy();

    await request(app.getHttpServer())
      .get('/v1/auth/passkeys')
      .set('Cookie', cookie!.split(';')[0]!)
      .expect(200)
      .expect([]);

    const passkeyRegistration = await request(app.getHttpServer())
      .post('/v1/auth/passkeys/registration/options')
      .set('Cookie', cookie!.split(';')[0]!)
      .send({ currentPassword: 'a sufficiently long password' })
      .expect(200);
    expect(passkeyRegistration.body.options.challenge).toBeTruthy();
    expect(passkeyRegistration.body.challengeId).toBeTruthy();
    expect(
      passkeyRegistration.body.options.authenticatorSelection.userVerification,
    ).toBe('required');
    expect(passkeyRegistration.body.options.rp.id).toBe('localhost');

    const passkeyAuthentication = await request(app.getHttpServer())
      .post('/v1/auth/passkeys/authentication/options')
      .expect(200);
    expect(passkeyAuthentication.body.options.challenge).toBeTruthy();
    expect(passkeyAuthentication.body.challengeId).toBeTruthy();
    expect(passkeyAuthentication.body.options.userVerification).toBe(
      'required',
    );

    await request(app.getHttpServer())
      .post('/v1/auth/logout')
      .set('Cookie', cookie!.split(';')[0]!)
      .expect(204);

    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', cookie!.split(';')[0]!)
      .expect(401);

    const httpsLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({
        email: 'user@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    const httpsCookie = (
      Array.isArray(httpsLogin.headers['set-cookie'])
        ? httpsLogin.headers['set-cookie'][0]
        : httpsLogin.headers['set-cookie']
    )!;
    expect(httpsCookie).toContain('HttpOnly');
    expect(httpsCookie).toContain('Secure');
    expect(httpsCookie).toContain('Partitioned');
    expect(httpsCookie).toContain('SameSite=None');
  });

  it('enrolls TOTP and requires a second factor before issuing the next session', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'mfa@example.com',
        password: 'a sufficiently long password',
      })
      .expect(202);
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\S+/)![0],
    ).searchParams.get('token');
    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);
    const initialLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'mfa@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    const initialSetCookie = initialLogin.headers['set-cookie'];
    const initialCookie = Array.isArray(initialSetCookie)
      ? initialSetCookie[0]
      : initialSetCookie;
    const cookieHeader = initialCookie!.split(';')[0]!;

    await request(app.getHttpServer())
      .get('/v1/auth/mfa/totp/status')
      .set('Cookie', cookieHeader)
      .expect(200)
      .expect({ enabled: false, recoveryCodesRemaining: 0 });

    await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/enroll')
      .set('Cookie', cookieHeader)
      .send({ currentPassword: 'not-the-current-password' })
      .expect(401);

    const enrollment = await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/enroll')
      .set('Cookie', cookieHeader)
      .send({ currentPassword: 'a sufficiently long password' })
      .expect(200);
    expect(enrollment.body.otpauthUrl).toContain('otpauth://totp/');
    const currentStepStart = Math.floor(Date.now() / 30_000) * 30_000;
    const enrollmentCode = generateTotp(
      enrollment.body.secret,
      currentStepStart - 30_000,
    );
    const confirmation = await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/confirm')
      .set('Cookie', cookieHeader)
      .send({ code: enrollmentCode })
      .expect(200);
    expect(confirmation.body.enabled).toBe(true);
    expect(confirmation.body.recoveryCodes).toHaveLength(10);
    await request(app.getHttpServer())
      .get('/v1/auth/mfa/totp/status')
      .set('Cookie', cookieHeader)
      .expect(200)
      .expect({ enabled: true, recoveryCodesRemaining: 10 });

    const secondLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'mfa@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    expect(secondLogin.body.mfaRequired).toBe(true);
    expect(secondLogin.headers['set-cookie']).toBeUndefined();
    const challenge = await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/challenge')
      .send({
        challengeToken: secondLogin.body.challengeToken,
        code: generateTotp(enrollment.body.secret),
      })
      .expect(200);
    expect(challenge.body.authenticated).toBe(true);
    const secondSetCookie = challenge.headers['set-cookie'];
    const secondCookie = Array.isArray(secondSetCookie)
      ? secondSetCookie[0]
      : secondSetCookie;
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', secondCookie!.split(';')[0]!)
      .expect(200);
  });

  it('publishes a public-only JWKS document for OIDC verifiers', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/.well-known/jwks.json')
      .expect(200);
    expect(response.headers['content-type']).toContain(
      'application/jwk-set+json',
    );
    expect(response.headers['cache-control']).toContain('max-age=300');
    expect(response.body.keys).toHaveLength(1);
    expect(response.body.keys[0]).toMatchObject({
      kty: 'RSA',
      alg: 'RS256',
      use: 'sig',
    });
    expect(response.body.keys[0]).not.toHaveProperty('d');
  });

  it('rejects weak passwords and unknown DTO properties', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({ email: 'user@example.com', password: 'weak', unexpected: true })
      .expect(400);
  });

  it('lists and revokes user sessions and manages TOTP disablement & recovery codes', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'sessions@example.com',
        password: 'a sufficiently long password',
      })
      .expect(202);
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token');
    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);

    const login1 = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'sessions@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    const cookie1 = (
      Array.isArray(login1.headers['set-cookie'])
        ? login1.headers['set-cookie'][0]
        : login1.headers['set-cookie']
    )!.split(';')[0]!;

    const login2 = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'sessions@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    const cookie2 = (
      Array.isArray(login2.headers['set-cookie'])
        ? login2.headers['set-cookie'][0]
        : login2.headers['set-cookie']
    )!.split(';')[0]!;

    const list = await request(app.getHttpServer())
      .get('/v1/auth/sessions')
      .set('Cookie', cookie1)
      .expect(200);
    expect(list.body.sessions).toHaveLength(2);
    const otherSession = list.body.sessions.find(
      (s: { current: boolean }) => !s.current,
    );
    await request(app.getHttpServer())
      .post(`/v1/auth/sessions/${otherSession.id}/revoke`)
      .set('Cookie', cookie1)
      .expect(200);
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', cookie2)
      .expect(401);

    const enroll = await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/enroll')
      .set('Cookie', cookie1)
      .send({ currentPassword: 'a sufficiently long password' })
      .expect(200);
    await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/confirm')
      .set('Cookie', cookie1)
      .send({
        code: generateTotp(enroll.body.secret),
      })
      .expect(200);

    const regen = await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/recovery-codes/regenerate')
      .set('Cookie', cookie1)
      .send({ currentPassword: 'a sufficiently long password' })
      .expect(200);
    expect(regen.body.recoveryCodes).toHaveLength(10);

    await request(app.getHttpServer())
      .post('/v1/auth/mfa/totp/disable')
      .set('Cookie', cookie1)
      .send({
        currentPassword: 'a sufficiently long password',
        recoveryCode: regen.body.recoveryCodes[0],
      })
      .expect(200)
      .expect({ disabled: true });
    await request(app.getHttpServer())
      .get('/v1/auth/mfa/totp/status')
      .set('Cookie', cookie1)
      .expect(200)
      .expect({ enabled: false, recoveryCodesRemaining: 0 });
  });

  it('bootstraps admin@momken.com, enforces admin RBAC, and executes OIDC Authorization Code + PKCE with refresh rotation', async () => {
    await request(app.getHttpServer())
      .get('/v1/auth/admin/bootstrap')
      .expect(200)
      .expect({ bootstrapRequired: true, adminEmail: 'admin@momken.com' });

    await request(app.getHttpServer())
      .post('/v1/auth/admin/bootstrap')
      .send({ password: 'admin-super-secret-password' })
      .expect(201)
      .expect({ bootstrapped: true, email: 'admin@momken.com' });

    const adminLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'admin@momken.com',
        password: 'admin-super-secret-password',
      })
      .expect(200);
    const adminCookie = (
      Array.isArray(adminLogin.headers['set-cookie'])
        ? adminLogin.headers['set-cookie'][0]
        : adminLogin.headers['set-cookie']
    )!.split(';')[0]!;

    // Register normal user and verify non-admins are blocked from /v1/admin/*
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'member@example.com',
        password: 'member-super-secret-password',
        displayName: 'Member One',
      })
      .expect(202);
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token');
    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);
    const memberLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'member@example.com',
        password: 'member-super-secret-password',
      })
      .expect(200);
    const memberCookie = (
      Array.isArray(memberLogin.headers['set-cookie'])
        ? memberLogin.headers['set-cookie'][0]
        : memberLogin.headers['set-cookie']
    )!.split(';')[0]!;

    await request(app.getHttpServer())
      .get('/v1/admin/principals')
      .set('Cookie', memberCookie)
      .expect(403);

    // Reject wildcard redirect URIs
    await request(app.getHttpServer())
      .post('/v1/admin/clients')
      .set('Cookie', adminCookie)
      .send({
        name: 'Wildcard App',
        clientType: 'public',
        redirectUris: ['https://*.example.com/callback'],
      })
      .expect(400);

    // Register valid public PKCE client
    const clientRes = await request(app.getHttpServer())
      .post('/v1/admin/clients')
      .set('Cookie', adminCookie)
      .send({
        name: 'Console App',
        clientType: 'public',
        redirectUris: ['http://localhost:3001/callback'],
        allowedScopes: ['openid', 'profile', 'email', 'offline_access'],
      })
      .expect(201);
    const clientId = clientRes.body.clientId as string;

    const discovery = await request(app.getHttpServer())
      .get('/v1/.well-known/openid-configuration')
      .expect(200);
    expect(discovery.body.code_challenge_methods_supported).toContain('S256');

    const verifier = 'a-very-long-pkce-code-verifier-with-43-plus-characters';
    const challenge = createHash('sha256').update(verifier).digest('base64url');

    const authz = await request(app.getHttpServer())
      .post('/v1/oauth/authorize')
      .set('Cookie', memberCookie)
      .send({
        clientId,
        redirectUri: 'http://localhost:3001/callback',
        scope: 'openid profile email offline_access',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
        state: 'state-123',
        nonce: 'nonce-456',
      })
      .expect(200);

    const tokenRes = await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .send({
        grantType: 'authorization_code',
        clientId,
        code: authz.body.code,
        redirectUri: 'http://localhost:3001/callback',
        codeVerifier: verifier,
      })
      .expect(200);
    expect(tokenRes.body.access_token).toBeTruthy();
    expect(tokenRes.body.refresh_token).toBeTruthy();

    const jwksRes = await request(app.getHttpServer())
      .get('/v1/.well-known/jwks.json')
      .expect(200);
    const verifiedId = await jwtVerify(
      tokenRes.body.id_token,
      createLocalJWKSet(jwksRes.body),
      {
        issuer: 'http://localhost:3000/v1',
        audience: clientId,
      },
    );
    expect(verifiedId.payload.email).toBe('member@example.com');
    expect(verifiedId.payload.nonce).toBe('nonce-456');

    await request(app.getHttpServer())
      .get('/v1/oauth/userinfo')
      .set('Authorization', `Bearer ${tokenRes.body.access_token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.email).toBe('member@example.com');
        expect(res.body.name).toBe('Member One');
      });

    // Rotate refresh token once, then trigger reuse detection on replay
    const rotated = await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .send({
        grantType: 'refresh_token',
        clientId,
        refreshToken: tokenRes.body.refresh_token,
      })
      .expect(200);
    expect(rotated.body.refresh_token).not.toBe(tokenRes.body.refresh_token);

    await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .send({
        grantType: 'refresh_token',
        clientId,
        refreshToken: tokenRes.body.refresh_token,
      })
      .expect(401);

    // Rotated token is now revoked as part of family revocation
    await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .send({
        grantType: 'refresh_token',
        clientId,
        refreshToken: rotated.body.refresh_token,
      })
      .expect(401);

    // Admin provisions a principal, promotes/demotes role, and revokes a retiring signing key
    const createdPrincipal = await request(app.getHttpServer())
      .post('/v1/admin/principals')
      .set('Cookie', adminCookie)
      .send({
        email: 'operator@example.com',
        password: 'operator-super-secret-password',
        displayName: 'Operator',
        role: 'user',
      })
      .expect(201);
    expect(createdPrincipal.body.email).toBe('operator@example.com');

    await request(app.getHttpServer())
      .patch(`/v1/admin/principals/${createdPrincipal.body.id}/role`)
      .set('Cookie', adminCookie)
      .send({ role: 'admin' })
      .expect(200)
      .expect({ id: createdPrincipal.body.id, role: 'admin' });

    const beforeKeys = await request(app.getHttpServer())
      .get('/v1/admin/signing-keys')
      .set('Cookie', adminCookie)
      .expect(200);
    const firstKid = beforeKeys.body.keys[0].kid as string;

    await request(app.getHttpServer())
      .post('/v1/admin/signing-keys/rotate')
      .set('Cookie', adminCookie)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/v1/admin/signing-keys/${encodeURIComponent(firstKid)}/revoke`)
      .set('Cookie', adminCookie)
      .expect(200)
      .expect({ kid: firstKid, status: 'revoked' });

    // Confidential client creation, secret rotation, form-urlencoded OAuth exchange & RFC 7662 introspection
    const confClient = await request(app.getHttpServer())
      .post('/v1/admin/clients')
      .set('Cookie', adminCookie)
      .send({
        name: 'Confidential API Client',
        clientType: 'confidential',
        redirectUris: ['http://localhost:3002/callback'],
        allowedScopes: ['openid', 'profile', 'email', 'offline_access'],
      })
      .expect(201);
    const confClientId = confClient.body.clientId as string;

    const rotatedSecret = await request(app.getHttpServer())
      .post(`/v1/admin/clients/${confClientId}/rotate-secret`)
      .set('Cookie', adminCookie)
      .expect(200);
    const confSecret = rotatedSecret.body.clientSecret as string;
    expect(confSecret).toBeTruthy();

    await request(app.getHttpServer())
      .get('/v1/oauth/authorize/context')
      .query({
        clientId: confClientId,
        redirectUri: 'http://localhost:3002/callback',
        scope: 'openid profile email',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.clientName).toBe('Confidential API Client');
        expect(res.body.scopes).toEqual(['openid', 'profile', 'email']);
      });

    const confAuthz = await request(app.getHttpServer())
      .post('/v1/oauth/authorize')
      .set('Cookie', memberCookie)
      .send({
        clientId: confClientId,
        redirectUri: 'http://localhost:3002/callback',
        scope: 'openid profile email',
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
      })
      .expect(200);

    const formTokenRes = await request(app.getHttpServer())
      .post('/v1/oauth/token')
      .type('form')
      .send({
        grant_type: 'authorization_code',
        client_id: confClientId,
        client_secret: confSecret,
        code: confAuthz.body.code,
        redirect_uri: 'http://localhost:3002/callback',
        code_verifier: verifier,
      })
      .expect(200);
    expect(formTokenRes.body.access_token).toBeTruthy();

    const introspectActive = await request(app.getHttpServer())
      .post('/v1/oauth/introspect')
      .type('form')
      .send({
        token: formTokenRes.body.access_token,
        client_id: confClientId,
        client_secret: confSecret,
      })
      .expect(200);
    expect(introspectActive.body).toMatchObject({
      active: true,
      client_id: confClientId,
      scope: 'openid profile email',
    });

    // Token revocation requires client authentication and is scoped to its owner.
    await request(app.getHttpServer())
      .post('/v1/oauth/revoke')
      .send({ token: formTokenRes.body.access_token })
      .expect(401);

    await request(app.getHttpServer())
      .post('/v1/oauth/revoke')
      .send({ token: formTokenRes.body.access_token, clientId })
      .expect(200);

    const stillActive = await request(app.getHttpServer())
      .post('/v1/oauth/introspect')
      .set('Cookie', adminCookie)
      .send({ token: formTokenRes.body.access_token })
      .expect(200);
    expect(stillActive.body.active).toBe(true);

    await request(app.getHttpServer())
      .post('/v1/oauth/revoke')
      .type('form')
      .send({
        token: formTokenRes.body.access_token,
        client_id: confClientId,
        client_secret: confSecret,
      })
      .expect(200);

    const revokedByClient = await request(app.getHttpServer())
      .post('/v1/oauth/introspect')
      .set('Cookie', adminCookie)
      .send({ token: formTokenRes.body.access_token })
      .expect(200);
    expect(revokedByClient.body).toEqual({ active: false });

    // Admin inspects & revokes active OAuth grants
    const grantsList = await request(app.getHttpServer())
      .get('/v1/admin/grants')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(grantsList.body.grants.length).toBeGreaterThanOrEqual(2);
    const activeGrant = grantsList.body.grants.find(
      (g: { clientId: string; revokedAt: string | null }) =>
        g.clientId === confClientId && g.revokedAt === null,
    );
    expect(activeGrant).toBeTruthy();

    await request(app.getHttpServer())
      .post(`/v1/admin/grants/${activeGrant.id}/revoke`)
      .set('Cookie', adminCookie)
      .expect(200);

    const introspectRevoked = await request(app.getHttpServer())
      .post('/v1/oauth/introspect')
      .set('Cookie', adminCookie)
      .send({ token: formTokenRes.body.access_token })
      .expect(200);
    expect(introspectRevoked.body).toEqual({ active: false });

    // Admin principal inspection, email verify, and session revocation
    await request(app.getHttpServer())
      .get(`/v1/admin/principals/${createdPrincipal.body.id}`)
      .set('Cookie', adminCookie)
      .expect(200)
      .expect((res) => {
        expect(res.body.email).toBe('operator@example.com');
        expect(res.body.mfaEnabled).toBe(false);
      });

    await request(app.getHttpServer())
      .post(`/v1/admin/principals/${createdPrincipal.body.id}/revoke-sessions`)
      .set('Cookie', adminCookie)
      .expect(200)
      .expect({ revokedCount: 0 });
  });

  it('supports readiness checks, QR cross-device login, self-service profile/password updates, and per-account lockout', async () => {
    await request(app.getHttpServer())
      .get('/v1/ready')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('ready');
        expect(res.body.dialect).toBe('sqlite');
        expect(res.body.database).toBe('connected');
        expect(res.body.encryptionKeyConfigured).toBe(true);
      });

    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'qruser@example.com',
        password: 'qr-user-initial-password',
        displayName: 'QR User',
      })
      .expect(202);

    await request(app.getHttpServer())
      .post('/v1/auth/verify-email/resend')
      .send({ email: 'qruser@example.com' })
      .expect(202);

    const latestVerification = mailer.messages.at(-1)!;
    const verificationToken = new URL(
      latestVerification.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token');
    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);

    const primaryLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'qruser@example.com',
        password: 'qr-user-initial-password',
      })
      .expect(200);
    const mobileCookie = (
      Array.isArray(primaryLogin.headers['set-cookie'])
        ? primaryLogin.headers['set-cookie'][0]
        : primaryLogin.headers['set-cookie']
    )!.split(';')[0]!;

    // Desktop creates QR session and polls while pending
    const qrCreate = await request(app.getHttpServer())
      .post('/v1/auth/qr/create')
      .set('User-Agent', 'DesktopBrowser/1.0')
      .expect(201);
    expect(qrCreate.body.approveUrl).toContain('/qr-approve?code=');

    await request(app.getHttpServer())
      .post('/v1/auth/qr/poll')
      .send({
        qrSessionId: qrCreate.body.qrSessionId,
        pollSecret: qrCreate.body.pollSecret,
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('pending');
      });

    // Mobile device inspects and approves QR session
    await request(app.getHttpServer())
      .get('/v1/auth/qr/inspect')
      .query({ code: qrCreate.body.code })
      .set('Cookie', mobileCookie)
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('pending');
        expect(res.body.userAgent).toBe('DesktopBrowser/1.0');
      });

    await request(app.getHttpServer())
      .post('/v1/auth/qr/approve')
      .set('Cookie', mobileCookie)
      .send({ code: qrCreate.body.code })
      .expect(200)
      .expect({ approved: true });

    const qrPollSuccess = await request(app.getHttpServer())
      .post('/v1/auth/qr/poll')
      .send({
        qrSessionId: qrCreate.body.qrSessionId,
        pollSecret: qrCreate.body.pollSecret,
      })
      .expect(200);
    expect(qrPollSuccess.body.status).toBe('authenticated');
    const desktopCookie = (
      Array.isArray(qrPollSuccess.headers['set-cookie'])
        ? qrPollSuccess.headers['set-cookie'][0]
        : qrPollSuccess.headers['set-cookie']
    )!.split(';')[0]!;

    // Update profile & change password on desktop session; mobile session gets revoked
    await request(app.getHttpServer())
      .patch('/v1/auth/me')
      .set('Cookie', desktopCookie)
      .send({ displayName: 'Updated QR User' })
      .expect(200)
      .expect((res) => {
        expect(res.body.displayName).toBe('Updated QR User');
      });

    await request(app.getHttpServer())
      .post('/v1/auth/change-password')
      .set('Cookie', desktopCookie)
      .send({
        currentPassword: 'qr-user-initial-password',
        newPassword: 'qr-user-rotated-password',
      })
      .expect(200)
      .expect({ changed: true });

    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', mobileCookie)
      .expect(401);

    // Per-account brute-force lockout triggers 429 after 10 recent consecutive failures
    const me = await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', desktopCookie)
      .expect(200);
    const database = app.get(DatabaseService);
    const now = Date.now();
    for (let i = 0; i < 10; i++) {
      await database.query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          `lockout-test-${i}`,
          me.body.principalId,
          'auth.login',
          'failure',
          '{}',
          now + i,
        ],
      );
    }

    await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'qruser@example.com',
        password: 'qr-user-rotated-password',
      })
      .expect(429);
  });

  it('globally signs out every session and clears the current browser cookie', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'global-signout-e2e@example.com',
        password: 'a sufficiently long password',
      })
      .expect(202);
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token');
    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);

    const first = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'global-signout-e2e@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    const second = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'global-signout-e2e@example.com',
        password: 'a sufficiently long password',
      })
      .expect(200);
    const cookie1 = (
      Array.isArray(first.headers['set-cookie'])
        ? first.headers['set-cookie'][0]
        : first.headers['set-cookie']
    )!.split(';')[0]!;
    const cookie2 = (
      Array.isArray(second.headers['set-cookie'])
        ? second.headers['set-cookie'][0]
        : second.headers['set-cookie']
    )!.split(';')[0]!;

    const revoked = await request(app.getHttpServer())
      .post('/v1/auth/sessions/revoke-all')
      .set('Cookie', cookie1)
      .expect(200);
    expect(revoked.body).toMatchObject({ revoked: true, revokedCount: 2 });
    expect(revoked.headers['set-cookie']).toBeDefined();
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', cookie1)
      .expect(401);
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', cookie2)
      .expect(401);
  });

  it('configures session and password policies via admin API and enforces them at runtime', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/admin/bootstrap')
      .send({ password: 'admin-super-secret-password' })
      .expect(201);

    const adminLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'admin@momken.com',
        password: 'admin-super-secret-password',
      })
      .expect(200);
    const adminCookie = (
      Array.isArray(adminLogin.headers['set-cookie'])
        ? adminLogin.headers['set-cookie'][0]
        : adminLogin.headers['set-cookie']
    )!.split(';')[0]!;

    // Update policy: 8+ chars with uppercase+number, unique/consecutive/user/common/history/expiration tuning, max 2 concurrent sessions
    const updated = await request(app.getHttpServer())
      .patch('/v1/admin/security-policy')
      .set('Cookie', adminCookie)
      .send({
        passwordMinLength: 8,
        passwordRequireUppercase: true,
        passwordRequireNumber: true,
        passwordMinUniqueChars: 6,
        passwordMaxConsecutiveChars: 2,
        passwordDisallowUserInfo: true,
        passwordDisallowCommon: true,
        passwordMaxAgeDays: 90,
        passwordMinAgeHours: 0,
        passwordHistoryCount: 3,
        passwordResetTtlMs: 900_000,
        emailVerificationTtlMs: 7_200_000,
        maxConcurrentSessions: 2,
        sessionAbsoluteTtlMs: 3_600_000,
        sessionIdleTimeoutMs: 600_000,
        stepUpTtlMs: 120_000,
      })
      .expect(200);

    expect(updated.body).toMatchObject({
      passwordMinLength: 8,
      passwordRequireUppercase: true,
      passwordRequireNumber: true,
      passwordMinUniqueChars: 6,
      passwordMaxConsecutiveChars: 2,
      passwordDisallowUserInfo: true,
      passwordDisallowCommon: true,
      passwordMaxAgeDays: 90,
      passwordMinAgeHours: 0,
      passwordHistoryCount: 3,
      passwordResetTtlMs: 900_000,
      emailVerificationTtlMs: 7_200_000,
      maxConcurrentSessions: 2,
      sessionAbsoluteTtlMs: 3_600_000,
      sessionIdleTimeoutMs: 600_000,
      stepUpTtlMs: 120_000,
    });

    // Public password-policy endpoint reflects updated password policy without leaking session/token TTLs
    await request(app.getHttpServer())
      .get('/v1/auth/password-policy')
      .expect(200)
      .expect({
        passwordMinLength: 8,
        passwordRequireUppercase: true,
        passwordRequireLowercase: false,
        passwordRequireNumber: true,
        passwordRequireSymbol: false,
        passwordMinUniqueChars: 6,
        passwordMaxConsecutiveChars: 2,
        passwordDisallowUserInfo: true,
        passwordDisallowCommon: true,
        passwordMaxAgeDays: 90,
        passwordMinAgeHours: 0,
        passwordHistoryCount: 3,
      });

    // Reject registration missing required uppercase + number, common passwords, excessive repeats, or email tokens
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'policy-user@example.com',
        password: 'lowercaseonly',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'policy-user@example.com',
        password: 'Password123',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'policy-user@example.com',
        password: 'Policy99!Extra',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'policy-user@example.com',
        password: 'AAA9bcdef',
      })
      .expect(400);

    // Accept registration matching all strength rules
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'policy-user@example.com',
        password: 'ValidPass9!',
      })
      .expect(202);
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token');
    await request(app.getHttpServer())
      .post('/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);

    // Log in 3 times with maxConcurrentSessions=2; first session is evicted
    const loginAndGetCookie = async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: 'policy-user@example.com', password: 'ValidPass9!' })
        .expect(200);
      return (
        Array.isArray(res.headers['set-cookie'])
          ? res.headers['set-cookie'][0]
          : res.headers['set-cookie']
      )!.split(';')[0]!;
    };

    const s1 = await loginAndGetCookie();
    const s2 = await loginAndGetCookie();
    const s3 = await loginAndGetCookie();

    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', s1)
      .expect(401);
    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', s2)
      .expect(200);
    const meRes = await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', s3)
      .expect(200);
    expect(meRes.body.passwordChangedAt).toEqual(expect.any(String));
    expect(meRes.body.passwordExpiresAt).toEqual(expect.any(String));
    expect(meRes.body.passwordExpired).toBe(false);

    // Reject reusing recent password from password_history
    await request(app.getHttpServer())
      .post('/v1/auth/change-password')
      .set('Cookie', s3)
      .send({
        currentPassword: 'ValidPass9!',
        newPassword: 'ValidPass9!',
      })
      .expect(400);
  });
});
