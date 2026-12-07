import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { rmSync } from 'node:fs';
import cookieParser from 'cookie-parser';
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

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/auth-api-e2e.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 13).toString('base64');
    mailer = new FakeMailer();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_MAILER)
      .useValue(mailer)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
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
    await database.query(
      "CREATE TABLE principals (id TEXT PRIMARY KEY, subject TEXT NOT NULL UNIQUE, display_name TEXT, status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
    );
    await database.query(
      'CREATE TABLE email_addresses (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, email TEXT NOT NULL, normalized_email TEXT NOT NULL UNIQUE, verified_at INTEGER, created_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE credentials (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, kind TEXT NOT NULL, secret_hash TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE email_verification_tokens (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, consumed_at INTEGER, created_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE password_reset_tokens (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, consumed_at INTEGER, created_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE auth_sessions (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, revoked_at INTEGER, created_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE audit_events (id TEXT PRIMARY KEY, actor_principal_id TEXT REFERENCES principals(id) ON DELETE SET NULL, event_type TEXT NOT NULL, outcome TEXT NOT NULL, correlation_id TEXT, metadata_json TEXT, occurred_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE mfa_totp_factors (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL UNIQUE REFERENCES principals(id) ON DELETE CASCADE, encrypted_secret TEXT NOT NULL, verified_at INTEGER, last_used_step INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE mfa_recovery_codes (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, code_hash TEXT NOT NULL UNIQUE, consumed_at INTEGER, created_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE mfa_login_challenges (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, consumed_at INTEGER, created_at INTEGER NOT NULL)',
    );
    await database.query(
      'CREATE TABLE signing_keys (id TEXT PRIMARY KEY, kid TEXT NOT NULL UNIQUE, encrypted_private_key TEXT NOT NULL, public_jwk_json TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, activated_at INTEGER NOT NULL, retired_at INTEGER)',
    );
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
      .post('/v1/auth/logout')
      .set('Cookie', cookie!.split(';')[0]!)
      .expect(204);

    await request(app.getHttpServer())
      .get('/v1/auth/me')
      .set('Cookie', cookie!.split(';')[0]!)
      .expect(401);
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
});
