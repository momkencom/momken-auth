import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { argon2id, hash, verify, type HashOptions } from 'argon2';
import { DatabaseService } from '../database/database.service.js';
import type { AuthMailer } from './email.service.js';
import { AUTH_MAILER } from './auth.tokens.js';
import { base32Encode, verifyTotp } from './totp.js';
import { decryptSecret, encryptSecret } from './secret-vault.js';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MFA_RECOVERY_CODE_COUNT = 10;
const ARGON2_OPTIONS: HashOptions = {
  type: argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};
const DUMMY_PASSWORD_HASH = hash('momken-auth-dummy-password', ARGON2_OPTIONS);

type RegistrationInput = {
  email: string;
  password: string;
  displayName?: string;
};

type LoginInput = { email: string; password: string };
type SessionResult = {
  kind: 'session';
  token: string;
  expiresAt: Date;
  principalId: string;
};
type MfaChallengeResult = {
  kind: 'mfa_challenge';
  challengeToken: string;
  expiresAt: Date;
};
type LoginResult = SessionResult | MfaChallengeResult;

type PrincipalRow = {
  id: string;
  status: string;
  secret_hash: string;
  verified_at: number | null;
};

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

function publicAppUrl(): string {
  const configured =
    process.env.APP_PUBLIC_URL ??
    (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
  if (!configured) throw new Error('APP_PUBLIC_URL is required in production');
  const parsed = new URL(configured);
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('APP_PUBLIC_URL must use HTTPS in production');
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(
      'APP_PUBLIC_URL must be an origin or base path without credentials, query, or fragment',
    );
  }
  return configured.replace(/\/$/, '');
}

function normalizeEmail(email: string): string {
  return email.trim().normalize('NFKC').toLowerCase();
}

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    @Inject(AUTH_MAILER) private readonly mailer: AuthMailer,
  ) {}

  async register(input: RegistrationInput): Promise<{ accepted: true }> {
    const email = normalizeEmail(input.email);
    const appUrl = publicAppUrl();
    const passwordHash = await hash(input.password, ARGON2_OPTIONS);
    const now = Date.now();
    const principalId = randomUUID();
    const verificationToken = createOpaqueToken();
    const tokenHash = digest(verificationToken);
    let created: boolean;
    try {
      created = await this.database.transaction(async (query) => {
        const existing = await query<{ id: string }>(
          'SELECT id FROM email_addresses WHERE normalized_email = ?',
          [email],
        );
        if (existing.rows.length > 0) return false;

        await query(
          'INSERT INTO principals (id, subject, display_name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [
            principalId,
            randomUUID(),
            input.displayName?.trim() || null,
            'active',
            now,
            now,
          ],
        );
        await query(
          'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
          [randomUUID(), principalId, input.email.trim(), email, now],
        );
        await query(
          'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [randomUUID(), principalId, 'password', passwordHash, now, now],
        );
        await query(
          'INSERT INTO email_verification_tokens (id, principal_id, token_hash, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
          [
            randomUUID(),
            principalId,
            tokenHash,
            now + VERIFICATION_TTL_MS,
            now,
          ],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            principalId,
            'identity.registered',
            'success',
            JSON.stringify({ method: 'email' }),
            now,
          ],
        );
        return true;
      });
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '23505' || code === 'SQLITE_CONSTRAINT_UNIQUE')
        return { accepted: true };
      throw error;
    }

    if (created) {
      const link = `${appUrl}/verify-email?token=${encodeURIComponent(verificationToken)}`;
      await this.sendEmailWithoutAccountDisclosure(
        principalId,
        {
          to: email,
          subject: 'Verify your Momken Auth email',
          text: `Verify your email address by opening this link: ${link}\nThis link expires in 24 hours.`,
        },
        'email_verification',
      );
    }

    return { accepted: true };
  }

  async verifyEmail(token: string): Promise<{ verified: true }> {
    const now = Date.now();
    const result = await this.database.transaction(async (query) => {
      const tokens = await query<{ id: string; principal_id: string }>(
        'SELECT id, principal_id FROM email_verification_tokens WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ?',
        [digest(token), now],
      );
      const record = tokens.rows[0];
      if (!record) return false;
      const consumed = await query(
        'UPDATE email_verification_tokens SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL',
        [now, record.id],
      );
      if (consumed.rowCount !== 1) return false;
      await query(
        'UPDATE email_addresses SET verified_at = ? WHERE principal_id = ?',
        [now, record.principal_id],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          record.principal_id,
          'identity.email_verified',
          'success',
          JSON.stringify({}),
          now,
        ],
      );
      return true;
    });

    if (!result)
      throw new UnprocessableEntityException(
        'Invalid or expired verification token',
      );
    return { verified: true };
  }

  async login(input: LoginInput): Promise<LoginResult> {
    const email = normalizeEmail(input.email);
    const lookup = await this.database.query<PrincipalRow>(
      `SELECT p.id, p.status, c.secret_hash, e.verified_at
       FROM email_addresses e
       INNER JOIN principals p ON p.id = e.principal_id
       INNER JOIN credentials c ON c.principal_id = p.id AND c.kind = 'password'
       WHERE e.normalized_email = ? LIMIT 1`,
      [email],
    );
    const principal = lookup.rows[0];
    const passwordMatches = principal
      ? await verify(principal.secret_hash, input.password).catch(() => false)
      : await verify(await DUMMY_PASSWORD_HASH, input.password).catch(
          () => false,
        );

    if (
      !principal ||
      !passwordMatches ||
      principal.status !== 'active' ||
      principal.verified_at === null
    ) {
      await this.recordFailedLogin(principal?.id ?? null);
      throw new UnauthorizedException('Invalid email or password');
    }

    const factors = await this.database.query<{ id: string }>(
      'SELECT id FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
      [principal.id],
    );
    if (factors.rows.length > 0) {
      const challengeToken = createOpaqueToken();
      const now = Date.now();
      const expiresAt = now + MFA_CHALLENGE_TTL_MS;
      await this.database.transaction(async (query) => {
        await query(
          'INSERT INTO mfa_login_challenges (id, principal_id, token_hash, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
          [randomUUID(), principal.id, digest(challengeToken), expiresAt, now],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            principal.id,
            'auth.mfa_challenge',
            'pending',
            JSON.stringify({ factor: 'totp' }),
            now,
          ],
        );
      });
      return {
        kind: 'mfa_challenge',
        challengeToken,
        expiresAt: new Date(expiresAt),
      };
    }

    return this.issueSession(principal.id, 'password');
  }

  async getTotpStatus(
    principalId: string,
  ): Promise<{ enabled: boolean; recoveryCodesRemaining: number }> {
    const factors = await this.database.query<{ verified_at: number | null }>(
      'SELECT verified_at FROM mfa_totp_factors WHERE principal_id = ? LIMIT 1',
      [principalId],
    );
    const enabled =
      factors.rows[0]?.verified_at !== null &&
      factors.rows[0]?.verified_at !== undefined;
    if (!enabled) return { enabled: false, recoveryCodesRemaining: 0 };
    const recovery = await this.database.query<{ count: number }>(
      'SELECT COUNT(*) AS count FROM mfa_recovery_codes WHERE principal_id = ? AND consumed_at IS NULL',
      [principalId],
    );
    return {
      enabled: true,
      recoveryCodesRemaining: recovery.rows[0]?.count ?? 0,
    };
  }

  async beginTotpEnrollment(
    principalId: string,
    currentPassword: string,
  ): Promise<{ secret: string; otpauthUrl: string }> {
    const credentials = await this.database.query<{ secret_hash: string }>(
      "SELECT secret_hash FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
      [principalId],
    );
    const credential = credentials.rows[0];
    if (
      !credential ||
      !(await verify(credential.secret_hash, currentPassword).catch(
        () => false,
      ))
    ) {
      throw new UnauthorizedException('Reauthentication required');
    }
    const existing = await this.database.query<{ verified_at: number | null }>(
      'SELECT verified_at FROM mfa_totp_factors WHERE principal_id = ? LIMIT 1',
      [principalId],
    );
    if (
      existing.rows[0]?.verified_at !== null &&
      existing.rows[0]?.verified_at !== undefined
    ) {
      throw new ConflictException('TOTP is already enabled');
    }

    const secret = base32Encode(randomBytes(20));
    const now = Date.now();
    await this.database.query(
      `INSERT INTO mfa_totp_factors (id, principal_id, encrypted_secret, verified_at, last_used_step, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, ?, ?)
       ON CONFLICT(principal_id) DO UPDATE SET encrypted_secret = excluded.encrypted_secret, verified_at = NULL, last_used_step = NULL, updated_at = excluded.updated_at`,
      [randomUUID(), principalId, encryptSecret(secret), now, now],
    );
    await this.database.query(
      'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [
        randomUUID(),
        principalId,
        'auth.mfa_enrollment_started',
        'pending',
        JSON.stringify({ factor: 'totp' }),
        now,
      ],
    );
    const label = encodeURIComponent(`Momken Auth:${principalId}`);
    const issuer = encodeURIComponent('Momken Auth');
    const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    return { secret, otpauthUrl };
  }

  async confirmTotpEnrollment(
    principalId: string,
    code: string,
    currentSessionToken: string,
  ): Promise<{ enabled: true; recoveryCodes: string[] }> {
    const factors = await this.database.query<{
      id: string;
      encrypted_secret: string;
    }>(
      'SELECT id, encrypted_secret FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NULL LIMIT 1',
      [principalId],
    );
    const factor = factors.rows[0];
    if (!factor)
      throw new UnprocessableEntityException('No pending TOTP enrollment');
    const secret = decryptSecret(factor.encrypted_secret);
    const verified = verifyTotp(secret, code);
    if (!verified.valid)
      throw new UnauthorizedException('Invalid authenticator code');

    const recoveryCodes = Array.from({ length: MFA_RECOVERY_CODE_COUNT }, () =>
      randomBytes(10).toString('hex').toUpperCase(),
    );
    const now = Date.now();
    await this.database.transaction(async (query) => {
      const confirmed = await query(
        'UPDATE mfa_totp_factors SET verified_at = ?, last_used_step = ?, updated_at = ? WHERE id = ? AND verified_at IS NULL',
        [now, verified.step, now, factor.id],
      );
      if (confirmed.rowCount !== 1)
        throw new ConflictException('TOTP enrollment has changed');
      for (const recoveryCode of recoveryCodes) {
        await query(
          'INSERT INTO mfa_recovery_codes (id, principal_id, code_hash, consumed_at, created_at) VALUES (?, ?, ?, NULL, ?)',
          [randomUUID(), principalId, digest(recoveryCode), now],
        );
      }
      await query(
        'UPDATE auth_sessions SET revoked_at = ? WHERE principal_id = ? AND revoked_at IS NULL AND token_hash <> ?',
        [now, principalId, digest(currentSessionToken)],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.mfa_enabled',
          'success',
          JSON.stringify({
            factor: 'totp',
            recoveryCodeCount: recoveryCodes.length,
            otherSessionsRevoked: true,
          }),
          now,
        ],
      );
    });
    return { enabled: true, recoveryCodes };
  }

  async completeMfaChallenge(
    challengeToken: string,
    input: { code?: string; recoveryCode?: string },
  ): Promise<SessionResult> {
    if (Boolean(input.code) === Boolean(input.recoveryCode)) {
      throw new UnprocessableEntityException('Provide exactly one MFA code');
    }
    const now = Date.now();
    const challenges = await this.database.query<{
      id: string;
      principal_id: string;
    }>(
      'SELECT id, principal_id FROM mfa_login_challenges WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ? LIMIT 1',
      [digest(challengeToken), now],
    );
    const challenge = challenges.rows[0];
    if (!challenge)
      throw new UnauthorizedException('Invalid or expired MFA challenge');

    let totpStep: number | undefined;
    if (input.code) {
      const factors = await this.database.query<{
        encrypted_secret: string;
        last_used_step: number | null;
      }>(
        'SELECT encrypted_secret, last_used_step FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
        [challenge.principal_id],
      );
      const factor = factors.rows[0];
      if (!factor) {
        await this.recordMfaFailure(challenge.principal_id, 'totp');
        throw new UnauthorizedException('MFA factor is unavailable');
      }
      const result = verifyTotp(
        decryptSecret(factor.encrypted_secret),
        input.code,
        now,
      );
      if (
        !result.valid ||
        (factor.last_used_step !== null && result.step <= factor.last_used_step)
      ) {
        await this.recordMfaFailure(challenge.principal_id, 'totp');
        throw new UnauthorizedException(
          'Invalid or already used authenticator code',
        );
      }
      totpStep = result.step;
    }

    const sessionToken = createOpaqueToken();
    const expiresAt = now + SESSION_TTL_MS;
    try {
      await this.database.transaction(async (query) => {
        if (input.recoveryCode) {
          const consumedCode = await query(
            'UPDATE mfa_recovery_codes SET consumed_at = ? WHERE principal_id = ? AND code_hash = ? AND consumed_at IS NULL',
            [
              now,
              challenge.principal_id,
              digest(input.recoveryCode.trim().toUpperCase()),
            ],
          );
          if (consumedCode.rowCount !== 1)
            throw new UnauthorizedException(
              'Invalid or already used recovery code',
            );
        } else {
          const updatedFactor = await query(
            'UPDATE mfa_totp_factors SET last_used_step = ?, updated_at = ? WHERE principal_id = ? AND verified_at IS NOT NULL AND (last_used_step IS NULL OR last_used_step < ?)',
            [totpStep, now, challenge.principal_id, totpStep],
          );
          if (updatedFactor.rowCount !== 1)
            throw new UnauthorizedException(
              'Authenticator code has already been used',
            );
        }
        const consumedChallenge = await query(
          'UPDATE mfa_login_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?',
          [now, challenge.id, now],
        );
        if (consumedChallenge.rowCount !== 1)
          throw new UnauthorizedException(
            'MFA challenge has already been used',
          );
        await query(
          'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, revoked_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
          [
            randomUUID(),
            challenge.principal_id,
            digest(sessionToken),
            expiresAt,
            now,
          ],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            challenge.principal_id,
            'auth.login',
            'success',
            JSON.stringify({
              method: input.code ? 'password_totp' : 'password_recovery_code',
            }),
            now,
          ],
        );
      });
    } catch (error) {
      await this.recordMfaFailure(
        challenge.principal_id,
        input.code ? 'totp' : 'recovery_code',
      );
      throw error;
    }
    return {
      kind: 'session',
      token: sessionToken,
      expiresAt: new Date(expiresAt),
      principalId: challenge.principal_id,
    };
  }

  private async issueSession(
    principalId: string,
    method: string,
  ): Promise<SessionResult> {
    const token = createOpaqueToken();
    const now = Date.now();
    const expiresAt = now + SESSION_TTL_MS;
    await this.database.transaction(async (query) => {
      await query(
        'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, revoked_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
        [randomUUID(), principalId, digest(token), expiresAt, now],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.login',
          'success',
          JSON.stringify({ method }),
          now,
        ],
      );
    });
    return {
      kind: 'session',
      token,
      expiresAt: new Date(expiresAt),
      principalId,
    };
  }

  async requestPasswordReset(emailInput: string): Promise<{ accepted: true }> {
    const email = normalizeEmail(emailInput);
    const lookup = await this.database.query<{ id: string }>(
      `SELECT p.id FROM principals p
       INNER JOIN email_addresses e ON e.principal_id = p.id
       WHERE e.normalized_email = ? AND e.verified_at IS NOT NULL AND p.status = 'active' LIMIT 1`,
      [email],
    );
    const principalId = lookup.rows[0]?.id;

    if (principalId) {
      const appUrl = publicAppUrl();
      const token = createOpaqueToken();
      const now = Date.now();
      await this.database.transaction(async (query) => {
        await query(
          'UPDATE password_reset_tokens SET consumed_at = ? WHERE principal_id = ? AND consumed_at IS NULL',
          [now, principalId],
        );
        await query(
          'INSERT INTO password_reset_tokens (id, principal_id, token_hash, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
          [
            randomUUID(),
            principalId,
            digest(token),
            now + PASSWORD_RESET_TTL_MS,
            now,
          ],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            principalId,
            'auth.password_reset_requested',
            'success',
            JSON.stringify({}),
            now,
          ],
        );
      });
      await this.sendEmailWithoutAccountDisclosure(
        principalId,
        {
          to: email,
          subject: 'Reset your Momken Auth password',
          text: `Reset your password by opening this link: ${appUrl}/reset-password?token=${encodeURIComponent(token)}\nThis link expires in one hour.`,
        },
        'password_reset',
      );
    }

    return { accepted: true };
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ reset: true }> {
    const passwordHash = await hash(newPassword, ARGON2_OPTIONS);
    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const tokens = await query<{ id: string; principal_id: string }>(
        'SELECT id, principal_id FROM password_reset_tokens WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ?',
        [digest(token), now],
      );
      const record = tokens.rows[0];
      if (!record) return false;
      const consumed = await query(
        'UPDATE password_reset_tokens SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL',
        [now, record.id],
      );
      if (consumed.rowCount !== 1) return false;
      await query(
        "UPDATE credentials SET secret_hash = ?, updated_at = ? WHERE principal_id = ? AND kind = 'password'",
        [passwordHash, now, record.principal_id],
      );
      await query(
        'UPDATE auth_sessions SET revoked_at = ? WHERE principal_id = ? AND revoked_at IS NULL',
        [now, record.principal_id],
      );
      await query(
        'UPDATE mfa_login_challenges SET consumed_at = ? WHERE principal_id = ? AND consumed_at IS NULL',
        [now, record.principal_id],
      );
      await query(
        'UPDATE password_reset_tokens SET consumed_at = ? WHERE principal_id = ? AND consumed_at IS NULL',
        [now, record.principal_id],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          record.principal_id,
          'auth.password_reset_completed',
          'success',
          JSON.stringify({ sessionsRevoked: true }),
          now,
        ],
      );
      return true;
    });

    if (!updated)
      throw new UnprocessableEntityException(
        'Invalid or expired password reset token',
      );
    return { reset: true };
  }

  async authenticateSession(token: string): Promise<{ principalId: string }> {
    const now = Date.now();
    const sessions = await this.database.query<{ principal_id: string }>(
      `SELECT s.principal_id FROM auth_sessions s
       INNER JOIN principals p ON p.id = s.principal_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND p.status = 'active' LIMIT 1`,
      [digest(token), now],
    );
    const session = sessions.rows[0];
    if (!session) throw new UnauthorizedException('Invalid session');
    return { principalId: session.principal_id };
  }

  async logout(token: string): Promise<void> {
    await this.database.query(
      'UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
      [Date.now(), digest(token)],
    );
  }

  private async recordMfaFailure(
    principalId: string,
    method: string,
  ): Promise<void> {
    await this.database.query(
      'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [
        randomUUID(),
        principalId,
        'auth.mfa_challenge',
        'failure',
        JSON.stringify({ method }),
        Date.now(),
      ],
    );
  }

  private async sendEmailWithoutAccountDisclosure(
    principalId: string,
    message: { to: string; subject: string; text: string },
    template: string,
  ): Promise<void> {
    try {
      await this.mailer.send(message);
    } catch {
      await this.database.query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'notification.email_delivery',
          'failure',
          JSON.stringify({ template }),
          Date.now(),
        ],
      );
    }
  }

  private async recordFailedLogin(principalId: string | null): Promise<void> {
    await this.database.query(
      'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [
        randomUUID(),
        principalId,
        'auth.login',
        'failure',
        JSON.stringify({ method: 'password' }),
        Date.now(),
      ],
    );
  }
}
