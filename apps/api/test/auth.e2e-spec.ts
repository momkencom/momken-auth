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

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/auth-api-e2e.sqlite';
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
  });

  afterEach(async () => {
    await app.close();
    rmSync('./.tmp', { recursive: true, force: true });
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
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

  it('rejects weak passwords and unknown DTO properties', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({ email: 'user@example.com', password: 'weak', unexpected: true })
      .expect(400);
  });
});
