import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import { AuthService } from './auth.service.js';
import { generateTotp } from './totp.js';

type SentMessage = { to: string; subject: string; text: string };
const TEST_PASSWORD = ['correct', 'horse', 'battery', 'staple'].join(' ');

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
  const oldEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const oldMaxConcurrentSessions = process.env.AUTH_SESSION_MAX_CONCURRENT;
  const oldPasswordMinLength = process.env.AUTH_PASSWORD_MIN_LENGTH;
  const oldPasswordHistoryCount = process.env.AUTH_PASSWORD_HISTORY_COUNT;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/auth-service.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 11).toString('base64');
    delete process.env.AUTH_SESSION_MAX_CONCURRENT;
    delete process.env.AUTH_PASSWORD_MIN_LENGTH;
    delete process.env.AUTH_PASSWORD_HISTORY_COUNT;
    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();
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
    if (oldEncryptionKey === undefined) delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = oldEncryptionKey;
    if (oldMaxConcurrentSessions === undefined)
      delete process.env.AUTH_SESSION_MAX_CONCURRENT;
    else process.env.AUTH_SESSION_MAX_CONCURRENT = oldMaxConcurrentSessions;
    if (oldPasswordMinLength === undefined)
      delete process.env.AUTH_PASSWORD_MIN_LENGTH;
    else process.env.AUTH_PASSWORD_MIN_LENGTH = oldPasswordMinLength;
    if (oldPasswordHistoryCount === undefined)
      delete process.env.AUTH_PASSWORD_HISTORY_COUNT;
    else process.env.AUTH_PASSWORD_HISTORY_COUNT = oldPasswordHistoryCount;
  });

  it('registers a normalized email identity without storing the password in plaintext', async () => {
    await expect(
      auth.register({
        email: '  User@Example.com ',
        password: TEST_PASSWORD,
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
    expect(credential.rows[0]?.secret_hash).not.toBe(TEST_PASSWORD);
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
        password: TEST_PASSWORD,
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
        password: TEST_PASSWORD,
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
      password: TEST_PASSWORD,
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
      password: TEST_PASSWORD,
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
      password: TEST_PASSWORD,
    });
    await expect(
      auth.login({
        email: 'pending@example.com',
        password: TEST_PASSWORD,
      }),
    ).rejects.toThrow('Invalid email or password');
  });

  it('creates a session only after successful password authentication', async () => {
    await auth.register({
      email: 'user@example.com',
      password: TEST_PASSWORD,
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
      password: TEST_PASSWORD,
    });
    expect(session.kind).toBe('session');
    if (session.kind !== 'session')
      throw new Error('Expected a password session');
    expect(session.token).toBeTruthy();
    expect(session.expiresAt).toBeInstanceOf(Date);
    const stored = await database.query<{ token_hash: string }>(
      'SELECT token_hash FROM auth_sessions',
    );
    expect(stored.rows[0]?.token_hash).not.toBe(session.token);
  });

  it('stores keyed login-context fingerprints and audits a changed context', async () => {
    await auth.register({
      email: 'login-context@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);

    const first = await auth.login(
      { email: 'login-context@example.com', password: TEST_PASSWORD },
      { ip: '203.0.113.10', userAgent: 'MomkenBrowser/1' },
    );
    const second = await auth.login(
      { email: 'login-context@example.com', password: TEST_PASSWORD },
      { ip: '203.0.113.11', userAgent: 'MomkenBrowser/1' },
    );
    if (first.kind !== 'session' || second.kind !== 'session')
      throw new Error('Expected password sessions');

    const context = await database.query<{
      ip_hash: string;
      user_agent_hash: string;
    }>(
      'SELECT ip_hash, user_agent_hash FROM auth_login_contexts WHERE principal_id = ?',
      [second.principalId],
    );
    expect(context.rows[0]?.ip_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(context.rows[0]?.user_agent_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(context.rows[0]?.ip_hash).not.toContain('203.0.113.11');
    const events = await database.query<{ metadata_json: string }>(
      "SELECT metadata_json FROM audit_events WHERE actor_principal_id = ? AND event_type = 'auth.login_context_changed'",
      [second.principalId],
    );
    expect(JSON.parse(events.rows[0]!.metadata_json)).toEqual({
      ipChanged: true,
      userAgentChanged: false,
    });
  });

  it('revokes the oldest session when the configured concurrent-session limit is reached', async () => {
    process.env.AUTH_SESSION_MAX_CONCURRENT = '1';
    await auth.register({
      email: 'session-limit@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);

    const first = await auth.login({
      email: 'session-limit@example.com',
      password: TEST_PASSWORD,
    });
    const second = await auth.login({
      email: 'session-limit@example.com',
      password: TEST_PASSWORD,
    });
    if (first.kind !== 'session' || second.kind !== 'session')
      throw new Error('Expected password sessions');

    await expect(auth.authenticateSession(first.token)).rejects.toThrow(
      'Invalid session',
    );
    await expect(auth.authenticateSession(second.token)).resolves.toMatchObject(
      {
        principalId: second.principalId,
      },
    );
    const audit = await database.query<{ metadata_json: string }>(
      "SELECT metadata_json FROM audit_events WHERE event_type = 'auth.concurrent_session_limit'",
    );
    expect(JSON.parse(audit.rows[0]!.metadata_json)).toMatchObject({
      limit: 1,
      revokedCount: 1,
    });
  });

  it('does not count idle-expired sessions against the concurrent-session cap', async () => {
    process.env.AUTH_SESSION_MAX_CONCURRENT = '1';
    await auth.register({
      email: 'idle-cap@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const first = await auth.login({
      email: 'idle-cap@example.com',
      password: TEST_PASSWORD,
    });
    if (first.kind !== 'session')
      throw new Error('Expected a password session');
    await database.query(
      'UPDATE auth_sessions SET last_activity_at = ? WHERE token_hash = ?',
      [
        Date.now() - 31 * 60 * 1000,
        createHash('sha256').update(first.token).digest('hex'),
      ],
    );

    const second = await auth.login({
      email: 'idle-cap@example.com',
      password: TEST_PASSWORD,
    });
    if (second.kind !== 'session')
      throw new Error('Expected a password session');
    const stale = await database.query<{ revoked_at: number | null }>(
      'SELECT revoked_at FROM auth_sessions WHERE token_hash = ?',
      [createHash('sha256').update(first.token).digest('hex')],
    );
    expect(stale.rows[0]?.revoked_at).toBeNull();
    await expect(auth.authenticateSession(first.token)).rejects.toThrow(
      'Invalid session',
    );
  });

  it('expires an idle session and refreshes activity for an active session', async () => {
    await auth.register({
      email: 'idle-session@example.com',
      password: TEST_PASSWORD,
    });
    const token = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(token);
    const session = await auth.login({
      email: 'idle-session@example.com',
      password: TEST_PASSWORD,
    });
    if (session.kind !== 'session') throw new Error('Expected a session');

    const before = await database.query<{ last_activity_at: number }>(
      'SELECT last_activity_at FROM auth_sessions WHERE token_hash = ?',
      [createHash('sha256').update(session.token).digest('hex')],
    );
    expect(before.rows[0]?.last_activity_at).toBeGreaterThan(0);
    await expect(
      auth.authenticateSession(session.token),
    ).resolves.toMatchObject({ principalId: session.principalId });
    const refreshed = await database.query<{ last_activity_at: number }>(
      'SELECT last_activity_at FROM auth_sessions WHERE token_hash = ?',
      [createHash('sha256').update(session.token).digest('hex')],
    );
    expect(refreshed.rows[0]!.last_activity_at).toBeGreaterThanOrEqual(
      before.rows[0]!.last_activity_at,
    );

    await database.query(
      'UPDATE auth_sessions SET last_activity_at = ? WHERE token_hash = ?',
      [
        Date.now() - 31 * 60 * 1000,
        createHash('sha256').update(session.token).digest('hex'),
      ],
    );
    await expect(auth.authenticateSession(session.token)).rejects.toThrow(
      'Invalid session',
    );
    const revoked = await database.query<{ revoked_at: number | null }>(
      'SELECT revoked_at FROM auth_sessions WHERE token_hash = ?',
      [createHash('sha256').update(session.token).digest('hex')],
    );
    expect(revoked.rows[0]?.revoked_at).not.toBeNull();
  });

  it('requires TOTP enrollment confirmation and returns one-time recovery codes', async () => {
    await auth.register({
      email: 'mfa@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const session = await auth.login({
      email: 'mfa@example.com',
      password: TEST_PASSWORD,
    });
    if (session.kind !== 'session') throw new Error('Expected initial session');
    const otherSession = await auth.login({
      email: 'mfa@example.com',
      password: TEST_PASSWORD,
    });
    if (otherSession.kind !== 'session')
      throw new Error('Expected second session');

    expect(await auth.getTotpStatus(session.principalId)).toEqual({
      enabled: false,
      recoveryCodesRemaining: 0,
    });
    await expect(
      auth.beginTotpEnrollment(session.principalId, 'not-valid'),
    ).rejects.toThrow('Reauthentication required');
    const enrollment = await auth.beginTotpEnrollment(
      session.principalId,
      TEST_PASSWORD,
    );
    expect(enrollment.otpauthUrl).toContain('otpauth://totp/');
    const stored = await database.query<{ encrypted_secret: string }>(
      'SELECT encrypted_secret FROM mfa_totp_factors',
    );
    expect(stored.rows[0]?.encrypted_secret).not.toContain(enrollment.secret);
    await expect(
      auth.confirmTotpEnrollment(session.principalId, '000000', session.token),
    ).rejects.toThrow('Invalid authenticator code');

    const confirmed = await auth.confirmTotpEnrollment(
      session.principalId,
      generateTotp(enrollment.secret),
      session.token,
    );
    await expect(auth.authenticateSession(otherSession.token)).rejects.toThrow(
      'Invalid session',
    );
    expect(confirmed.enabled).toBe(true);
    expect(confirmed.recoveryCodes).toHaveLength(10);
    expect(await auth.getTotpStatus(session.principalId)).toEqual({
      enabled: true,
      recoveryCodesRemaining: 10,
    });
    const hashes = await database.query<{ code_hash: string }>(
      'SELECT code_hash FROM mfa_recovery_codes',
    );
    expect(hashes.rows).toHaveLength(10);
    expect(hashes.rows[0]?.code_hash).not.toBe(confirmed.recoveryCodes[0]);
    await expect(
      auth.beginTotpEnrollment(session.principalId, TEST_PASSWORD),
    ).rejects.toThrow('TOTP is already enabled');
  });

  it('requires a fresh TOTP code to complete each MFA login challenge', async () => {
    await auth.register({
      email: 'totp-login@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const initial = await auth.login({
      email: 'totp-login@example.com',
      password: TEST_PASSWORD,
    });
    if (initial.kind !== 'session') throw new Error('Expected initial session');
    const enrollment = await auth.beginTotpEnrollment(
      initial.principalId,
      TEST_PASSWORD,
    );
    const currentStepStart = Math.floor(Date.now() / 30_000) * 30_000;
    await auth.confirmTotpEnrollment(
      initial.principalId,
      generateTotp(enrollment.secret, currentStepStart - 30_000),
      initial.token,
    );

    const challenge = await auth.login({
      email: 'totp-login@example.com',
      password: TEST_PASSWORD,
    });
    expect(challenge.kind).toBe('mfa_challenge');
    if (challenge.kind !== 'mfa_challenge')
      throw new Error('Expected MFA challenge');
    const code = generateTotp(enrollment.secret);
    const completed = await auth.completeMfaChallenge(
      challenge.challengeToken,
      { code },
      { ip: '198.51.100.25', userAgent: 'MomkenMFA/1' },
    );
    expect(completed.kind).toBe('session');
    if (completed.kind !== 'session') throw new Error('Expected session');
    const mfaContext = await database.query<{ ip_hash: string }>(
      'SELECT ip_hash FROM auth_login_contexts WHERE principal_id = ?',
      [completed.principalId],
    );
    expect(mfaContext.rows[0]?.ip_hash).toMatch(/^[a-f0-9]{64}$/);
    await expect(
      auth.completeMfaChallenge(challenge.challengeToken, { code }),
    ).rejects.toThrow('Invalid or expired MFA challenge');

    const secondChallenge = await auth.login({
      email: 'totp-login@example.com',
      password: TEST_PASSWORD,
    });
    if (secondChallenge.kind !== 'mfa_challenge')
      throw new Error('Expected second MFA challenge');
    await expect(
      auth.completeMfaChallenge(secondChallenge.challengeToken, { code }),
    ).rejects.toThrow('Invalid or already used authenticator code');
    const failures = await database.query<{
      outcome: string;
      metadata_json: string;
    }>(
      "SELECT outcome, metadata_json FROM audit_events WHERE event_type = 'auth.mfa_challenge' AND outcome = 'failure'",
    );
    expect(failures.rows).toHaveLength(1);
    expect(JSON.parse(failures.rows[0]!.metadata_json)).toMatchObject({
      method: 'totp',
      attemptCount: 1,
      challengeLocked: false,
    });
  });

  it('locks an MFA challenge after five invalid authenticator attempts', async () => {
    await auth.register({
      email: 'mfa-attempt-limit@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const initial = await auth.login({
      email: 'mfa-attempt-limit@example.com',
      password: TEST_PASSWORD,
    });
    if (initial.kind !== 'session') throw new Error('Expected initial session');
    const enrollment = await auth.beginTotpEnrollment(
      initial.principalId,
      TEST_PASSWORD,
    );
    await auth.confirmTotpEnrollment(
      initial.principalId,
      generateTotp(enrollment.secret),
      initial.token,
    );
    const challenge = await auth.login({
      email: 'mfa-attempt-limit@example.com',
      password: TEST_PASSWORD,
    });
    if (challenge.kind !== 'mfa_challenge')
      throw new Error('Expected MFA challenge');

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(
        auth.completeMfaChallenge(challenge.challengeToken, { code: '000000' }),
      ).rejects.toThrow('Invalid or already used authenticator code');
    }
    await expect(
      auth.completeMfaChallenge(challenge.challengeToken, { code: '000000' }),
    ).rejects.toThrow('Too many invalid MFA attempts');
    const stored = await database.query<{
      attempt_count: number;
      consumed_at: number | null;
    }>(
      'SELECT attempt_count, consumed_at FROM mfa_login_challenges WHERE token_hash = ?',
      [createHash('sha256').update(challenge.challengeToken).digest('hex')],
    );
    expect(stored.rows[0]).toMatchObject({ attempt_count: 5 });
    expect(stored.rows[0]?.consumed_at).not.toBeNull();
    await expect(
      auth.completeMfaChallenge(challenge.challengeToken, {
        code: generateTotp(enrollment.secret),
      }),
    ).rejects.toThrow('Invalid or expired MFA challenge');
  });

  it('allows a recovery code once and rejects its replay', async () => {
    await auth.register({
      email: 'recovery@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const initial = await auth.login({
      email: 'recovery@example.com',
      password: TEST_PASSWORD,
    });
    if (initial.kind !== 'session') throw new Error('Expected initial session');
    const enrollment = await auth.beginTotpEnrollment(
      initial.principalId,
      TEST_PASSWORD,
    );
    const recovery = await auth.confirmTotpEnrollment(
      initial.principalId,
      generateTotp(enrollment.secret),
      initial.token,
    );
    const firstChallenge = await auth.login({
      email: 'recovery@example.com',
      password: TEST_PASSWORD,
    });
    if (firstChallenge.kind !== 'mfa_challenge')
      throw new Error('Expected MFA challenge');
    await auth.completeMfaChallenge(firstChallenge.challengeToken, {
      recoveryCode: recovery.recoveryCodes[0],
    });

    const secondChallenge = await auth.login({
      email: 'recovery@example.com',
      password: TEST_PASSWORD,
    });
    if (secondChallenge.kind !== 'mfa_challenge')
      throw new Error('Expected second MFA challenge');
    await expect(
      auth.completeMfaChallenge(secondChallenge.challengeToken, {
        recoveryCode: recovery.recoveryCodes[0],
      }),
    ).rejects.toThrow('Invalid or already used recovery code');
  });

  it('enforces the configured minimum password length during registration', async () => {
    process.env.AUTH_PASSWORD_MIN_LENGTH = '16';
    await expect(
      auth.register({
        email: 'short-password@example.com',
        password: 'twelve chars',
      }),
    ).rejects.toThrow('Password must be between 16 and 128 characters');
  });

  it('rejects reuse of a recently changed password', async () => {
    await auth.register({
      email: 'password-history@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const session = await auth.login({
      email: 'password-history@example.com',
      password: TEST_PASSWORD,
    });
    if (session.kind !== 'session')
      throw new Error('Expected a password session');

    const replacement = 'a completely different secure password';
    await auth.changePassword(
      session.principalId,
      TEST_PASSWORD,
      replacement,
      session.token,
    );
    await expect(
      auth.changePassword(
        session.principalId,
        replacement,
        TEST_PASSWORD,
        session.token,
      ),
    ).rejects.toThrow('Password has been used recently');
    const history = await database.query<{ count: number }>(
      'SELECT COUNT(*) AS count FROM password_history WHERE principal_id = ?',
      [session.principalId],
    );
    expect(history.rows[0]?.count).toBe(1);
  });

  it('prevents password reset from restoring a password in recent history', async () => {
    await auth.register({
      email: 'password-reset-history@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const session = await auth.login({
      email: 'password-reset-history@example.com',
      password: TEST_PASSWORD,
    });
    if (session.kind !== 'session')
      throw new Error('Expected a password session');
    const replacement = 'another completely new secure password';
    await auth.changePassword(
      session.principalId,
      TEST_PASSWORD,
      replacement,
      session.token,
    );
    await auth.requestPasswordReset('password-reset-history@example.com');
    const resetToken = new URL(
      mailer.messages[1]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await expect(auth.resetPassword(resetToken, TEST_PASSWORD)).rejects.toThrow(
      'Password has been used recently',
    );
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
      password: TEST_PASSWORD,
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

  it('revokes pending MFA challenges when the password is reset', async () => {
    await auth.register({
      email: 'reset-mfa@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const session = await auth.login({
      email: 'reset-mfa@example.com',
      password: TEST_PASSWORD,
    });
    if (session.kind !== 'session') throw new Error('Expected initial session');
    const now = Date.now();
    await database.query(
      'INSERT INTO mfa_login_challenges (id, principal_id, token_hash, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
      [
        'pending-challenge',
        session.principalId,
        'challenge-digest',
        now + 300_000,
        now,
      ],
    );
    await auth.requestPasswordReset('reset-mfa@example.com');
    const resetToken = new URL(
      mailer.messages[1]!.text.match(/https?:\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.resetPassword(resetToken, 'a completely new secure password');
    const challenges = await database.query<{ consumed_at: number | null }>(
      'SELECT consumed_at FROM mfa_login_challenges WHERE id = ?',
      ['pending-challenge'],
    );
    expect(challenges.rows[0]?.consumed_at).not.toBeNull();
  });

  it('revokes every active session for a principal during global sign-out', async () => {
    await auth.register({
      email: 'global-signout@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const first = await auth.login({
      email: 'global-signout@example.com',
      password: TEST_PASSWORD,
    });
    const second = await auth.login({
      email: 'global-signout@example.com',
      password: TEST_PASSWORD,
    });
    if (first.kind !== 'session' || second.kind !== 'session')
      throw new Error('Expected sessions');

    await expect(
      auth.revokeAllSessions(first.principalId),
    ).resolves.toMatchObject({ revoked: true });
    await expect(auth.authenticateSession(first.token)).rejects.toThrow(
      'Invalid session',
    );
    await expect(auth.authenticateSession(second.token)).rejects.toThrow(
      'Invalid session',
    );
    const events = await database.query<{
      event_type: string;
      outcome: string;
    }>(
      "SELECT event_type, outcome FROM audit_events WHERE event_type = 'auth.sessions_revoked'",
    );
    expect(events.rows).toEqual([
      { event_type: 'auth.sessions_revoked', outcome: 'success' },
    ]);
  });

  it('exposes lastActivityAt on active sessions and strong-auth policy flags on profile', async () => {
    await auth.register({
      email: 'session-meta@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const session = await auth.login({
      email: 'session-meta@example.com',
      password: TEST_PASSWORD,
    });
    if (session.kind !== 'session') throw new Error('Expected session');

    const listed = await auth.listSessions(session.principalId, session.token);
    expect(listed.sessions).toHaveLength(1);
    expect(listed.sessions[0]?.current).toBe(true);
    expect(listed.sessions[0]?.lastActivityAt).toBeInstanceOf(Date);

    await database.query("UPDATE principals SET role = 'admin' WHERE id = ?", [
      session.principalId,
    ]);
    await database.query(
      "INSERT INTO security_policies (id, require_admin_strong_auth, updated_by_principal_id, updated_at) VALUES ('default', 1, ?, ?)",
      [session.principalId, Date.now()],
    );

    const profile = await auth.getPrincipalProfile(session.principalId);
    expect(profile.strongAuthRequired).toBe(true);
    expect(profile.hasStrongAuth).toBe(false);
  });

  it('resets a password once and revokes existing sessions', async () => {
    await auth.register({
      email: 'user@example.com',
      password: TEST_PASSWORD,
    });
    const verificationToken = new URL(
      mailer.messages[0]!.text.match(/https?:\/\/\S+/)![0],
    ).searchParams.get('token')!;
    await auth.verifyEmail(verificationToken);
    const sessionResult = await auth.login({
      email: 'user@example.com',
      password: TEST_PASSWORD,
    });
    if (sessionResult.kind !== 'session')
      throw new Error('Expected a password session');
    const session = sessionResult;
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
        password: TEST_PASSWORD,
      }),
    ).rejects.toThrow('Invalid email or password');
    await expect(
      auth.login({
        email: 'user@example.com',
        password: 'a completely new secure password',
      }),
    ).resolves.toMatchObject({ kind: 'session' });
  });
});
