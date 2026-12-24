import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import { FederationService } from './federation.service.js';
import type {
  ExchangeCodeParams,
  FederationOAuthClient,
  FederationProfile,
} from './federation.tokens.js';

describe('FederationService', () => {
  let database: DatabaseService;
  let service: FederationService;
  let mockProfile: FederationProfile;
  let lastExchangeParams: ExchangeCodeParams | null;
  let shouldFailExchange = false;

  const oldNodeEnv = process.env.NODE_ENV;
  const oldDatabaseUrl = process.env.DATABASE_URL;
  const oldEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const oldAppUrl = process.env.APP_URL;
  const oldGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const oldGoogleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const oldGithubClientId = process.env.GITHUB_CLIENT_ID;
  const oldGithubClientSecret = process.env.GITHUB_CLIENT_SECRET;

  const mockOAuthClient: FederationOAuthClient = {
    async exchangeCodeForProfile(params) {
      lastExchangeParams = params;
      if (shouldFailExchange) {
        throw new Error('Upstream failure');
      }
      return mockProfile;
    },
  };

  beforeEach(async () => {
    rmSync('./.tmp/federation-unit.sqlite', { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/federation-unit.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
    process.env.APP_URL = 'https://auth.example.com/';
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    mockProfile = {
      providerUserId: 'google-sub-123',
      email: 'alice@example.com',
      emailVerified: true,
      displayName: 'Alice Example',
    };
    lastExchangeParams = null;
    shouldFailExchange = false;

    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();
    service = new FederationService(database, mockOAuthClient);
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync('./.tmp/federation-unit.sqlite', { force: true });
    rmSync('./.tmp/federation-unit.sqlite-wal', { force: true });
    rmSync('./.tmp/federation-unit.sqlite-shm', { force: true });

    const restore = (key: string, value: string | undefined) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    };
    restore('NODE_ENV', oldNodeEnv);
    restore('DATABASE_URL', oldDatabaseUrl);
    restore('AUTH_ENCRYPTION_KEY', oldEncryptionKey);
    restore('APP_URL', oldAppUrl);
    restore('GOOGLE_CLIENT_ID', oldGoogleClientId);
    restore('GOOGLE_CLIENT_SECRET', oldGoogleClientSecret);
    restore('GITHUB_CLIENT_ID', oldGithubClientId);
    restore('GITHUB_CLIENT_SECRET', oldGithubClientSecret);
  });

  async function seedPrincipal(
    email: string,
    options?: { verified?: boolean; withPassword?: boolean },
  ): Promise<string> {
    const id = randomUUID();
    const now = Date.now();
    await database.query(
      'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, randomUUID(), 'Existing User', 'member', 'active', now, now],
    );
    await database.query(
      'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [
        randomUUID(),
        id,
        email,
        email.toLowerCase(),
        options?.verified === false ? null : now,
        now,
      ],
    );
    if (options?.withPassword) {
      await database.query(
        'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), id, 'password', 'hashed-pw', now, now],
      );
    }
    return id;
  }

  it('encrypts provider client secrets at rest, masks them in admin view, and emits audit event', async () => {
    const adminId = await seedPrincipal('admin@example.com');
    const updated = await service.updateAdminProvider(adminId, 'google', {
      enabled: true,
      clientId: 'google-client-id-1',
      clientSecret: 'super-secret-value',
      allowedDomains: ['@Example.com', 'corp.example.com'],
    });

    expect(updated.enabled).toBe(true);
    expect(updated.configured).toBe(true);
    expect(updated.hasSecret).toBe(true);
    expect(updated.secretSource).toBe('database');
    expect(updated.allowedDomains).toEqual(['example.com', 'corp.example.com']);
    expect(JSON.stringify(updated)).not.toContain('super-secret-value');

    const stored = await database.query<{ encrypted_client_secret: string }>(
      "SELECT encrypted_client_secret FROM federation_providers WHERE provider = 'google'",
    );
    expect(stored.rows[0]?.encrypted_client_secret).toBeTruthy();
    expect(stored.rows[0]?.encrypted_client_secret).not.toContain(
      'super-secret-value',
    );

    const audit = await database.query<{ event_type: string; outcome: string }>(
      "SELECT event_type, outcome FROM audit_events WHERE event_type = 'federation.provider_updated'",
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]?.outcome).toBe('success');
  });

  it('falls back to environment credentials when no database row exists', async () => {
    process.env.GITHUB_CLIENT_ID = 'gh-env-id';
    process.env.GITHUB_CLIENT_SECRET = 'gh-env-secret';

    const publicList = await service.listPublicProviders();
    expect(publicList.providers).toEqual([{ provider: 'github', enabled: true }]);

    const adminList = await service.listAdminProviders();
    expect(adminList.callbackUrl).toBe('https://auth.example.com/auth/callback');
    const github = adminList.providers.find((p) => p.provider === 'github');
    expect(github?.configured).toBe(true);
    expect(github?.clientIdSource).toBe('env');
    expect(github?.secretSource).toBe('env');
  });

  it('rejects invalid allowedDomains', async () => {
    const adminId = await seedPrincipal('admin@example.com');
    await expect(
      service.updateAdminProvider(adminId, 'google', {
        allowedDomains: ['not a domain!!'],
      }),
    ).rejects.toThrow('Invalid email domain');
  });

  it('builds PKCE S256 Google authorization URL using APP_URL callback', async () => {
    const adminId = await seedPrincipal('admin@example.com');
    await service.updateAdminProvider(adminId, 'google', {
      enabled: true,
      clientId: 'g-cid',
      clientSecret: 'g-secret',
    });

    const auth = await service.beginAuthorization('google', 'login');
    const parsed = new URL(auth.url);
    expect(parsed.origin).toBe('https://accounts.google.com');
    expect(parsed.searchParams.get('client_id')).toBe('g-cid');
    expect(parsed.searchParams.get('redirect_uri')).toBe(
      'https://auth.example.com/auth/callback',
    );
    expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
    expect(parsed.searchParams.get('code_challenge')).toBeTruthy();
    expect(parsed.searchParams.get('state')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('provisions a new account on first SSO login and prevents state replay and nonce mismatch', async () => {
    const adminId = await seedPrincipal('admin@example.com');
    await service.updateAdminProvider(adminId, 'google', {
      enabled: true,
      clientId: 'g-cid',
      clientSecret: 'g-secret',
    });

    const first = await service.beginAuthorization('google', 'login');
    const state = new URL(first.url).searchParams.get('state')!;

    // Wrong cookie nonce fails and consumes state
    await expect(
      service.handleCallback({
        code: 'oauth-code-1',
        state,
        cookieNonce: 'wrong-nonce',
      }),
    ).rejects.toThrow('Invalid or expired OAuth state');

    // Replaying same state fails
    await expect(
      service.handleCallback({
        code: 'oauth-code-1',
        state,
        cookieNonce: first.nonce,
      }),
    ).rejects.toThrow('Invalid or expired OAuth state');

    // Fresh flow succeeds and auto-provisions principal + session + identity
    const second = await service.beginAuthorization('google', 'login');
    const secondState = new URL(second.url).searchParams.get('state')!;
    const result = await service.handleCallback({
      code: 'oauth-code-2',
      state: secondState,
      cookieNonce: second.nonce,
    });

    expect(result.ok).toBe(true);
    expect(result.intent).toBe('login');
    if (result.intent === 'login') {
      expect(result.sessionToken.length).toBeGreaterThan(20);
    }
    expect(lastExchangeParams?.codeVerifier.length).toBeGreaterThan(20);
    expect(lastExchangeParams?.redirectUri).toBe(
      'https://auth.example.com/auth/callback',
    );

    const identities = await database.query<{ provider: string; email: string }>(
      'SELECT provider, email FROM external_identities',
    );
    expect(identities.rows).toEqual([
      { provider: 'google', email: 'alice@example.com' },
    ]);
  });

  it('enforces allowed email domains and blocks unverified upstream emails', async () => {
    const adminId = await seedPrincipal('admin@example.com');
    await service.updateAdminProvider(adminId, 'google', {
      enabled: true,
      clientId: 'g-cid',
      clientSecret: 'g-secret',
      allowedDomains: ['corp.example'],
    });

    // Unverified email
    mockProfile = {
      providerUserId: 'u-1',
      email: 'bob@corp.example',
      emailVerified: false,
      displayName: 'Bob',
    };
    const flow1 = await service.beginAuthorization('google', 'login');
    await expect(
      service.handleCallback({
        code: 'c1',
        state: new URL(flow1.url).searchParams.get('state')!,
        cookieNonce: flow1.nonce,
      }),
    ).rejects.toThrow('verified email');

    // Disallowed domain
    mockProfile = {
      providerUserId: 'u-2',
      email: 'eve@other.org',
      emailVerified: true,
      displayName: 'Eve',
    };
    const flow2 = await service.beginAuthorization('google', 'login');
    await expect(
      service.handleCallback({
        code: 'c2',
        state: new URL(flow2.url).searchParams.get('state')!,
        cookieNonce: flow2.nonce,
      }),
    ).rejects.toThrow('domain is not allowed');
  });

  it('blocks pre-account takeover when existing email is unverified', async () => {
    await seedPrincipal('victim@example.com', { verified: false });
    const adminId = await seedPrincipal('admin@example.com');
    await service.updateAdminProvider(adminId, 'github', {
      enabled: true,
      clientId: 'gh-cid',
      clientSecret: 'gh-secret',
    });

    mockProfile = {
      providerUserId: 'gh-999',
      email: 'victim@example.com',
      emailVerified: true,
      displayName: 'Victim',
    };
    const flow = await service.beginAuthorization('github', 'login');
    await expect(
      service.handleCallback({
        code: 'c3',
        state: new URL(flow.url).searchParams.get('state')!,
        cookieNonce: flow.nonce,
      }),
    ).rejects.toThrow('Verify your existing account email');
  });

  it('supports linking, prevents cross-account stealing, and blocks unlinking last sign-in method', async () => {
    const aliceId = await seedPrincipal('alice@example.com', {
      verified: true,
      withPassword: false,
    });
    const bobId = await seedPrincipal('bob@example.com', {
      verified: true,
      withPassword: true,
    });
    await service.updateAdminProvider(bobId, 'github', {
      enabled: true,
      clientId: 'gh-cid',
      clientSecret: 'gh-secret',
    });

    mockProfile = {
      providerUserId: 'gh-alice',
      email: 'alice@example.com',
      emailVerified: true,
      displayName: 'Alice GH',
    };
    const linkAlice = await service.beginAuthorization('github', 'link', aliceId);
    const linked = await service.handleCallback({
      code: 'c-link-1',
      state: new URL(linkAlice.url).searchParams.get('state')!,
      cookieNonce: linkAlice.nonce,
    });
    expect(linked).toEqual({ ok: true, intent: 'link', provider: 'github' });

    // Bob cannot steal Alice's linked GitHub identity
    const linkBob = await service.beginAuthorization('github', 'link', bobId);
    await expect(
      service.handleCallback({
        code: 'c-link-2',
        state: new URL(linkBob.url).searchParams.get('state')!,
        cookieNonce: linkBob.nonce,
      }),
    ).rejects.toThrow('already linked to another user');

    // Alice cannot unlink her only sign-in method (no password, no passkey)
    await expect(service.unlinkIdentity(aliceId, 'github')).rejects.toThrow(
      'Add a password, passkey, or another sign-in provider',
    );

    // Give Alice a password credential -> unlink succeeds
    await database.query(
      'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [randomUUID(), aliceId, 'password', 'pw-hash', Date.now(), Date.now()],
    );
    const unlinked = await service.unlinkIdentity(aliceId, 'github');
    expect(unlinked).toEqual({ unlinked: true, provider: 'github' });
  });

  it('handles upstream exchange failures without leaking secrets', async () => {
    const adminId = await seedPrincipal('admin@example.com');
    await service.updateAdminProvider(adminId, 'google', {
      enabled: true,
      clientId: 'g-cid',
      clientSecret: 'g-super-secret',
    });
    shouldFailExchange = true;

    const flow = await service.beginAuthorization('google', 'login');
    await expect(
      service.handleCallback({
        code: 'bad-code',
        state: new URL(flow.url).searchParams.get('state')!,
        cookieNonce: flow.nonce,
      }),
    ).rejects.toThrow('Unable to verify identity with upstream provider');
  });

  it('sets autoLinked flag and writes federation.auto_linked audit event when matching a verified existing email', async () => {
    const existingId = await seedPrincipal('alice@example.com', {
      verified: true,
      withPassword: true,
    });
    await service.updateAdminProvider(existingId, 'google', {
      enabled: true,
      clientId: 'g-cid',
      clientSecret: 'g-secret',
    });

    const flow = await service.beginAuthorization('google', 'login');
    const result = await service.handleCallback({
      code: 'auto-link-code',
      state: new URL(flow.url).searchParams.get('state')!,
      cookieNonce: flow.nonce,
    });

    expect(result.ok).toBe(true);
    expect(result.intent).toBe('login');
    if (result.intent === 'login') {
      expect(result.autoLinked).toBe(true);
    }

    const audit = await database.query<{ event_type: string; actor_principal_id: string }>(
      "SELECT event_type, actor_principal_id FROM audit_events WHERE event_type = 'federation.auto_linked'",
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]?.actor_principal_id).toBe(existingId);
  });

  it('returns readiness diagnostics, preview authorize URL, and handles admin test-link + admin unlink lockout guard', async () => {
    const adminId = await seedPrincipal('admin@example.com', {
      verified: true,
      withPassword: true,
    });
    const ssoOnlyId = await seedPrincipal('sso-only@example.com', {
      verified: true,
      withPassword: false,
    });
    await service.updateAdminProvider(adminId, 'google', {
      enabled: true,
      clientId: 'g-diag-id',
      clientSecret: 'g-diag-secret',
      allowedDomains: ['example.com'],
    });

    const diag = await service.getProviderDiagnostics('google');
    expect(diag.provider).toBe('google');
    expect(diag.configured).toBe(true);
    expect(diag.pkceRequired).toBe(true);
    expect(diag.scopes).toEqual(['openid', 'email', 'profile']);
    expect(diag.previewAuthorizeUrl).toContain('accounts.google.com');
    expect(diag.previewParams.some((p) => p.key === 'redirect_uri')).toBe(true);
    expect(diag.checks.find((c) => c.id === 'client_id')?.status).toBe('pass');
    expect(diag.checks.find((c) => c.id === 'domain_allowlist')?.status).toBe('pass');

    const testLink = await service.beginAdminTestLink(adminId, 'google');
    expect(testLink.url).toContain('g-diag-id');
    const testAudit = await database.query<{ event_type: string }>(
      "SELECT event_type FROM audit_events WHERE event_type = 'federation.test_initiated'",
    );
    expect(testAudit.rows).toHaveLength(1);

    // Link google to sso-only user directly
    await database.query(
      'INSERT INTO external_identities (id, principal_id, provider, provider_user_id, email, display_name, linked_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        randomUUID(),
        ssoOnlyId,
        'google',
        'sub-sso-only',
        'sso-only@example.com',
        'SSO Only',
        Date.now(),
        Date.now(),
      ],
    );
    await expect(
      service.adminUnlinkIdentity(adminId, ssoOnlyId, 'google'),
    ).rejects.toThrow('Principal must keep a password');

    // Give sso-only user a password then admin unlink succeeds
    await database.query(
      'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [randomUUID(), ssoOnlyId, 'password', 'pw-hash', Date.now(), Date.now()],
    );
    const unlinked = await service.adminUnlinkIdentity(
      adminId,
      ssoOnlyId,
      'google',
    );
    expect(unlinked).toEqual({ unlinked: true, provider: 'google' });
    const unlinkAudit = await database.query<{ event_type: string }>(
      "SELECT event_type FROM audit_events WHERE event_type = 'admin.federation_unlinked'",
    );
    expect(unlinkAudit.rows).toHaveLength(1);
  });

  it('verifies session-bound SSO step_up for matching identity and rejects mismatched accounts', async () => {
    const adminId = await seedPrincipal('admin@example.com', {
      verified: true,
      withPassword: true,
    });
    const aliceId = await seedPrincipal('alice@example.com', {
      verified: true,
      withPassword: false,
    });
    await service.updateAdminProvider(adminId, 'google', {
      enabled: true,
      clientId: 'g-stepup-id',
      clientSecret: 'g-stepup-secret',
    });

    const now = Date.now();
    await database.query(
      'INSERT INTO external_identities (id, principal_id, provider, provider_user_id, email, display_name, linked_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        randomUUID(),
        aliceId,
        'google',
        'google-sub-123',
        'alice@example.com',
        'Alice',
        now,
        now,
      ],
    );
    await database.query(
      'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, last_activity_at, step_up_verified_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
      ['sess-alice', aliceId, 'hash-alice', now + 600_000, now, now],
    );

    const stepUpFlow = await service.beginAuthorization(
      'google',
      'step_up',
      aliceId,
      'sess-alice',
    );
    const result = await service.handleCallback({
      code: 'step-up-code',
      state: new URL(stepUpFlow.url).searchParams.get('state')!,
      cookieNonce: stepUpFlow.nonce,
    });
    expect(result.ok).toBe(true);
    expect(result.intent).toBe('step_up');

    const sessionRow = await database.query<{
      step_up_verified_at: number | null;
    }>('SELECT step_up_verified_at FROM auth_sessions WHERE id = ?', [
      'sess-alice',
    ]);
    expect(sessionRow.rows[0]?.step_up_verified_at).toBeTruthy();

    // Another user cannot step up using Alice's Google subject
    const bobId = await seedPrincipal('bob@example.com', {
      verified: true,
      withPassword: false,
    });
    await database.query(
      'INSERT INTO external_identities (id, principal_id, provider, provider_user_id, email, display_name, linked_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        randomUUID(),
        bobId,
        'google',
        'google-sub-bob',
        'bob@example.com',
        'Bob',
        now,
        now,
      ],
    );
    await database.query(
      'INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, last_activity_at, step_up_verified_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
      ['sess-bob', bobId, 'hash-bob', now + 600_000, now, now],
    );
    const bobFlow = await service.beginAuthorization(
      'google',
      'step_up',
      bobId,
      'sess-bob',
    );
    await expect(
      service.handleCallback({
        code: 'step-up-bob-mismatch',
        state: new URL(bobFlow.url).searchParams.get('state')!,
        cookieNonce: bobFlow.nonce,
      }),
    ).rejects.toThrow('does not match your linked identity');
  });
});
