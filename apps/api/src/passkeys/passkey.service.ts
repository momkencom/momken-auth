import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID, createHash, randomBytes } from 'node:crypto';
import { verify } from '@node-rs/argon2';
import { DatabaseService } from '../database/database.service.js';
import {
  enforceConcurrentSessionLimit,
  resolveSessionPolicy,
} from '../auth/session-policy.js';
import {
  WEBAUTHN_ADAPTER,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  type WebAuthnAdapter,
} from './webauthn.adapter.js';

const PASSKEY_CHALLENGE_TTL_MS = 5 * 60 * 1000;

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function webAuthnConfig() {
  const rpId =
    process.env.WEBAUTHN_RP_ID ??
    (process.env.NODE_ENV === 'production' ? '' : 'localhost');
  const origin =
    process.env.WEBAUTHN_ORIGIN ??
    (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
  const rpName = process.env.WEBAUTHN_RP_NAME?.trim() || 'Momken Auth';
  if (!rpId || !origin) {
    throw new Error('WEBAUTHN_RP_ID and WEBAUTHN_ORIGIN are required');
  }
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    throw new Error('WEBAUTHN_ORIGIN must be a valid origin URL');
  }
  if (
    parsed.origin !== origin ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error(
      'WEBAUTHN_ORIGIN must be an origin without path, credentials, query, or fragment',
    );
  }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('WEBAUTHN_ORIGIN must use HTTPS in production');
  }
  const hostname = parsed.hostname.toLowerCase();
  const normalizedRpId = rpId.toLowerCase();
  if (hostname !== normalizedRpId && !hostname.endsWith(`.${normalizedRpId}`)) {
    throw new Error('WEBAUTHN_RP_ID must match WEBAUTHN_ORIGIN');
  }
  if (process.env.NODE_ENV === 'production' && normalizedRpId === 'localhost') {
    throw new Error('WEBAUTHN_RP_ID cannot be localhost in production');
  }
  return { rpId: normalizedRpId, origin, rpName };
}

function createChallengeHash(challenge: string): string {
  return digest(challenge);
}

@Injectable()
export class PasskeyService {
  constructor(
    private readonly database: DatabaseService,
    @Inject(WEBAUTHN_ADAPTER) private readonly webauthn: WebAuthnAdapter,
  ) {}

  async beginRegistration(principalId: string, currentPassword: string) {
    const config = webAuthnConfig();
    const rows = await this.database.query<{
      subject: string;
      display_name: string | null;
      email: string;
      secret_hash: string;
      status: string;
    }>(
      `SELECT p.subject, p.display_name, p.status, e.email, c.secret_hash
       FROM principals p
       INNER JOIN email_addresses e ON e.principal_id = p.id
       INNER JOIN credentials c ON c.principal_id = p.id AND c.kind = 'password'
       WHERE p.id = ? AND e.verified_at IS NOT NULL LIMIT 1`,
      [principalId],
    );
    const principal = rows.rows[0];
    if (
      !principal ||
      principal.status !== 'active' ||
      !(await verify(principal.secret_hash, currentPassword).catch(() => false))
    ) {
      throw new UnauthorizedException('Reauthentication required');
    }
    const existing = await this.database.query<{
      credential_id: string;
      transports_json: string;
    }>(
      'SELECT credential_id, transports_json FROM passkey_credentials WHERE principal_id = ?',
      [principalId],
    );
    const options = await this.webauthn.generateRegistrationOptions({
      rpName: config.rpName,
      rpID: config.rpId,
      userID: Buffer.from(principalId),
      userName: principal.email,
      userDisplayName: principal.display_name || principal.email,
      attestationType: 'none',
      timeout: 60_000,
      excludeCredentials: existing.rows.map((credential) => ({
        id: credential.credential_id,
        transports: JSON.parse(credential.transports_json) as string[],
      })),
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
      },
    });
    const challengeId = await this.saveChallenge(
      principalId,
      options.challenge,
      'registration',
    );
    return { options, challengeId };
  }

  async finishRegistration(
    principalId: string,
    challengeId: string,
    response: RegistrationResponseJSON,
    name: string,
  ): Promise<{ registered: true; credentialId: string }> {
    const config = webAuthnConfig();
    const normalizedName = name.trim();
    if (!normalizedName)
      throw new UnprocessableEntityException('Passkey name is required');
    const challenge = await this.consumeChallenge(
      challengeId,
      principalId,
      'registration',
    );
    let verification;
    try {
      verification = await this.webauthn.verifyRegistrationResponse({
        response,
        expectedChallenge: (value) =>
          createChallengeHash(value) === challenge.challenge_hash,
        expectedOrigin: config.origin,
        expectedRPID: config.rpId,
        requireUserVerification: true,
      });
    } catch {
      throw new UnauthorizedException(
        'Passkey registration verification failed',
      );
    }
    if (!verification.verified || !verification.registrationInfo.userVerified) {
      throw new UnauthorizedException(
        'Passkey registration verification failed',
      );
    }
    const credential = verification.registrationInfo.credential;
    const now = Date.now();
    try {
      await this.database.transaction(async (query) => {
        await query(
          `INSERT INTO passkey_credentials
           (id, principal_id, credential_id, public_key, counter, transports_json, device_type, backed_up, name, created_at, last_used_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [
            randomUUID(),
            principalId,
            credential.id,
            Buffer.from(credential.publicKey).toString('base64url'),
            credential.counter,
            JSON.stringify(credential.transports ?? []),
            verification.registrationInfo.credentialDeviceType,
            verification.registrationInfo.credentialBackedUp,
            normalizedName,
            now,
          ],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            principalId,
            'auth.passkey_registered',
            'success',
            JSON.stringify({
              deviceType: verification.registrationInfo.credentialDeviceType,
              backedUp: verification.registrationInfo.credentialBackedUp,
            }),
            now,
          ],
        );
      });
    } catch (error) {
      if (
        (error as { code?: string }).code === '23505' ||
        String(error).includes('UNIQUE constraint failed')
      ) {
        throw new ConflictException('This passkey is already registered');
      }
      throw error;
    }
    return { registered: true, credentialId: credential.id };
  }

  async beginAuthentication() {
    const config = webAuthnConfig();
    const options = await this.webauthn.generateAuthenticationOptions({
      rpID: config.rpId,
      timeout: 60_000,
      userVerification: 'required',
    });
    const challengeId = await this.saveChallenge(
      null,
      options.challenge,
      'authentication',
    );
    return { options, challengeId };
  }

  async finishAuthentication(
    challengeId: string,
    response: AuthenticationResponseJSON,
  ) {
    const config = webAuthnConfig();
    const rows = await this.database.query<{
      id: string;
      principal_id: string;
      credential_id: string;
      public_key: string;
      counter: number;
      transports_json: string;
      status: string;
      verified_at: number | null;
    }>(
      `SELECT pc.id, pc.principal_id, pc.credential_id, pc.public_key, pc.counter, pc.transports_json, p.status, e.verified_at
       FROM passkey_credentials pc
       INNER JOIN principals p ON p.id = pc.principal_id
       INNER JOIN email_addresses e ON e.principal_id = p.id AND e.verified_at IS NOT NULL
       WHERE pc.credential_id = ? LIMIT 1`,
      [response.id],
    );
    const passkey = rows.rows[0];
    if (
      !passkey ||
      passkey.status !== 'active' ||
      passkey.verified_at === null
    ) {
      throw new UnauthorizedException('Passkey authentication failed');
    }
    if (response.response.userHandle) {
      const userHandle = Buffer.from(
        response.response.userHandle,
        'base64url',
      ).toString();
      if (userHandle !== passkey.principal_id)
        throw new UnauthorizedException('Passkey authentication failed');
    }
    const challenge = await this.consumeChallenge(
      challengeId,
      null,
      'authentication',
    );
    let verification;
    try {
      verification = await this.webauthn.verifyAuthenticationResponse({
        response,
        expectedChallenge: (value) =>
          createChallengeHash(value) === challenge.challenge_hash,
        expectedOrigin: config.origin,
        expectedRPID: config.rpId,
        requireUserVerification: true,
        credential: {
          id: passkey.credential_id,
          publicKey: new Uint8Array(
            Buffer.from(passkey.public_key, 'base64url'),
          ),
          counter: passkey.counter,
          transports: JSON.parse(passkey.transports_json) as string[],
        },
      });
    } catch {
      throw new UnauthorizedException('Passkey authentication failed');
    }
    if (
      !verification.verified ||
      !verification.authenticationInfo.userVerified
    ) {
      throw new UnauthorizedException('Passkey authentication failed');
    }
    const now = Date.now();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = now + resolveSessionPolicy().absoluteTtlMs;
    try {
      await this.database.transaction(async (query) => {
        const updated = await query(
          'UPDATE passkey_credentials SET counter = ?, device_type = ?, backed_up = ?, last_used_at = ? WHERE id = ? AND counter = ?',
          [
            verification.authenticationInfo.newCounter,
            verification.authenticationInfo.credentialDeviceType,
            verification.authenticationInfo.credentialBackedUp,
            now,
            passkey.id,
            passkey.counter,
          ],
        );
        if (updated.rowCount !== 1)
          throw new UnauthorizedException('Passkey authentication failed');
        await enforceConcurrentSessionLimit(
          query,
          passkey.principal_id,
          now,
          resolveSessionPolicy().maxConcurrentSessions,
          resolveSessionPolicy().idleTimeoutMs,
        );
        await query(
          'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, last_activity_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)',
          [
            randomUUID(),
            passkey.principal_id,
            digest(token),
            expiresAt,
            now,
            now,
          ],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            passkey.principal_id,
            'auth.login',
            'success',
            JSON.stringify({
              method: 'passkey',
              credentialId: passkey.credential_id,
            }),
            now,
          ],
        );
      });
    } catch {
      throw new UnauthorizedException('Passkey authentication failed');
    }
    return { token, expiresAt: new Date(expiresAt) };
  }

  async listCredentials(principalId: string) {
    const result = await this.database.query<{
      credential_id: string;
      name: string;
      device_type: string;
      backed_up: boolean | number;
      created_at: number;
      last_used_at: number | null;
    }>(
      'SELECT credential_id, name, device_type, backed_up, created_at, last_used_at FROM passkey_credentials WHERE principal_id = ? ORDER BY created_at DESC',
      [principalId],
    );
    return result.rows.map((row) => ({
      credentialId: row.credential_id,
      name: row.name,
      deviceType: row.device_type,
      backedUp: Boolean(row.backed_up),
      createdAt: new Date(row.created_at),
      lastUsedAt: row.last_used_at === null ? null : new Date(row.last_used_at),
    }));
  }

  async renameCredential(
    principalId: string,
    credentialId: string,
    name: string,
  ): Promise<{ renamed: true; credentialId: string; name: string }> {
    const normalizedName = name.trim();
    if (!normalizedName || normalizedName.length > 80) {
      throw new UnprocessableEntityException(
        'Passkey name must be between 1 and 80 characters',
      );
    }
    const now = Date.now();
    const renamed = await this.database.transaction(async (query) => {
      const updated = await query(
        'UPDATE passkey_credentials SET name = ? WHERE principal_id = ? AND credential_id = ?',
        [normalizedName, principalId, credentialId],
      );
      if (updated.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.passkey_renamed',
          'success',
          JSON.stringify({ credentialId, name: normalizedName }),
          now,
        ],
      );
      return true;
    });
    if (!renamed) {
      throw new NotFoundException('Passkey not found');
    }
    return { renamed: true, credentialId, name: normalizedName };
  }

  async removeCredential(
    principalId: string,
    credentialId: string,
    currentPassword: string,
  ): Promise<{ removed: true }> {
    const owned = await this.database.query<{ credential_id: string }>(
      'SELECT credential_id FROM passkey_credentials WHERE principal_id = ? AND credential_id = ? LIMIT 1',
      [principalId, credentialId],
    );
    if (!owned.rows[0])
      throw new UnprocessableEntityException('Passkey not found');
    const credentials = await this.database.query<{ secret_hash: string }>(
      "SELECT secret_hash FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
      [principalId],
    );
    if (
      !credentials.rows[0] ||
      !(await verify(credentials.rows[0].secret_hash, currentPassword).catch(
        () => false,
      ))
    ) {
      throw new UnauthorizedException('Reauthentication required');
    }
    const now = Date.now();
    const result = await this.database.transaction(async (query) => {
      const policyRows = await query<{
        require_admin_strong_auth: boolean | number;
      }>(
        "SELECT require_admin_strong_auth FROM security_policies WHERE id = 'default' LIMIT 1",
      );
      const policyEnforced = Boolean(
        policyRows.rows[0]?.require_admin_strong_auth,
      );
      if (policyEnforced) {
        const principalRows = await query<{ role: string }>(
          'SELECT role FROM principals WHERE id = ? LIMIT 1',
          [principalId],
        );
        if (principalRows.rows[0]?.role === 'admin') {
          const [otherPasskeys, totpRows] = await Promise.all([
            query<{ total: number }>(
              'SELECT COUNT(*) AS total FROM passkey_credentials WHERE principal_id = ? AND credential_id <> ?',
              [principalId, credentialId],
            ),
            query<{ id: string }>(
              'SELECT id FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
              [principalId],
            ),
          ]);
          const remainingPasskeys = Number(otherPasskeys.rows[0]?.total ?? 0);
          if (remainingPasskeys === 0 && totpRows.rows.length === 0) {
            throw new ConflictException(
              'Cannot remove your last passkey while administrator MFA/passkey enforcement is enabled',
            );
          }
        }
      }
      const deleted = await query(
        'DELETE FROM passkey_credentials WHERE principal_id = ? AND credential_id = ?',
        [principalId, credentialId],
      );
      if (deleted.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'auth.passkey_removed',
          'success',
          JSON.stringify({ credentialId }),
          now,
        ],
      );
      return true;
    });
    if (!result) throw new UnprocessableEntityException('Passkey not found');
    return { removed: true };
  }

  private async saveChallenge(
    principalId: string | null,
    challenge: string,
    type: 'registration' | 'authentication',
  ): Promise<string> {
    const now = Date.now();
    const id = randomUUID();
    await this.database.query(
      'DELETE FROM passkey_challenges WHERE expires_at <= ? OR consumed_at < ?',
      [now, now - 24 * 60 * 60 * 1000],
    );
    await this.database.query(
      'INSERT INTO passkey_challenges (id, principal_id, challenge_hash, challenge_type, expires_at, consumed_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)',
      [
        id,
        principalId,
        createChallengeHash(challenge),
        type,
        now + PASSKEY_CHALLENGE_TTL_MS,
        now,
      ],
    );
    return id;
  }

  private async consumeChallenge(
    challengeId: string,
    principalId: string | null,
    type: 'registration' | 'authentication',
  ) {
    const now = Date.now();
    return this.database.transaction(async (query) => {
      const rows = await query<{ id: string; challenge_hash: string }>(
        `SELECT id, challenge_hash FROM passkey_challenges
         WHERE id = ? AND ${principalId === null ? 'principal_id IS NULL' : 'principal_id = ?'}
           AND challenge_type = ? AND consumed_at IS NULL AND expires_at > ?
         LIMIT 1`,
        principalId === null
          ? [challengeId, type, now]
          : [challengeId, principalId, type, now],
      );
      const challenge = rows.rows[0];
      if (!challenge)
        throw new UnauthorizedException('Invalid or expired passkey challenge');
      const consumed = await query(
        'UPDATE passkey_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?',
        [now, challenge.id, now],
      );
      if (consumed.rowCount !== 1)
        throw new UnauthorizedException('Invalid or expired passkey challenge');
      return challenge;
    });
  }
}
