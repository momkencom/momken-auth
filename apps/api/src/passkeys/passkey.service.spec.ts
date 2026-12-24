import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { DatabaseService } from '../database/database.service.js';
import { hash } from '@node-rs/argon2';
import { ARGON2_OPTIONS } from '../auth/auth.service.js';
import { PasskeyService } from './passkey.service.js';
import type { WebAuthnAdapter } from './webauthn.adapter.js';

const registrationResponse = (id: string) => ({
  id,
  rawId: id,
  type: 'public-key' as const,
  response: {
    clientDataJSON: 'Y2xpZW50',
    attestationObject: 'YXR0ZXN0YXRpb24=',
  },
  clientExtensionResults: {},
  authenticatorAttachment: 'platform' as const,
});
const authenticationResponse = (id: string) => ({
  id,
  rawId: id,
  type: 'public-key' as const,
  response: {
    clientDataJSON: 'Y2xpZW50',
    authenticatorData: 'YXV0aA==',
    signature: 'c2ln',
    userHandle: Buffer.from('principal-1').toString('base64url'),
  },
  clientExtensionResults: {},
  authenticatorAttachment: 'platform' as const,
});

describe('PasskeyService', () => {
  let database: DatabaseService;
  let service: PasskeyService;
  let oldNodeEnv: string | undefined;
  let oldDatabaseUrl: string | undefined;
  let oldRpId: string | undefined;
  let oldOrigin: string | undefined;
  const calls: string[] = [];
  const adapter: WebAuthnAdapter = {
    generateRegistrationOptions: async (options) => {
      calls.push(`registration:${options.rpID}`);
      return {
        challenge: 'registration-challenge',
        rp: { name: options.rpName, id: options.rpID },
        user: {
          id: Buffer.from(options.userID!).toString('base64url'),
          name: options.userName,
          displayName: options.userDisplayName ?? '',
        },
        pubKeyCredParams: [],
        timeout: 60000,
        attestation: 'none',
        excludeCredentials: options.excludeCredentials ?? [],
        authenticatorSelection: options.authenticatorSelection ?? {},
      } as never;
    },
    verifyRegistrationResponse: async (options) => {
      calls.push(
        `verify-registration:${String(await (typeof options.expectedChallenge === 'function' ? options.expectedChallenge('registration-challenge') : options.expectedChallenge))}`,
      );
      return {
        verified: true,
        registrationInfo: {
          credential: {
            id: 'credential-1',
            publicKey: new Uint8Array([1, 2, 3]),
            counter: 0,
          },
          credentialDeviceType: 'multiDevice',
          credentialBackedUp: true,
          userVerified: true,
          fmt: 'none',
          aaguid: '00000000-0000-0000-0000-000000000000',
          credentialType: 'public-key',
          attestationObject: new Uint8Array(),
          origin: 'https://auth.example.com',
          rpID: 'auth.example.com',
        },
      } as never;
    },
    generateAuthenticationOptions: async (options) => {
      calls.push(`authentication:${options.rpID}`);
      return {
        challenge: 'authentication-challenge',
        timeout: 60000,
        rpId: options.rpID,
        userVerification: options.userVerification ?? 'required',
        ...(options.allowCredentials
          ? { allowCredentials: options.allowCredentials }
          : {}),
      } as never;
    },
    verifyAuthenticationResponse: async (options) => {
      calls.push(
        `verify-authentication:${String(await (typeof options.expectedChallenge === 'function' ? options.expectedChallenge('authentication-challenge') : options.expectedChallenge))}`,
      );
      return {
        verified: true,
        authenticationInfo: {
          credentialID: 'credential-1',
          newCounter: 1,
          userVerified: true,
          credentialDeviceType: 'multiDevice',
          credentialBackedUp: true,
          origin: 'https://auth.example.com',
          rpID: 'auth.example.com',
        },
      } as never;
    },
  };

  beforeEach(async () => {
    oldNodeEnv = process.env.NODE_ENV;
    oldDatabaseUrl = process.env.DATABASE_URL;
    oldRpId = process.env.WEBAUTHN_RP_ID;
    oldOrigin = process.env.WEBAUTHN_ORIGIN;
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/passkeys.sqlite';
    process.env.WEBAUTHN_RP_ID = 'auth.example.com';
    process.env.WEBAUTHN_ORIGIN = 'https://auth.example.com';
    calls.length = 0;
    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();
    const now = Date.now();
    await database.query(
      "INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'member', 'active', ?, ?)",
      ['principal-1', 'subject-1', 'Passkey User', now, now],
    );
    await database.query(
      'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [
        'email-1',
        'principal-1',
        'user@example.com',
        'user@example.com',
        now,
        now,
      ],
    );
    await database.query(
      "INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, 'password', ?, ?, ?)",
      [
        'password-1',
        'principal-1',
        await hash('a-strong-test-password', ARGON2_OPTIONS),
        now,
        now,
      ],
    );
    service = new PasskeyService(database, adapter);
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    for (const [key, value] of [
      ['NODE_ENV', oldNodeEnv],
      ['DATABASE_URL', oldDatabaseUrl],
      ['WEBAUTHN_RP_ID', oldRpId],
      ['WEBAUTHN_ORIGIN', oldOrigin],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('requires password reauthentication and stores a one-use registration challenge', async () => {
    await expect(
      service.beginRegistration('principal-1', 'wrong-password'),
    ).rejects.toThrow('Reauthentication required');
    const result = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    expect(result.options.challenge).toBe('registration-challenge');
    expect(result.challengeId).toBeTruthy();
    const challenges = await database.query<{
      challenge_type: string;
      consumed_at: number | null;
    }>('SELECT challenge_type, consumed_at FROM passkey_challenges');
    expect(challenges.rows).toEqual([
      { challenge_type: 'registration', consumed_at: null },
    ]);
    expect(calls).toContain('registration:auth.example.com');
  });

  it('passes optional authenticatorAttachment while enforcing resident key and user verification', async () => {
    const platform = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
      'platform',
    );
    expect(platform.options.authenticatorSelection).toEqual({
      residentKey: 'required',
      userVerification: 'required',
      authenticatorAttachment: 'platform',
    });

    const crossPlatform = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
      'cross-platform',
    );
    expect(crossPlatform.options.authenticatorSelection).toEqual({
      residentKey: 'required',
      userVerification: 'required',
      authenticatorAttachment: 'cross-platform',
    });

    const anyAttachment = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    expect(anyAttachment.options.authenticatorSelection).toEqual({
      residentKey: 'required',
      userVerification: 'required',
    });
  });

  it('registers a verified passkey and exposes metadata without the public key', async () => {
    const started = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    const result = await service.finishRegistration(
      'principal-1',
      started.challengeId,
      registrationResponse('credential-1'),
      'My phone',
    );
    expect(result).toEqual({ registered: true, credentialId: 'credential-1' });
    const listed = await service.listCredentials('principal-1');
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      name: 'My phone',
      deviceType: 'multiDevice',
      backedUp: true,
    });
    expect(listed[0]).not.toHaveProperty('publicKey');
  });

  it('rejects registration challenge reuse', async () => {
    const started = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      started.challengeId,
      registrationResponse('credential-1'),
      'Phone',
    );
    await expect(
      service.finishRegistration(
        'principal-1',
        started.challengeId,
        registrationResponse('credential-2'),
        'Second',
      ),
    ).rejects.toThrow('Invalid or expired passkey challenge');
  });

  it('authenticates with a passkey, updates its counter, and issues a session', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'Phone',
    );
    const options = await service.beginAuthentication();
    expect(options.options.challenge).toBe('authentication-challenge');
    const session = await service.finishAuthentication(
      options.challengeId,
      authenticationResponse('credential-1'),
    );
    expect(session.token).toBeTruthy();
    expect(session.expiresAt).toBeInstanceOf(Date);
    const stored = await database.query<{ counter: number }>(
      'SELECT counter FROM passkey_credentials WHERE credential_id = ?',
      ['credential-1'],
    );
    expect(stored.rows[0]?.counter).toBe(1);
  });

  it('binds registration challenges to the authenticated principal', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await expect(
      service.finishRegistration(
        'another-principal',
        registration.challengeId,
        registrationResponse('credential-1'),
        'Phone',
      ),
    ).rejects.toThrow('Invalid or expired passkey challenge');
    await expect(
      service.finishRegistration(
        'principal-1',
        registration.challengeId,
        registrationResponse('credential-1'),
        'Phone',
      ),
    ).resolves.toEqual({ registered: true, credentialId: 'credential-1' });
  });

  it('rejects expired registration challenges', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await database.query(
      'UPDATE passkey_challenges SET expires_at = ? WHERE id = ?',
      [Date.now() - 1, registration.challengeId],
    );
    await expect(
      service.finishRegistration(
        'principal-1',
        registration.challengeId,
        registrationResponse('credential-1'),
        'Phone',
      ),
    ).rejects.toThrow('Invalid or expired passkey challenge');
  });

  it('rejects replay of an already consumed authentication challenge', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'Phone',
    );
    const authentication = await service.beginAuthentication();
    await service.finishAuthentication(
      authentication.challengeId,
      authenticationResponse('credential-1'),
    );
    await expect(
      service.finishAuthentication(
        authentication.challengeId,
        authenticationResponse('credential-1'),
      ),
    ).rejects.toThrow('Invalid or expired passkey challenge');
  });

  it('rejects a mismatched discoverable credential user handle', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'Phone',
    );
    const authentication = await service.beginAuthentication();
    const response = authenticationResponse('credential-1');
    response.response.userHandle =
      Buffer.from('another-principal').toString('base64url');
    await expect(
      service.finishAuthentication(authentication.challengeId, response),
    ).rejects.toThrow('Passkey authentication failed');
  });

  it('rejects a credential belonging to a disabled principal', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'Phone',
    );
    const authentication = await service.beginAuthentication();
    await database.query(
      "UPDATE principals SET status = 'suspended' WHERE id = ?",
      ['principal-1'],
    );
    await expect(
      service.finishAuthentication(
        authentication.challengeId,
        authenticationResponse('credential-1'),
      ),
    ).rejects.toThrow('Passkey authentication failed');
  });

  it('revokes only the requesting principal passkey and records the removal', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'Phone',
    );
    await expect(
      service.removeCredential(
        'another-principal',
        'credential-1',
        'a-strong-test-password',
      ),
    ).rejects.toThrow('Passkey not found');
    await expect(
      service.removeCredential('principal-1', 'credential-1', 'wrong-password'),
    ).rejects.toThrow('Reauthentication required');
    await expect(
      service.removeCredential(
        'principal-1',
        'credential-1',
        'a-strong-test-password',
      ),
    ).resolves.toEqual({ removed: true });
    await expect(service.listCredentials('principal-1')).resolves.toHaveLength(
      0,
    );
  });

  it('renames only the owning principal passkey, trims whitespace, and records an audit event', async () => {
    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'Phone',
    );

    await expect(
      service.renameCredential('principal-1', 'credential-1', '   '),
    ).rejects.toThrow('Passkey name must be between 1 and 80 characters');
    await expect(
      service.renameCredential('another-principal', 'credential-1', 'Hijacked'),
    ).rejects.toThrow('Passkey not found');

    await expect(
      service.renameCredential('principal-1', 'credential-1', '  Work Laptop  '),
    ).resolves.toEqual({
      renamed: true,
      credentialId: 'credential-1',
      name: 'Work Laptop',
    });

    const listed = await service.listCredentials('principal-1');
    expect(listed[0]?.name).toBe('Work Laptop');

    const auditRows = await database.query<{ event_type: string }>(
      "SELECT event_type FROM audit_events WHERE event_type = 'auth.passkey_renamed'",
    );
    expect(auditRows.rows).toHaveLength(1);
  });

  it('prevents an admin from removing their last passkey when enforcement policy is enabled and no TOTP is enrolled', async () => {
    await database.query(
      "UPDATE principals SET role = 'admin' WHERE id = 'principal-1'",
    );
    await database.query(
      "INSERT INTO security_policies (id, require_admin_strong_auth, updated_by_principal_id, updated_at) VALUES ('default', 1, 'principal-1', ?)",
      [Date.now()],
    );

    const registration = await service.beginRegistration(
      'principal-1',
      'a-strong-test-password',
    );
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'Admin Key',
    );

    await expect(
      service.removeCredential(
        'principal-1',
        'credential-1',
        'a-strong-test-password',
      ),
    ).rejects.toThrow(
      'Cannot remove your last passkey while administrator MFA/passkey enforcement is enabled',
    );

    await database.query(
      "UPDATE security_policies SET require_admin_strong_auth = 0 WHERE id = 'default'",
    );
    await expect(
      service.removeCredential(
        'principal-1',
        'credential-1',
        'a-strong-test-password',
      ),
    ).resolves.toEqual({ removed: true });
  });

  it('rejects invalid RP configuration before generating options', async () => {
    process.env.WEBAUTHN_ORIGIN = 'https://evil.example.net';
    await expect(
      service.beginRegistration('principal-1', 'a-strong-test-password'),
    ).rejects.toThrow('WEBAUTHN_RP_ID must match WEBAUTHN_ORIGIN');
  });

  it('allows an SSO-only principal with no password to enroll and revoke passkeys only with a fresh session step-up', async () => {
    const now = Date.now();
    await database.query(
      "DELETE FROM credentials WHERE principal_id = 'principal-1' AND kind = 'password'",
    );
    await database.query(
      'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, last_activity_at, step_up_verified_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
      ['sess-sso-1', 'principal-1', 'hash-sso-1', now + 600_000, now, now],
    );

    // Without step-up or password -> fail closed
    await expect(
      service.beginRegistration('principal-1', { sessionId: 'sess-sso-1' }),
    ).rejects.toThrow('Reauthentication required');

    // Mark expired step-up -> still fail closed
    await database.query(
      'UPDATE auth_sessions SET step_up_verified_at = ? WHERE id = ?',
      [now - 600_000, 'sess-sso-1'],
    );
    await expect(
      service.beginRegistration('principal-1', { sessionId: 'sess-sso-1' }),
    ).rejects.toThrow('Reauthentication required');

    // Fresh step-up -> enrollment succeeds
    await database.query(
      'UPDATE auth_sessions SET step_up_verified_at = ? WHERE id = ?',
      [now, 'sess-sso-1'],
    );
    const registration = await service.beginRegistration('principal-1', {
      sessionId: 'sess-sso-1',
    });
    await service.finishRegistration(
      'principal-1',
      registration.challengeId,
      registrationResponse('credential-1'),
      'SSO Touch ID',
    );

    // Passkey step-up ceremony refreshes step_up_verified_at and writes audit event
    const stepUpOptions =
      await service.beginStepUpAuthentication('principal-1');
    expect(stepUpOptions.options.allowCredentials).toHaveLength(1);
    const stepUpResult = await service.finishStepUpAuthentication(
      'principal-1',
      'sess-sso-1',
      stepUpOptions.challengeId,
      authenticationResponse('credential-1'),
    );
    expect(stepUpResult.verified).toBe(true);
    expect(stepUpResult.stepUpValidUntil).toBeTruthy();

    // Remove using fresh step-up succeeds
    await expect(
      service.removeCredential('principal-1', 'credential-1', {
        sessionId: 'sess-sso-1',
      }),
    ).resolves.toEqual({ removed: true });

    const auditRows = await database.query<{ event_type: string }>(
      "SELECT event_type FROM audit_events WHERE event_type = 'auth.step_up_verified'",
    );
    expect(auditRows.rows).toHaveLength(1);
  });
});
