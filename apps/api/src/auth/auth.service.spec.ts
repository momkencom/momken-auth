import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { DatabaseService } from '../database/database.service.js';
import { AuthService } from './auth.service.js';

type SentMessage = { to: string; subject: string; text: string };

class FakeMailer {
  readonly messages: SentMessage[] = [];
  shouldFail = false;

  async send(message: SentMessage): Promise<void> {
    if (this.shouldFail) throw new Error('SMTP unavailable');
    this.messages.push(message);
  }
}

describe('AuthService', () => {
  let database: DatabaseService;
  let mailer: FakeMailer;
  let auth: AuthService;
  const oldNodeEnv = process.env.NODE_ENV;
  const oldDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/auth-service.sqlite';
    database = new DatabaseService();
    await database.onModuleInit();
    await database.query(`
      CREATE TABLE principals (id TEXT PRIMARY KEY, subject TEXT NOT NULL UNIQUE, display_name TEXT, status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)
    `);
    await database.query(`
      CREATE TABLE email_addresses (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, email TEXT NOT NULL, normalized_email TEXT NOT NULL UNIQUE, verified_at INTEGER, created_at INTEGER NOT NULL)
    `);
    await database.query(`
      CREATE TABLE credentials (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, kind TEXT NOT NULL, secret_hash TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)
    `);
    await database.query(`
      CREATE TABLE email_verification_tokens (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, consumed_at INTEGER, created_at INTEGER NOT NULL)
    `);
    await database.query(`
      CREATE TABLE password_reset_tokens (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, consumed_at INTEGER, created_at INTEGER NOT NULL)
    `);
    await database.query(`
      CREATE TABLE auth_sessions (id TEXT PRIMARY KEY, principal_id TEXT NOT NULL REFERENCES principals(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, revoked_at INTEGER, created_at INTEGER NOT NULL)
    `);
    await database.query(`
      CREATE TABLE audit_events (id TEXT PRIMARY KEY, actor_principal_id TEXT REFERENCES principals(id) ON DELETE SET NULL, event_type TEXT NOT NULL, outcome TEXT NOT NULL, correlation_id TEXT, metadata_json TEXT, occurred_at INTEGER NOT NULL)
    `);
    mailer = new FakeMailer();
    auth = new AuthService(database, mailer);
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldNodeEnv;
    if (oldDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldDatabaseUrl;
  });

  it('registers a normalized email identity without storing the password in plaintext', async () => {
    await expect(
      auth.register({
        email: '  User@Example.com ',
        password: 'correct horse battery staple',
        displayName: 'Example User',
      }),
    ).resolves.toEqual({ accepted: true });
    const principal = await database.query<{ id: string }>(
      'SELECT id FROM principals',
    );
    const email = await database.query<{ normalized_email: string }>(
      'SELECT normalized_email FROM email_addresses',
    );
    const credential = await database.query<{ secret_hash: string }>(
      'SELECT secret_hash FROM credentials',
    );
    expect(principal.rows).toHaveLength(1);
    expect(email.rows[0]?.normalized_email).toBe('user@example.com');
    expect(credential.rows[0]?.secret_hash).not.toBe(
      'correct horse battery staple',
    );
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    const tokenRows = await database.query<{ token_hash: string }>(
      'SELECT token_hash FROM email_verification_tokens',
    );
    expect(tokenRows.rows[0]?.token_hash).not.toBe(verificationToken);
    expect(mailer.messages).toHaveLength(1);
  });

  it('requires a public HTTPS URL before creating production verification links', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.APP_PUBLIC_URL;
    await expect(
      auth.register({
        email: 'production@example.com',
        password: 'correct horse battery staple',
      }),
    ).rejects.toThrow('APP_PUBLIC_URL is required in production');
    const principals = await database.query<{ id: string }>(
      'SELECT id FROM principals',
    );
    expect(principals.rows).toHaveLength(0);
  });

  it('does not expose email delivery failures to the registration caller', async () => {
    mailer.shouldFail = true;
    await expect(
      auth.register({
        email: 'mail-failure@example.com',
        password: 'correct horse battery staple',
      }),
    ).resolves.toEqual({ accepted: true });
    const failures = await database.query<{
      event_type: string;
      outcome: string;
    }>(
      "SELECT event_type, outcome FROM audit_events WHERE event_type = 'notification.email_delivery'",
    );
    expect(failures.rows).toEqual([
      { event_type: 'notification.email_delivery', outcome: 'failure' },
    ]);
  });

  it('does not disclose whether an email is already registered', async () => {
    await auth.register({
      email: 'user@example.com',
      password: 'correct horse battery staple',
    });
    await expect(
      auth.register({
        email: 'USER@example.com',
        password: 'another correct horse battery staple',
      }),
    ).resolves.toEqual({ accepted: true });
    const principals = await database.query<{ id: string }>(
      'SELECT id FROM principals',
    );
    expect(principals.rows).toHaveLength(1);
  });

  it('verifies an email once and rejects replay of the verification token', async () => {
    await auth.register({
      email: 'user@example.com',
      password: 'correct horse battery staple',
    });
    const token = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await expect(auth.verifyEmail(token)).resolves.toEqual({ verified: true });
    await expect(auth.verifyEmail(token)).rejects.toThrow(
      'Invalid or expired verification token',
    );
  });

  it('rejects password authentication until the email is verified', async () => {
    await auth.register({
      email: 'pending@example.com',
      password: 'correct horse battery staple',
    });
    await expect(
      auth.login({
        email: 'pending@example.com',
        password: 'correct horse battery staple',
      }),
    ).rejects.toThrow('Invalid email or password');
  });

  it('creates a session only after successful password authentication', async () => {
    await auth.register({
      email: 'user@example.com',
      password: 'correct horse battery staple',
    });
    const token = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(token);
    await expect(
      auth.login({ email: 'user@example.com', password: 'incorrect password' }),
    ).rejects.toThrow('Invalid email or password');
    const session = await auth.login({
      email: 'USER@example.com',
      password: 'correct horse battery staple',
    });
    expect(session.token).toBeTruthy();
    expect(session.expiresAt).toBeInstanceOf(Date);
    const stored = await database.query<{ token_hash: string }>(
      'SELECT token_hash FROM auth_sessions',
    );
    expect(stored.rows[0]?.token_hash).not.toBe(session.token);
  });

  it('returns the same password-reset response for unknown email addresses', async () => {
    await expect(
      auth.requestPasswordReset('missing@example.com'),
    ).resolves.toEqual({ accepted: true });
    expect(mailer.messages).toHaveLength(0);
  });

  it('invalidates older password-reset links when a newer one is requested', async () => {
    await auth.register({
      email: 'user@example.com',
      password: 'correct horse battery staple',
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    await auth.requestPasswordReset('user@example.com');
    const oldToken = new URL(
      mailer.messages[1]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.requestPasswordReset('user@example.com');
    await expect(
      auth.resetPassword(oldToken, 'a completely new secure password'),
    ).rejects.toThrow('Invalid or expired password reset token');
  });

  it('resets a password once and revokes existing sessions', async () => {
    await auth.register({
      email: 'user@example.com',
      password: 'correct horse battery staple',
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const session = await auth.login({
      email: 'user@example.com',
      password: 'correct horse battery staple',
    });
    await auth.requestPasswordReset('user@example.com');
    const resetMessage = mailer.messages[1]!;
    const resetToken = new URL(
      resetMessage.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.resetPassword(resetToken, 'a completely new secure password');
    await expect(
      auth.resetPassword(resetToken, 'another new secure password'),
    ).rejects.toThrow('Invalid or expired password reset token');
    await expect(auth.authenticateSession(session.token)).rejects.toThrow(
      'Invalid session',
    );
    await expect(
      auth.login({
        email: 'user@example.com',
        password: 'correct horse battery staple',
      }),
    ).rejects.toThrow('Invalid email or password');
    await expect(
      auth.login({
        email: 'user@example.com',
        password: 'a completely new secure password',
      }),
    ).resolves.toHaveProperty('token');
  });
});
