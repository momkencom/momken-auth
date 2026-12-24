import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { SigningKeyService } from '../oidc/signing-key.service.js';
import { AdminService } from './admin.service.js';

describe('AdminService (passkeys & security policy)', () => {
  let database: DatabaseService;
  let admin: AdminService;
  let oldNodeEnv: string | undefined;
  let oldDatabaseUrl: string | undefined;

  beforeEach(async () => {
    oldNodeEnv = process.env.NODE_ENV;
    oldDatabaseUrl = process.env.DATABASE_URL;
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/admin-service-test.sqlite';
    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();
    admin = new AdminService(database, {} as SigningKeyService);

    const now = Date.now();
    await database.query(
      "INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'admin', 'active', ?, ?)",
      ['admin-1', 'sub-admin-1', 'Admin One', now, now],
    );
    await database.query(
      'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [
        'email-admin-1',
        'admin-1',
        'admin@example.com',
        'admin@example.com',
        now,
        now,
      ],
    );
    await database.query(
      "INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'user', 'active', ?, ?)",
      ['user-1', 'sub-user-1', 'User One', now, now],
    );
    await database.query(
      'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [
        'email-user-1',
        'user-1',
        'user@example.com',
        'user@example.com',
        now,
        now,
      ],
    );
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldNodeEnv;
    if (oldDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldDatabaseUrl;
  });

  it('includes passkey count and safe metadata (without publicKey) in principal detail', async () => {
    const now = Date.now();
    await database.query(
      `INSERT INTO passkey_credentials
       (id, principal_id, credential_id, public_key, counter, transports_json, device_type, backed_up, name, created_at, last_used_at)
       VALUES (?, ?, ?, ?, 3, '["internal"]', 'multiDevice', 1, ?, ?, ?)`,
      ['pk-row-1', 'user-1', 'cred-user-1', 'c2VjcmV0LWtleQ', 'MacBook', now, now],
    );

    const detail = await admin.getPrincipalDetail('user-1');
    expect(detail.passkeysCount).toBe(1);
    expect(detail.passkeys).toHaveLength(1);
    expect(detail.passkeys[0]).toMatchObject({
      credentialId: 'cred-user-1',
      name: 'MacBook',
      deviceType: 'multiDevice',
      backedUp: true,
    });
    expect(detail.passkeys[0]).not.toHaveProperty('publicKey');
  });

  it('revokes a target principal passkey, records an audit event, and rejects missing targets', async () => {
    const now = Date.now();
    await database.query(
      `INSERT INTO passkey_credentials
       (id, principal_id, credential_id, public_key, counter, transports_json, device_type, backed_up, name, created_at, last_used_at)
       VALUES (?, ?, ?, ?, 0, '[]', 'singleDevice', 0, ?, ?, NULL)`,
      ['pk-row-1', 'user-1', 'cred-user-1', 'cHVibGlj', 'YubiKey', now],
    );

    await expect(
      admin.revokePrincipalPasskey('admin-1', 'missing-user', 'cred-user-1'),
    ).rejects.toThrow(NotFoundException);
    await expect(
      admin.revokePrincipalPasskey('admin-1', 'admin-1', 'cred-user-1'),
    ).rejects.toThrow(NotFoundException);

    await expect(
      admin.revokePrincipalPasskey('admin-1', 'user-1', 'cred-user-1'),
    ).resolves.toEqual({ removed: true, credentialId: 'cred-user-1' });

    const detail = await admin.getPrincipalDetail('user-1');
    expect(detail.passkeysCount).toBe(0);

    const auditRows = await database.query<{
      event_type: string;
      metadata_json: string;
    }>(
      "SELECT event_type, metadata_json FROM audit_events WHERE event_type = 'admin.principal_passkey_revoked'",
    );
    expect(auditRows.rows).toHaveLength(1);
    expect(JSON.parse(auditRows.rows[0]!.metadata_json)).toEqual({
      targetPrincipalId: 'user-1',
      credentialId: 'cred-user-1',
    });
  });

  it('defaults security policy to disabled and prevents self-lockout when enabling enforcement', async () => {
    await expect(admin.getSecurityPolicy()).resolves.toEqual({
      requireAdminStrongAuth: false,
      sessionAbsoluteTtlMs: 43_200_000,
      sessionIdleTimeoutMs: 1_800_000,
      maxConcurrentSessions: 10,
      stepUpTtlMs: 300_000,
      passwordMinLength: 12,
      passwordRequireUppercase: false,
      passwordRequireLowercase: false,
      passwordRequireNumber: false,
      passwordRequireSymbol: false,
      passwordMinUniqueChars: 0,
      passwordMaxConsecutiveChars: 0,
      passwordDisallowUserInfo: false,
      passwordDisallowCommon: false,
      passwordMaxAgeDays: 0,
      passwordMinAgeHours: 0,
      passwordHistoryCount: 0,
      passwordResetTtlMs: 3_600_000,
      emailVerificationTtlMs: 86_400_000,
      updatedAt: null,
      updatedByPrincipalId: null,
    });

    await expect(
      admin.updateSecurityPolicy('admin-1', { requireAdminStrongAuth: true }),
    ).rejects.toThrow(ConflictException);

    await expect(
      admin.updateSecurityPolicy('admin-1', {
        sessionAbsoluteTtlMs: 600_000,
        sessionIdleTimeoutMs: 900_000,
      }),
    ).rejects.toThrow(/idle timeout/i);

    const now = Date.now();
    await database.query(
      `INSERT INTO passkey_credentials
       (id, principal_id, credential_id, public_key, counter, transports_json, device_type, backed_up, name, created_at, last_used_at)
       VALUES (?, ?, ?, ?, 0, '[]', 'multiDevice', 1, ?, ?, NULL)`,
      ['pk-admin-1', 'admin-1', 'cred-admin-1', 'cHVibGlj', 'Admin Key', now],
    );

    const enabled = await admin.updateSecurityPolicy('admin-1', {
      requireAdminStrongAuth: true,
      sessionAbsoluteTtlMs: 7_200_000,
      sessionIdleTimeoutMs: 900_000,
      maxConcurrentSessions: 3,
      stepUpTtlMs: 180_000,
      passwordMinLength: 14,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumber: true,
      passwordRequireSymbol: true,
      passwordMinUniqueChars: 10,
      passwordMaxConsecutiveChars: 2,
      passwordDisallowUserInfo: true,
      passwordDisallowCommon: true,
      passwordMaxAgeDays: 90,
      passwordMinAgeHours: 24,
      passwordHistoryCount: 5,
      passwordResetTtlMs: 1_800_000,
      emailVerificationTtlMs: 43_200_000,
    });
    expect(enabled.requireAdminStrongAuth).toBe(true);
    expect(enabled.sessionAbsoluteTtlMs).toBe(7_200_000);
    expect(enabled.maxConcurrentSessions).toBe(3);
    expect(enabled.passwordMinLength).toBe(14);
    expect(enabled.passwordRequireSymbol).toBe(true);
    expect(enabled.passwordMinUniqueChars).toBe(10);
    expect(enabled.passwordMaxConsecutiveChars).toBe(2);
    expect(enabled.passwordDisallowUserInfo).toBe(true);
    expect(enabled.passwordDisallowCommon).toBe(true);
    expect(enabled.passwordMaxAgeDays).toBe(90);
    expect(enabled.passwordMinAgeHours).toBe(24);
    expect(enabled.passwordHistoryCount).toBe(5);
    expect(enabled.passwordResetTtlMs).toBe(1_800_000);
    expect(enabled.emailVerificationTtlMs).toBe(43_200_000);
    expect(enabled.updatedByPrincipalId).toBe('admin-1');
    expect(enabled.updatedAt).toBeInstanceOf(Date);

    // Creating a principal rejects personal info in password when passwordDisallowUserInfo is active
    await expect(
      admin.createPrincipal('admin-1', {
        email: 'newstaff@example.com',
        displayName: 'New Staff',
        password: 'Newstaff!987654',
      }),
    ).rejects.toThrow(/email address or display name/i);

    const createdPrincipal = await admin.createPrincipal('admin-1', {
      email: 'newstaff@example.com',
      displayName: 'New Staff',
      password: 'V3ry$tr0ngUn1q!',
    });
    const historyRows = await database.query<{ id: string }>(
      'SELECT id FROM password_history WHERE principal_id = ?',
      [createdPrincipal.id],
    );
    expect(historyRows.rows).toHaveLength(1);

    const fetched = await admin.getSecurityPolicy();
    expect(fetched.requireAdminStrongAuth).toBe(true);
    expect(fetched.sessionIdleTimeoutMs).toBe(900_000);
    expect(fetched.passwordHistoryCount).toBe(5);

    const disabled = await admin.updateSecurityPolicy('admin-1', {
      requireAdminStrongAuth: false,
    });
    expect(disabled.requireAdminStrongAuth).toBe(false);
    // Partial update preserves existing session/password policy values
    expect(disabled.passwordMinLength).toBe(14);
    expect(disabled.maxConcurrentSessions).toBe(3);
    expect(disabled.passwordMinUniqueChars).toBe(10);
    expect(disabled.passwordMaxAgeDays).toBe(90);
    expect(disabled.passwordResetTtlMs).toBe(1_800_000);

    const auditRows = await database.query<{ event_type: string }>(
      "SELECT event_type FROM audit_events WHERE event_type = 'admin.security_policy_updated'",
    );
    expect(auditRows.rows).toHaveLength(2);
  });

  it('validates grantTypes, custom scopes, postLogoutRedirectUris, and unifies M2M grant revocation', async () => {
    // Public clients cannot enable client_credentials
    await expect(
      admin.createClient('admin-1', {
        name: 'Bad Public M2M',
        clientType: 'public',
        grantTypes: ['authorization_code', 'client_credentials'],
        redirectUris: ['http://localhost:3000/callback'],
      }),
    ).rejects.toThrow();

    // refresh_token requires authorization_code
    await expect(
      admin.createClient('admin-1', {
        name: 'Bad Refresh Only',
        clientType: 'confidential',
        grantTypes: ['client_credentials', 'refresh_token'],
        allowedScopes: ['api:read'],
      }),
    ).rejects.toThrow();

    // Pure M2M client can omit redirectUris and use non-OIDC custom scopes
    const m2mClient = await admin.createClient('admin-1', {
      name: 'Backend Sync',
      clientType: 'confidential',
      grantTypes: ['client_credentials'],
      redirectUris: [],
      postLogoutRedirectUris: ['https://app.example.com/logged-out'],
      allowedScopes: ['api:read', 'billing:write'],
    });
    expect(m2mClient.grantTypes).toEqual(['client_credentials']);
    expect(m2mClient.redirectUris).toEqual([]);
    expect(m2mClient.postLogoutRedirectUris).toEqual([
      'https://app.example.com/logged-out',
    ]);
    expect(m2mClient.allowedScopes).toEqual(['api:read', 'billing:write']);

    // Insert an M2M token row and verify unified grants list + revoke
    const now = Date.now();
    await database.query(
      `INSERT INTO oauth_m2m_tokens (id, client_id, jti, token_hash, scope, expires_at, revoked_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        'm2m-grant-1',
        m2mClient.clientId,
        'jti-1',
        'hash-1',
        'api:read billing:write',
        now + 900_000,
        now,
      ],
    );

    const listed = await admin.listOAuthGrants(20);
    expect(listed.grants).toHaveLength(1);
    expect(listed.grants[0]).toMatchObject({
      id: 'm2m-grant-1',
      grantType: 'client_credentials',
      clientId: m2mClient.clientId,
      principalId: null,
      scope: 'api:read billing:write',
    });

    await expect(
      admin.revokeOAuthGrant('admin-1', 'm2m-grant-1'),
    ).resolves.toEqual({ revoked: true, id: 'm2m-grant-1' });

    const afterRevoke = await admin.listOAuthGrants(20);
    expect(afterRevoke.grants[0]?.revokedAt).toBeInstanceOf(Date);
  });
});

