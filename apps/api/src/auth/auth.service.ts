import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { hash, verify, type Options } from '@node-rs/argon2';
import { DatabaseService } from '../database/database.service.js';
import type { AuthMailer } from './email.service.js';
import { AUTH_MAILER } from './auth.tokens.js';
import { base32Encode, verifyTotp } from './totp.js';
import { decryptSecret, encryptSecret } from './secret-vault.js';
import {
  assertPasswordNotReused,
  recordPasswordHistory,
} from './password-history.js';
import {
  enforceConcurrentSessionLimit,
  formatTtlDuration,
  getPasswordExpirationState,
  getPasswordMinAgeRetryAt,
  loadSecurityPolicy,
  pickPublicPasswordPolicy,
  stepUpValidUntilIso,
  validatePasswordAgainstPolicy,
  type PasswordPolicyConfig,
} from './security-policy.js';

const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const QR_LOGIN_TTL_MS = 2 * 60 * 1000;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MAX_FAILURES = 10;
const MFA_RECOVERY_CODE_COUNT = 10;
export const ARGON2_OPTIONS: Options = {
  algorithm: 2,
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
    const { policy } = await loadSecurityPolicy(
      this.database.query.bind(this.database),
    );
    const passwordCheck = validatePasswordAgainstPolicy(input.password, policy, {
      email,
      displayName: input.displayName,
    });
    if (!passwordCheck.valid) {
      throw new BadRequestException(passwordCheck.errors[0]);
    }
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
        await recordPasswordHistory(query, principalId, passwordHash, now);
        await query(
          'INSERT INTO email_verification_tokens (id, principal_id, token_hash, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
          [
            randomUUID(),
            principalId,
            tokenHash,
            now + policy.emailVerificationTtlMs,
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
          text: `Verify your email address by opening this link: ${link}\nThis link expires in ${formatTtlDuration(policy.emailVerificationTtlMs)}.`,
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
    if (principal) {
      await this.assertAccountNotLocked(principal.id);
    }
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
    const emailLookup = await this.database.query<{ email: string | null }>(
      'SELECT email FROM email_addresses WHERE principal_id = ? LIMIT 1',
      [principalId],
    );
    const accountIdentifier = emailLookup.rows[0]?.email ?? principalId;
    const label = encodeURIComponent(`Momken Auth:${accountIdentifier}`);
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

    await this.assertAccountNotLocked(challenge.principal_id);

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
    let expiresAt = now;
    try {
      await this.database.transaction(async (query) => {
        const { policy } = await loadSecurityPolicy(query);
        expiresAt = now + policy.sessionAbsoluteTtlMs;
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
        const evictedSessions = await enforceConcurrentSessionLimit(
          query,
          challenge.principal_id,
          policy.maxConcurrentSessions,
          now,
        );
        await query(
          'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, last_activity_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)',
          [
            randomUUID(),
            challenge.principal_id,
            digest(sessionToken),
            expiresAt,
            now,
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
              ...(evictedSessions > 0 ? { evictedSessions } : {}),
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
    let expiresAt = now;
    await this.database.transaction(async (query) => {
      const { policy } = await loadSecurityPolicy(query);
      expiresAt = now + policy.sessionAbsoluteTtlMs;
      const evictedSessions = await enforceConcurrentSessionLimit(
        query,
        principalId,
        policy.maxConcurrentSessions,
        now,
      );
      await query(
        'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, last_activity_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)',
        [randomUUID(), principalId, digest(token), expiresAt, now, now],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.login',
          'success',
          JSON.stringify({
            method,
            ...(evictedSessions > 0 ? { evictedSessions } : {}),
          }),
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
      const { policy } = await loadSecurityPolicy(
        this.database.query.bind(this.database),
      );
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
            now + policy.passwordResetTtlMs,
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
          text: `Reset your password by opening this link: ${appUrl}/reset-password?token=${encodeURIComponent(token)}\nThis link expires in ${formatTtlDuration(policy.passwordResetTtlMs)}.`,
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
    const { policy } = await loadSecurityPolicy(
      this.database.query.bind(this.database),
    );
    const baselineCheck = validatePasswordAgainstPolicy(newPassword, policy);
    if (!baselineCheck.valid) {
      throw new BadRequestException(baselineCheck.errors[0]);
    }
    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const tokens = await query<{ id: string; principal_id: string }>(
        'SELECT id, principal_id FROM password_reset_tokens WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ?',
        [digest(token), now],
      );
      const record = tokens.rows[0];
      if (!record) return false;

      const principalLookup = await query<{
        display_name: string | null;
        email: string | null;
        secret_hash: string | null;
      }>(
        `SELECT p.display_name, e.email, c.secret_hash
         FROM principals p
         LEFT JOIN email_addresses e ON e.principal_id = p.id
         LEFT JOIN credentials c ON c.principal_id = p.id AND c.kind = 'password'
         WHERE p.id = ? LIMIT 1`,
        [record.principal_id],
      );
      const principalInfo = principalLookup.rows[0];
      const contextualCheck = validatePasswordAgainstPolicy(
        newPassword,
        policy,
        {
          email: principalInfo?.email,
          displayName: principalInfo?.display_name,
        },
      );
      if (!contextualCheck.valid) {
        throw new BadRequestException(contextualCheck.errors[0]);
      }

      await assertPasswordNotReused(
        query,
        record.principal_id,
        newPassword,
        policy.passwordHistoryCount,
        principalInfo?.secret_hash,
      );

      const passwordHash = await hash(newPassword, ARGON2_OPTIONS);
      const consumed = await query(
        'UPDATE password_reset_tokens SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL',
        [now, record.id],
      );
      if (consumed.rowCount !== 1) return false;
      const credentialUpdate = await query(
        "UPDATE credentials SET secret_hash = ?, updated_at = ? WHERE principal_id = ? AND kind = 'password'",
        [passwordHash, now, record.principal_id],
      );
      if (credentialUpdate.rowCount === 0) {
        await query(
          'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [randomUUID(), record.principal_id, 'password', passwordHash, now, now],
        );
      }
      await recordPasswordHistory(query, record.principal_id, passwordHash, now);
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

  async authenticateSession(token: string): Promise<{
    principalId: string;
    role: string;
    sessionId: string;
    stepUpVerifiedAt: number | null;
  }> {
    const now = Date.now();
    const session = await this.database.transaction(async (query) => {
      const { policy } = await loadSecurityPolicy(query);
      const sessions = await query<{
        id: string;
        principal_id: string;
        role: string;
        last_activity_at: number;
        step_up_verified_at: number | null;
      }>(
        `SELECT s.id, s.principal_id, s.last_activity_at, s.step_up_verified_at, p.role
         FROM auth_sessions s
         INNER JOIN principals p ON p.id = s.principal_id
         WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND p.status = 'active' LIMIT 1`,
        [digest(token), now],
      );
      const current = sessions.rows[0];
      if (!current) return null;
      if (current.last_activity_at <= now - policy.sessionIdleTimeoutMs) {
        await query(
          'UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
          [now, current.id],
        );
        return null;
      }
      const refreshed = await query(
        'UPDATE auth_sessions SET last_activity_at = ? WHERE id = ? AND revoked_at IS NULL AND expires_at > ? AND last_activity_at > ?',
        [now, current.id, now, now - policy.sessionIdleTimeoutMs],
      );
      if (refreshed.rowCount !== 1) return null;
      return current;
    });
    if (!session) throw new UnauthorizedException('Invalid session');
    return {
      principalId: session.principal_id,
      role: session.role,
      sessionId: session.id,
      stepUpVerifiedAt:
        session.step_up_verified_at === null ||
        session.step_up_verified_at === undefined
          ? null
          : Number(session.step_up_verified_at),
    };
  }

  async hasStrongAuthFactor(principalId: string): Promise<boolean> {
    const [totpRows, passkeyRows] = await Promise.all([
      this.database.query<{ id: string }>(
        'SELECT id FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
        [principalId],
      ),
      this.database.query<{ id: string }>(
        'SELECT id FROM passkey_credentials WHERE principal_id = ? LIMIT 1',
        [principalId],
      ),
    ]);
    return totpRows.rows.length > 0 || passkeyRows.rows.length > 0;
  }

  async isAdminStrongAuthRequired(): Promise<boolean> {
    const rows = await this.database.query<{
      require_admin_strong_auth: boolean | number;
    }>(
      "SELECT require_admin_strong_auth FROM security_policies WHERE id = 'default' LIMIT 1",
    );
    return Boolean(rows.rows[0]?.require_admin_strong_auth);
  }

  async getPasswordPolicy(): Promise<PasswordPolicyConfig> {
    const { policy } = await loadSecurityPolicy(
      this.database.query.bind(this.database),
    );
    return pickPublicPasswordPolicy(policy);
  }

  async getStepUpStatus(
    principalId: string,
    sessionId: string,
  ): Promise<{
    hasPassword: boolean;
    passkeyCount: number;
    linkedProviders: string[];
    stepUpValidUntil: string | null;
    stepUpTtlMs: number;
  }> {
    const [{ policy }, passwordRows, passkeyRows, identityRows, sessionRows] =
      await Promise.all([
        loadSecurityPolicy(this.database.query.bind(this.database)),
        this.database.query<{ id: string }>(
          "SELECT id FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
          [principalId],
        ),
        this.database.query<{ id: string }>(
          'SELECT id FROM passkey_credentials WHERE principal_id = ?',
          [principalId],
        ),
        this.database.query<{ provider: string }>(
          'SELECT provider FROM external_identities WHERE principal_id = ? ORDER BY linked_at ASC',
          [principalId],
        ),
        this.database.query<{ step_up_verified_at: number | null }>(
          'SELECT step_up_verified_at FROM auth_sessions WHERE id = ? AND principal_id = ? AND revoked_at IS NULL LIMIT 1',
          [sessionId, principalId],
        ),
      ]);
    const verifiedAt = sessionRows.rows[0]?.step_up_verified_at ?? null;
    return {
      hasPassword: passwordRows.rows.length > 0,
      passkeyCount: passkeyRows.rows.length,
      linkedProviders: identityRows.rows.map((row) => row.provider),
      stepUpValidUntil: stepUpValidUntilIso(verifiedAt, policy.stepUpTtlMs),
      stepUpTtlMs: policy.stepUpTtlMs,
    };
  }

  async getPrincipalProfile(
    principalId: string,
    sessionId?: string,
  ): Promise<{
    principalId: string;
    role: string;
    email: string | null;
    displayName: string | null;
    strongAuthRequired: boolean;
    hasStrongAuth: boolean;
    hasPassword: boolean;
    passkeyCount: number;
    linkedProviders: string[];
    stepUpValidUntil: string | null;
    stepUpTtlMs: number;
    passwordChangedAt: string | null;
    passwordExpiresAt: string | null;
    passwordExpired: boolean;
  }> {
    const rows = await this.database.query<{
      id: string;
      role: string;
      display_name: string | null;
      email: string | null;
    }>(
      `SELECT p.id, p.role, p.display_name, e.email
       FROM principals p
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       WHERE p.id = ? LIMIT 1`,
      [principalId],
    );
    const record = rows.rows[0];
    if (!record) throw new UnauthorizedException('Invalid session');
    const [
      { policy },
      hasStrongAuth,
      passwordRows,
      passkeyRows,
      identityRows,
      sessionRows,
    ] = await Promise.all([
      loadSecurityPolicy(this.database.query.bind(this.database)),
      this.hasStrongAuthFactor(principalId),
      this.database.query<{ id: string; updated_at: number | string | null }>(
        "SELECT id, updated_at FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
        [principalId],
      ),
      this.database.query<{ id: string }>(
        'SELECT id FROM passkey_credentials WHERE principal_id = ?',
        [principalId],
      ),
      this.database.query<{ provider: string }>(
        'SELECT provider FROM external_identities WHERE principal_id = ? ORDER BY linked_at ASC',
        [principalId],
      ),
      sessionId
        ? this.database.query<{ step_up_verified_at: number | null }>(
            'SELECT step_up_verified_at FROM auth_sessions WHERE id = ? AND principal_id = ? AND revoked_at IS NULL LIMIT 1',
            [sessionId, principalId],
          )
        : Promise.resolve({
            rows: [] as Array<{ step_up_verified_at: number | null }>,
          }),
    ]);
    const verifiedAt = sessionRows.rows[0]?.step_up_verified_at ?? null;
    const passwordExpiration = getPasswordExpirationState(
      passwordRows.rows[0]?.updated_at,
      policy.passwordMaxAgeDays,
    );
    return {
      principalId: record.id,
      role: record.role,
      email: record.email,
      displayName: record.display_name,
      strongAuthRequired:
        record.role === 'admin' && policy.requireAdminStrongAuth,
      hasStrongAuth,
      hasPassword: passwordRows.rows.length > 0,
      passkeyCount: passkeyRows.rows.length,
      linkedProviders: identityRows.rows.map((row) => row.provider),
      stepUpValidUntil: stepUpValidUntilIso(verifiedAt, policy.stepUpTtlMs),
      stepUpTtlMs: policy.stepUpTtlMs,
      ...passwordExpiration,
    };
  }

  async getAdminBootstrapStatus(): Promise<{
    bootstrapRequired: boolean;
    adminEmail: string;
  }> {
    const adminEmail = normalizeEmail(
      process.env.ADMIN_SEED_EMAIL?.trim() || 'admin@momken.com',
    );
    if (process.env.ADMIN_SEED_PASSWORD?.trim()) {
      return { bootstrapRequired: false, adminEmail };
    }
    const existing = await this.database.query<{ id: string }>(
      "SELECT id FROM principals WHERE role = 'admin' LIMIT 1",
    );
    return {
      bootstrapRequired: existing.rows.length === 0,
      adminEmail,
    };
  }

  async bootstrapAdmin(
    password: string,
    displayName?: string,
  ): Promise<{ bootstrapped: true; email: string }> {
    if (process.env.ADMIN_SEED_PASSWORD?.trim()) {
      throw new ConflictException(
        'Admin bootstrap is disabled when ADMIN_SEED_PASSWORD is set',
      );
    }
    const adminEmail = normalizeEmail(
      process.env.ADMIN_SEED_EMAIL?.trim() || 'admin@momken.com',
    );
    const passwordHash = await hash(password, ARGON2_OPTIONS);
    const now = Date.now();
    const principalId = randomUUID();

    await this.database.transaction(async (query) => {
      const existingAdmin = await query<{ id: string }>(
        "SELECT id FROM principals WHERE role = 'admin' LIMIT 1",
      );
      if (existingAdmin.rows.length > 0) {
        throw new ConflictException('Administrator account already exists');
      }
      const existingEmail = await query<{ principal_id: string }>(
        'SELECT principal_id FROM email_addresses WHERE normalized_email = ? LIMIT 1',
        [adminEmail],
      );
      if (existingEmail.rows.length > 0) {
        throw new ConflictException(
          'Administrator email is already registered',
        );
      }

      await query(
        'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          principalId,
          randomUUID(),
          displayName?.trim() || 'Administrator',
          'admin',
          'active',
          now,
          now,
        ],
      );
      await query(
        'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), principalId, adminEmail, adminEmail, now, now],
      );
      await query(
        'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), principalId, 'password', passwordHash, now, now],
      );
      await recordPasswordHistory(query, principalId, passwordHash, now);
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'identity.admin_bootstrapped',
          'success',
          JSON.stringify({ method: 'bootstrap' }),
          now,
        ],
      );
    });

    return { bootstrapped: true, email: adminEmail };
  }

  async listSessions(
    principalId: string,
    currentToken: string,
  ): Promise<{
    sessions: Array<{
      id: string;
      createdAt: Date;
      lastActivityAt: Date;
      expiresAt: Date;
      current: boolean;
    }>;
  }> {
    const now = Date.now();
    const currentHash = digest(currentToken);
    const rows = await this.database.query<{
      id: string;
      token_hash: string;
      expires_at: number;
      last_activity_at: number;
      created_at: number;
    }>(
      'SELECT id, token_hash, expires_at, last_activity_at, created_at FROM auth_sessions WHERE principal_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY created_at DESC',
      [principalId, now],
    );
    return {
      sessions: rows.rows.map((row) => ({
        id: row.id,
        createdAt: new Date(row.created_at),
        lastActivityAt: new Date(row.last_activity_at),
        expiresAt: new Date(row.expires_at),
        current: row.token_hash === currentHash,
      })),
    };
  }

  async revokeAllSessions(
    principalId: string,
  ): Promise<{ revoked: true; revokedCount: number }> {
    const now = Date.now();
    return this.database.transaction(async (query) => {
      const updated = await query(
        'UPDATE auth_sessions SET revoked_at = ? WHERE principal_id = ? AND revoked_at IS NULL AND expires_at > ?',
        [now, principalId, now],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.sessions_revoked',
          'success',
          JSON.stringify({ revokedCount: updated.rowCount }),
          now,
        ],
      );
      return { revoked: true as const, revokedCount: updated.rowCount };
    });
  }

  async revokeSession(
    principalId: string,
    sessionId: string,
  ): Promise<{ revoked: true }> {
    const now = Date.now();
    const result = await this.database.transaction(async (query) => {
      const updated = await query(
        'UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND principal_id = ? AND revoked_at IS NULL',
        [now, sessionId, principalId],
      );
      if (updated.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.session_revoked',
          'success',
          JSON.stringify({ sessionId }),
          now,
        ],
      );
      return true;
    });
    if (!result) throw new NotFoundException('Active session not found');
    return { revoked: true };
  }

  async disableTotp(
    principalId: string,
    input: { currentPassword: string; code?: string; recoveryCode?: string },
  ): Promise<{ disabled: true }> {
    if (Boolean(input.code) === Boolean(input.recoveryCode)) {
      throw new UnprocessableEntityException('Provide exactly one MFA code');
    }
    const credentials = await this.database.query<{ secret_hash: string }>(
      "SELECT secret_hash FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
      [principalId],
    );
    const credential = credentials.rows[0];
    if (
      !credential ||
      !(await verify(credential.secret_hash, input.currentPassword).catch(
        () => false,
      ))
    ) {
      throw new UnauthorizedException('Reauthentication required');
    }

    const factors = await this.database.query<{
      id: string;
      encrypted_secret: string;
      last_used_step: number | null;
    }>(
      'SELECT id, encrypted_secret, last_used_step FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
      [principalId],
    );
    const factor = factors.rows[0];
    if (!factor) {
      throw new UnprocessableEntityException('TOTP is not enabled');
    }

    const now = Date.now();
    if (input.code) {
      const check = verifyTotp(
        decryptSecret(factor.encrypted_secret),
        input.code,
        now,
      );
      if (
        !check.valid ||
        (factor.last_used_step !== null && check.step <= factor.last_used_step)
      ) {
        await this.recordMfaFailure(principalId, 'totp_disable');
        throw new UnauthorizedException(
          'Invalid or already used authenticator code',
        );
      }
    }

    await this.database.transaction(async (query) => {
      const policyRows = await query<{
        require_admin_strong_auth: boolean | number;
      }>(
        "SELECT require_admin_strong_auth FROM security_policies WHERE id = 'default' LIMIT 1",
      );
      if (policyRows.rows[0]?.require_admin_strong_auth) {
        const principalRows = await query<{ role: string }>(
          'SELECT role FROM principals WHERE id = ? LIMIT 1',
          [principalId],
        );
        if (principalRows.rows[0]?.role === 'admin') {
          const passkeyRows = await query<{ id: string }>(
            'SELECT id FROM passkey_credentials WHERE principal_id = ? LIMIT 1',
            [principalId],
          );
          if (passkeyRows.rows.length === 0) {
            throw new ConflictException(
              'Cannot disable TOTP without a registered passkey while administrator MFA/passkey enforcement is enabled',
            );
          }
        }
      }
      if (input.recoveryCode) {
        const consumedCode = await query(
          'UPDATE mfa_recovery_codes SET consumed_at = ? WHERE principal_id = ? AND code_hash = ? AND consumed_at IS NULL',
          [now, principalId, digest(input.recoveryCode.trim().toUpperCase())],
        );
        if (consumedCode.rowCount !== 1) {
          throw new UnauthorizedException(
            'Invalid or already used recovery code',
          );
        }
      }
      await query('DELETE FROM mfa_recovery_codes WHERE principal_id = ?', [
        principalId,
      ]);
      await query('DELETE FROM mfa_totp_factors WHERE principal_id = ?', [
        principalId,
      ]);
      await query(
        'UPDATE mfa_login_challenges SET consumed_at = ? WHERE principal_id = ? AND consumed_at IS NULL',
        [now, principalId],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.mfa_disabled',
          'success',
          JSON.stringify({ factor: 'totp' }),
          now,
        ],
      );
    });

    return { disabled: true };
  }

  async regenerateRecoveryCodes(
    principalId: string,
    currentPassword: string,
  ): Promise<{ recoveryCodes: string[] }> {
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

    const factors = await this.database.query<{ id: string }>(
      'SELECT id FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
      [principalId],
    );
    if (factors.rows.length === 0) {
      throw new UnprocessableEntityException('TOTP is not enabled');
    }

    const recoveryCodes = Array.from({ length: MFA_RECOVERY_CODE_COUNT }, () =>
      randomBytes(10).toString('hex').toUpperCase(),
    );
    const now = Date.now();
    await this.database.transaction(async (query) => {
      await query('DELETE FROM mfa_recovery_codes WHERE principal_id = ?', [
        principalId,
      ]);
      for (const code of recoveryCodes) {
        await query(
          'INSERT INTO mfa_recovery_codes (id, principal_id, code_hash, consumed_at, created_at) VALUES (?, ?, ?, NULL, ?)',
          [randomUUID(), principalId, digest(code), now],
        );
      }
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.mfa_recovery_codes_regenerated',
          'success',
          JSON.stringify({ recoveryCodeCount: recoveryCodes.length }),
          now,
        ],
      );
    });

    return { recoveryCodes };
  }

  async resendVerificationEmail(
    emailInput: string,
  ): Promise<{ accepted: true }> {
    const email = normalizeEmail(emailInput);
    const lookup = await this.database.query<{
      id: string;
      verified_at: number | null;
      status: string;
    }>(
      `SELECT p.id, e.verified_at, p.status
       FROM email_addresses e
       INNER JOIN principals p ON p.id = e.principal_id
       WHERE e.normalized_email = ? LIMIT 1`,
      [email],
    );
    const record = lookup.rows[0];
    if (record && record.status === 'active' && record.verified_at === null) {
      const appUrl = publicAppUrl();
      const verificationToken = createOpaqueToken();
      const now = Date.now();
      const { policy } = await loadSecurityPolicy(
        this.database.query.bind(this.database),
      );
      await this.database.transaction(async (query) => {
        await query(
          'UPDATE email_verification_tokens SET consumed_at = ? WHERE principal_id = ? AND consumed_at IS NULL',
          [now, record.id],
        );
        await query(
          'INSERT INTO email_verification_tokens (id, principal_id, token_hash, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
          [
            randomUUID(),
            record.id,
            digest(verificationToken),
            now + policy.emailVerificationTtlMs,
            now,
          ],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            record.id,
            'identity.verification_resent',
            'success',
            JSON.stringify({ method: 'email' }),
            now,
          ],
        );
      });
      const link = `${appUrl}/verify-email?token=${encodeURIComponent(verificationToken)}`;
      await this.sendEmailWithoutAccountDisclosure(
        record.id,
        {
          to: email,
          subject: 'Verify your Momken Auth email',
          text: `Verify your email address by opening this link: ${link}\nThis link expires in ${formatTtlDuration(policy.emailVerificationTtlMs)}.`,
        },
        'email_verification',
      );
    }
    return { accepted: true };
  }

  async updateProfile(
    principalId: string,
    displayName?: string,
  ): Promise<{
    principalId: string;
    role: string;
    email: string | null;
    displayName: string | null;
  }> {
    const normalizedName = displayName?.trim() || null;
    const now = Date.now();
    await this.database.transaction(async (query) => {
      await query(
        'UPDATE principals SET display_name = ?, updated_at = ? WHERE id = ?',
        [normalizedName, now, principalId],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'identity.profile_updated',
          'success',
          JSON.stringify({ hasDisplayName: normalizedName !== null }),
          now,
        ],
      );
    });
    return this.getPrincipalProfile(principalId);
  }

  async changePassword(
    principalId: string,
    currentPassword: string,
    newPassword: string,
    currentSessionToken: string,
  ): Promise<{ changed: true }> {
    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'New password must be different from current password',
      );
    }
    const [{ policy }, principalLookup] = await Promise.all([
      loadSecurityPolicy(this.database.query.bind(this.database)),
      this.database.query<{
        secret_hash: string;
        updated_at: number | string | null;
        display_name: string | null;
        email: string | null;
      }>(
        `SELECT c.secret_hash, c.updated_at, p.display_name, e.email
         FROM credentials c
         INNER JOIN principals p ON p.id = c.principal_id
         LEFT JOIN email_addresses e ON e.principal_id = p.id
         WHERE c.principal_id = ? AND c.kind = 'password' LIMIT 1`,
        [principalId],
      ),
    ]);
    const credential = principalLookup.rows[0];
    if (
      !credential ||
      !(await verify(credential.secret_hash, currentPassword).catch(
        () => false,
      ))
    ) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const now = Date.now();
    const minAgeRetryAt = getPasswordMinAgeRetryAt(
      credential.updated_at,
      policy.passwordMinAgeHours,
      policy.passwordMaxAgeDays,
      now,
    );
    if (minAgeRetryAt) {
      throw new BadRequestException(
        `Password was changed recently and cannot be changed again until ${minAgeRetryAt.toISOString()}`,
      );
    }

    const passwordCheck = validatePasswordAgainstPolicy(newPassword, policy, {
      email: credential.email,
      displayName: credential.display_name,
    });
    if (!passwordCheck.valid) {
      throw new BadRequestException(passwordCheck.errors[0]);
    }

    const passwordHash = await hash(newPassword, ARGON2_OPTIONS);
    await this.database.transaction(async (query) => {
      await assertPasswordNotReused(
        query,
        principalId,
        newPassword,
        policy.passwordHistoryCount,
        credential.secret_hash,
      );
      await query(
        "UPDATE credentials SET secret_hash = ?, updated_at = ? WHERE principal_id = ? AND kind = 'password'",
        [passwordHash, now, principalId],
      );
      await recordPasswordHistory(query, principalId, passwordHash, now);
      await query(
        'UPDATE auth_sessions SET revoked_at = ? WHERE principal_id = ? AND revoked_at IS NULL AND token_hash <> ?',
        [now, principalId, digest(currentSessionToken)],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.password_changed',
          'success',
          JSON.stringify({ otherSessionsRevoked: true }),
          now,
        ],
      );
    });

    return { changed: true };
  }

  async listPrincipalGrants(principalId: string): Promise<{
    grants: Array<{
      id: string;
      clientId: string;
      clientName: string;
      scope: string;
      createdAt: Date;
    }>;
  }> {
    const rows = await this.database.query<{
      id: string;
      client_id: string;
      client_name: string;
      scope: string;
      created_at: number;
    }>(
      `SELECT f.id, f.client_id, c.name AS client_name, f.scope, f.created_at
       FROM oauth_token_families f
       INNER JOIN application_clients c ON c.client_id = f.client_id
       WHERE f.principal_id = ? AND f.revoked_at IS NULL
       ORDER BY f.created_at DESC`,
      [principalId],
    );
    return {
      grants: rows.rows.map((row) => ({
        id: row.id,
        clientId: row.client_id,
        clientName: row.client_name,
        scope: row.scope,
        createdAt: new Date(row.created_at),
      })),
    };
  }

  async revokePrincipalGrant(
    principalId: string,
    familyId: string,
  ): Promise<{ revoked: true }> {
    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const familyRows = await query<{ client_id: string }>(
        'SELECT client_id FROM oauth_token_families WHERE id = ? AND principal_id = ? AND revoked_at IS NULL LIMIT 1',
        [familyId, principalId],
      );
      const family = familyRows.rows[0];
      if (!family) return false;
      const result = await query(
        'UPDATE oauth_token_families SET revoked_at = ? WHERE id = ? AND principal_id = ? AND revoked_at IS NULL',
        [now, familyId, principalId],
      );
      if (result.rowCount !== 1) return false;
      await query(
        'UPDATE oauth_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL',
        [now, familyId],
      );
      await query(
        'UPDATE oauth_consents SET revoked_at = ?, updated_at = ? WHERE principal_id = ? AND client_id = ? AND revoked_at IS NULL',
        [now, now, principalId, family.client_id],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'oauth.grant_revoked',
          'success',
          JSON.stringify({ familyId, clientId: family.client_id }),
          now,
        ],
      );
      return true;
    });
    if (!updated) throw new NotFoundException('Active grant not found');
    return { revoked: true };
  }

  async createQrLoginSession(userAgent?: string): Promise<{
    qrSessionId: string;
    pollSecret: string;
    code: string;
    approveUrl: string;
    expiresAt: Date;
  }> {
    const qrSessionId = randomUUID();
    const pollSecret = createOpaqueToken();
    const code = createOpaqueToken();
    const now = Date.now();
    const expiresAt = now + QR_LOGIN_TTL_MS;
    const cleanAgent = userAgent?.trim().slice(0, 160) || null;
    const appUrl = publicAppUrl();

    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO qr_login_sessions
         (id, poll_token_hash, code_hash, status, approved_by_principal_id, user_agent, expires_at, consumed_at, created_at)
         VALUES (?, ?, ?, 'pending', NULL, ?, ?, NULL, ?)`,
        [
          qrSessionId,
          digest(pollSecret),
          digest(code),
          cleanAgent,
          expiresAt,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, NULL, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          'auth.qr_login_created',
          'pending',
          JSON.stringify({ qrSessionId }),
          now,
        ],
      );
    });

    return {
      qrSessionId,
      pollSecret,
      code,
      approveUrl: `${appUrl}/qr-approve?code=${encodeURIComponent(code)}`,
      expiresAt: new Date(expiresAt),
    };
  }

  async inspectQrLoginCode(code: string): Promise<{
    status: 'pending' | 'approved' | 'denied' | 'consumed' | 'expired';
    userAgent: string | null;
    expiresAt: Date;
    createdAt: Date;
  }> {
    const rows = await this.database.query<{
      status: string;
      user_agent: string | null;
      expires_at: number;
      created_at: number;
    }>(
      'SELECT status, user_agent, expires_at, created_at FROM qr_login_sessions WHERE code_hash = ? LIMIT 1',
      [digest(code)],
    );
    const record = rows.rows[0];
    if (!record) {
      throw new NotFoundException('QR sign-in request not found');
    }
    const isExpired = record.expires_at <= Date.now();
    const normalizedStatus =
      isExpired && record.status === 'pending'
        ? 'expired'
        : (record.status as
            'pending' | 'approved' | 'denied' | 'consumed' | 'expired');
    return {
      status: normalizedStatus,
      userAgent: record.user_agent,
      expiresAt: new Date(record.expires_at),
      createdAt: new Date(record.created_at),
    };
  }

  async approveQrLogin(
    principalId: string,
    code: string,
  ): Promise<{ approved: true }> {
    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const principalsRows = await query<{ status: string }>(
        'SELECT status FROM principals WHERE id = ? LIMIT 1',
        [principalId],
      );
      if (principalsRows.rows[0]?.status !== 'active') {
        throw new UnauthorizedException('Principal is inactive');
      }
      const result = await query(
        "UPDATE qr_login_sessions SET status = 'approved', approved_by_principal_id = ? WHERE code_hash = ? AND status = 'pending' AND expires_at > ?",
        [principalId, digest(code), now],
      );
      if (result.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.qr_login_approved',
          'success',
          JSON.stringify({}),
          now,
        ],
      );
      return true;
    });
    if (!updated) {
      throw new UnprocessableEntityException(
        'QR sign-in request is invalid, already processed, or expired',
      );
    }
    return { approved: true };
  }

  async denyQrLogin(
    principalId: string,
    code: string,
  ): Promise<{ denied: true }> {
    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const result = await query(
        "UPDATE qr_login_sessions SET status = 'denied' WHERE code_hash = ? AND status = 'pending' AND expires_at > ?",
        [digest(code), now],
      );
      if (result.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.qr_login_denied',
          'success',
          JSON.stringify({}),
          now,
        ],
      );
      return true;
    });
    if (!updated) {
      throw new UnprocessableEntityException(
        'QR sign-in request is invalid, already processed, or expired',
      );
    }
    return { denied: true };
  }

  async pollQrLogin(
    qrSessionId: string,
    pollSecret: string,
  ): Promise<
    | { status: 'pending'; expiresAt: Date }
    | { status: 'denied' | 'expired' }
    | {
        status: 'authenticated';
        token: string;
        expiresAt: Date;
        principalId: string;
      }
  > {
    const now = Date.now();
    const rows = await this.database.query<{
      id: string;
      status: string;
      approved_by_principal_id: string | null;
      expires_at: number;
    }>(
      'SELECT id, status, approved_by_principal_id, expires_at FROM qr_login_sessions WHERE id = ? AND poll_token_hash = ? LIMIT 1',
      [qrSessionId, digest(pollSecret)],
    );
    const record = rows.rows[0];
    if (!record) {
      throw new UnauthorizedException('Invalid QR sign-in session');
    }
    if (record.expires_at <= now || record.status === 'consumed') {
      return { status: 'expired' };
    }
    if (record.status === 'denied') {
      return { status: 'denied' };
    }
    if (record.status === 'pending' || !record.approved_by_principal_id) {
      return { status: 'pending', expiresAt: new Date(record.expires_at) };
    }

    const sessionToken = createOpaqueToken();
    let sessionExpiresAt = now;
    const principalId = record.approved_by_principal_id;

    await this.database.transaction(async (query) => {
      const { policy } = await loadSecurityPolicy(query);
      sessionExpiresAt = now + policy.sessionAbsoluteTtlMs;
      const principalRow = await query<{ status: string }>(
        'SELECT status FROM principals WHERE id = ? LIMIT 1',
        [principalId],
      );
      if (principalRow.rows[0]?.status !== 'active') {
        throw new UnauthorizedException('Approved principal is inactive');
      }
      const consumed = await query(
        "UPDATE qr_login_sessions SET status = 'consumed', consumed_at = ? WHERE id = ? AND status = 'approved' AND expires_at > ?",
        [now, record.id, now],
      );
      if (consumed.rowCount !== 1) {
        throw new UnauthorizedException('QR sign-in session already consumed');
      }
      const evictedSessions = await enforceConcurrentSessionLimit(
        query,
        principalId,
        policy.maxConcurrentSessions,
        now,
      );
      await query(
        'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, last_activity_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)',
        [
          randomUUID(),
          principalId,
          digest(sessionToken),
          sessionExpiresAt,
          now,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.login',
          'success',
          JSON.stringify({
            method: 'qr_code',
            qrSessionId: record.id,
            ...(evictedSessions > 0 ? { evictedSessions } : {}),
          }),
          now,
        ],
      );
    });

    return {
      status: 'authenticated',
      token: sessionToken,
      expiresAt: new Date(sessionExpiresAt),
      principalId,
    };
  }

  async logout(token: string): Promise<void> {
    await this.database.query(
      'UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
      [Date.now(), digest(token)],
    );
  }

  private async assertAccountNotLocked(principalId: string): Promise<void> {
    const now = Date.now();
    const windowStart = now - LOCKOUT_WINDOW_MS;
    const rows = await this.database.query<{
      event_type: string;
      outcome: string;
    }>(
      `SELECT event_type, outcome
       FROM audit_events
       WHERE actor_principal_id = ?
         AND occurred_at > ?
         AND (
           (event_type IN ('auth.login', 'auth.mfa_challenge') AND outcome = 'failure')
           OR (event_type IN ('auth.login', 'auth.password_reset_completed') AND outcome = 'success')
         )
       ORDER BY occurred_at DESC
       LIMIT 20`,
      [principalId, windowStart],
    );

    let consecutiveFailures = 0;
    for (const row of rows.rows) {
      if (row.outcome === 'success') break;
      consecutiveFailures += 1;
    }

    if (consecutiveFailures >= LOCKOUT_MAX_FAILURES) {
      await this.database.query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.lockout_triggered',
          'failure',
          JSON.stringify({ consecutiveFailures }),
          now,
        ],
      );
      throw new HttpException(
        'Too many failed sign-in attempts. Try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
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
