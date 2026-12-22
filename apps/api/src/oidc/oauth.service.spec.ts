import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminService } from '../admin/admin.service.js';
import { AuthService } from '../auth/auth.service.js';
import { DatabaseService, type DatabaseQueryResult } from '../database/database.service.js';
import { OAuthService } from './oauth.service.js';
import { SigningKeyService } from './signing-key.service.js';

function createPkceChallenge(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

describe('OAuthService consent policies', () => {
  const dbPath = './.tmp/oauth-consent-unit.sqlite';
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousNodeEnv = process.env.NODE_ENV;

  let database: DatabaseService;
  let signingKeys: SigningKeyService;
  let admin: AdminService;
  let auth: AuthService;
  let oauth: OAuthService;
  let adminId: string;
  let userId: string;

  beforeEach(async () => {
    rmSync(dbPath, { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = dbPath;
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 23).toString('base64');

    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();

    signingKeys = new SigningKeyService(database);
    admin = new AdminService(database, signingKeys);
    auth = new AuthService(database, { send: async () => undefined });
    oauth = new OAuthService(database, signingKeys);

    const now = Date.now();
    adminId = 'admin-principal-1';
    userId = 'user-principal-1';

    await database.query(
      'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [adminId, 'sub-admin-1', 'Admin', 'admin', 'active', now, now],
    );
    await database.query(
      'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, 'sub-user-1', 'Alice', 'user', 'active', now, now],
    );
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync(dbPath, { force: true });
    rmSync(`${dbPath}-wal`, { force: true });
    rmSync(`${dbPath}-shm`, { force: true });
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousEncryptionKey === undefined)
      delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = previousEncryptionKey;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  });

  it('always requires consent when consentPolicy is always', async () => {
    const client = await admin.createClient(adminId, {
      name: 'Always App',
      clientType: 'public',
      redirectUris: ['http://localhost:3000/oauth/callback'],
      allowedScopes: ['openid', 'profile', 'email'],
      consentPolicy: 'always',
    });
    const { challenge } = createPkceChallenge();

    await oauth.authorize(userId, {
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
    });

    const ctx = await oauth.getAuthorizeContext({
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      principalId: userId,
    });

    expect(ctx.consentPolicy).toBe('always');
    expect(ctx.consentRequired).toBe(true);
    expect(ctx.hasExistingConsent).toBe(false);
  });

  it('skips consent for first_party apps unless prompt=consent is requested', async () => {
    const client = await admin.createClient(adminId, {
      name: 'Internal Portal',
      clientType: 'public',
      redirectUris: ['http://localhost:3000/oauth/callback'],
      allowedScopes: ['openid', 'profile', 'email'],
      consentPolicy: 'first_party',
    });
    const { challenge } = createPkceChallenge();

    const ctx = await oauth.getAuthorizeContext({
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid email',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      principalId: userId,
    });
    expect(ctx.consentPolicy).toBe('first_party');
    expect(ctx.consentRequired).toBe(false);

    const forcedCtx = await oauth.getAuthorizeContext({
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid email',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      prompt: 'consent',
      principalId: userId,
    });
    expect(forcedCtx.consentRequired).toBe(true);

    await oauth.authorize(userId, {
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid email',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
    });

    const events = await database.query<{ event_type: string }>(
      "SELECT event_type FROM audit_events WHERE actor_principal_id = ? AND event_type = 'oauth.consent_skipped'",
      [userId],
    );
    expect(events.rows).toHaveLength(1);
  });

  it('remembers approval, re-prompts on scope expansion, and resets on grant revocation', async () => {
    const client = await admin.createClient(adminId, {
      name: 'Partner App',
      clientType: 'public',
      redirectUris: ['http://localhost:3000/oauth/callback'],
      allowedScopes: ['openid', 'profile', 'email', 'offline_access'],
      consentPolicy: 'remember',
    });
    const { verifier, challenge } = createPkceChallenge();

    // First visit: requires consent
    const initialCtx = await oauth.getAuthorizeContext({
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      principalId: userId,
    });
    expect(initialCtx.consentPolicy).toBe('remember');
    expect(initialCtx.consentRequired).toBe(true);
    expect(initialCtx.hasExistingConsent).toBe(false);

    // Approve initial scopes
    const approved = await oauth.authorize(userId, {
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
    });

    // Exchange code so a token family exists for revocation test
    await oauth.exchangeToken({
      grantType: 'authorization_code',
      clientId: client.clientId,
      code: approved.code,
      redirectUri: 'http://localhost:3000/oauth/callback',
      codeVerifier: verifier,
    });

    // Second visit with same scopes: consent skipped
    const repeatCtx = await oauth.getAuthorizeContext({
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      principalId: userId,
    });
    expect(repeatCtx.consentRequired).toBe(false);
    expect(repeatCtx.hasExistingConsent).toBe(true);
    expect(repeatCtx.newlyRequestedScopes).toEqual([]);

    // Request additional scope: re-prompts and identifies only new scopes
    const expandedCtx = await oauth.getAuthorizeContext({
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile email',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      principalId: userId,
    });
    expect(expandedCtx.consentRequired).toBe(true);
    expect(expandedCtx.hasExistingConsent).toBe(true);
    expect(expandedCtx.newlyRequestedScopes).toEqual(['email']);

    // Self-service grant revocation clears remembered consent
    const { grants } = await auth.listPrincipalGrants(userId);
    expect(grants).toHaveLength(1);
    await auth.revokePrincipalGrant(userId, grants[0]!.id);

    const afterRevokeCtx = await oauth.getAuthorizeContext({
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      principalId: userId,
    });
    expect(afterRevokeCtx.consentRequired).toBe(true);
    expect(afterRevokeCtx.hasExistingConsent).toBe(false);
  });
});

describe('OAuthService M2M client_credentials & OIDC RP-Initiated Logout', () => {
  const dbPath = './.tmp/oauth-m2m-logout-unit.sqlite';
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousNodeEnv = process.env.NODE_ENV;

  let database: DatabaseService;
  let signingKeys: SigningKeyService;
  let admin: AdminService;
  let oauth: OAuthService;
  let adminId: string;
  let userId: string;

  beforeEach(async () => {
    rmSync(dbPath, { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = dbPath;
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 29).toString('base64');

    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();

    signingKeys = new SigningKeyService(database);
    admin = new AdminService(database, signingKeys);
    oauth = new OAuthService(database, signingKeys);

    const now = Date.now();
    adminId = 'admin-m2m-1';
    userId = 'user-m2m-1';

    await database.query(
      'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [adminId, 'sub-admin-m2m', 'Admin', 'admin', 'active', now, now],
    );
    await database.query(
      'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, 'sub-user-m2m', 'Alice', 'user', 'active', now, now],
    );
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync(dbPath, { force: true });
    rmSync(`${dbPath}-wal`, { force: true });
    rmSync(`${dbPath}-shm`, { force: true });
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousEncryptionKey === undefined)
      delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = previousEncryptionKey;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  });

  it('mints RS256 M2M tokens with custom scopes, introspects, and revokes them', async () => {
    const client = await admin.createClient(adminId, {
      name: 'Billing Worker',
      clientType: 'confidential',
      grantTypes: ['client_credentials'],
      redirectUris: [],
      allowedScopes: ['api:read', 'billing:write'],
    });
    expect(client.clientSecret).toBeTruthy();

    const discovery = oauth.getDiscoveryMetadata();
    expect(discovery.end_session_endpoint).toBe(
      `${discovery.issuer as string}/oauth/logout`,
    );
    expect(discovery.grant_types_supported).toContain('client_credentials');

    // Default scope omits OIDC scopes and returns all non-OIDC scopes
    const defaultToken = await oauth.exchangeToken({
      grantType: 'client_credentials',
      clientId: client.clientId,
      clientSecret: client.clientSecret,
    });
    expect(defaultToken.token_type).toBe('Bearer');
    expect(defaultToken.scope).toBe('api:read billing:write');
    expect('refresh_token' in defaultToken).toBe(false);
    expect('id_token' in defaultToken).toBe(false);

    // Subset custom scope works
    const scopedToken = await oauth.exchangeToken({
      grantType: 'client_credentials',
      clientId: client.clientId,
      clientSecret: client.clientSecret,
      scope: 'api:read',
    });
    expect(scopedToken.scope).toBe('api:read');

    // Introspect active M2M token
    const active = await oauth.introspectToken({
      token: scopedToken.access_token,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
    });
    expect(active.active).toBe(true);
    expect(active.scope).toBe('api:read');
    expect(active.sub).toBe(client.clientId);
    expect(active.client_id).toBe(client.clientId);
    expect(active.grant_type).toBe('client_credentials');

    // Revoke and re-introspect
    await oauth.revokeToken({
      token: scopedToken.access_token,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
    });
    const revoked = await oauth.introspectToken({
      token: scopedToken.access_token,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
    });
    expect(revoked).toEqual({ active: false });

    // Rejects disallowed scopes or OIDC scopes on client_credentials
    await expect(
      oauth.exchangeToken({
        grantType: 'client_credentials',
        clientId: client.clientId,
        clientSecret: client.clientSecret,
        scope: 'openid',
      }),
    ).rejects.toThrow();

    await expect(
      oauth.exchangeToken({
        grantType: 'client_credentials',
        clientId: client.clientId,
        clientSecret: client.clientSecret,
        scope: 'admin:super',
      }),
    ).rejects.toThrow();
  });

  it('blocks client_credentials on public clients and audits denied attempts', async () => {
    const publicClient = await admin.createClient(adminId, {
      name: 'Browser SPA',
      clientType: 'public',
      redirectUris: ['http://localhost:3000/oauth/callback'],
      allowedScopes: ['openid', 'profile'],
    });

    await expect(
      oauth.exchangeToken({
        grantType: 'client_credentials',
        clientId: publicClient.clientId,
      }),
    ).rejects.toThrow();

    const deniedEvents = await database.query<{ event_type: string }>(
      "SELECT event_type FROM audit_events WHERE event_type = 'oauth.client_credentials_denied'",
    );
    expect(deniedEvents.rows.length).toBeGreaterThanOrEqual(1);
  });

  it('verifies id_token_hint and post_logout_redirect_uri allowlisting during OIDC RP logout', async () => {
    const client = await admin.createClient(adminId, {
      name: 'Portal App',
      clientType: 'public',
      redirectUris: ['http://localhost:3000/oauth/callback'],
      postLogoutRedirectUris: ['http://localhost:3000/signed-out'],
      allowedScopes: ['openid', 'profile'],
    });
    const { verifier, challenge } = createPkceChallenge();

    const approved = await oauth.authorize(userId, {
      clientId: client.clientId,
      redirectUri: 'http://localhost:3000/oauth/callback',
      scope: 'openid profile',
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
    });
    const tokens = await oauth.exchangeToken({
      grantType: 'authorization_code',
      clientId: client.clientId,
      code: approved.code,
      redirectUri: 'http://localhost:3000/oauth/callback',
      codeVerifier: verifier,
    });

    expect(tokens.id_token).toBeTruthy();
    const idToken = tokens.id_token!;

    const resolved = await oauth.resolveLogoutRequest({
      idTokenHint: idToken,
      postLogoutRedirectUri: 'http://localhost:3000/signed-out',
      state: 'xyz-123',
    });
    expect(resolved.hasVerifiedHint).toBe(true);
    expect(resolved.hintSubject).toBe('sub-user-m2m');
    expect(resolved.clientId).toBe(client.clientId);
    expect(resolved.redirectUrl).toBe(
      'http://localhost:3000/signed-out?state=xyz-123',
    );

    // Rejects tampered id_token_hint
    await expect(
      oauth.resolveLogoutRequest({
        idTokenHint: `${idToken.slice(0, -4)}aaaa`,
      }),
    ).rejects.toThrow();

    // Rejects unallowlisted post_logout_redirect_uri
    await expect(
      oauth.resolveLogoutRequest({
        idTokenHint: idToken,
        postLogoutRedirectUri: 'http://localhost:3000/evil',
      }),
    ).rejects.toThrow();
  });
});

describe('OAuthService refresh-token rotation', () => {
  let database: DatabaseService;
  let service: OAuthService;
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousPublicUrl = process.env.APP_PUBLIC_URL;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/oauth-refresh.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 23).toString('base64');
    process.env.APP_PUBLIC_URL = 'https://auth.example.test';
    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();
    service = new OAuthService(database, new SigningKeyService(database));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousEncryptionKey === undefined) delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = previousEncryptionKey;
    if (previousPublicUrl === undefined) delete process.env.APP_PUBLIC_URL;
    else process.env.APP_PUBLIC_URL = previousPublicUrl;
  });

  it('revokes the whole token family when the same refresh token is used concurrently', async () => {
    const now = Date.now();
    const principalId = randomUUID();
    const familyId = randomUUID();
    const rawRefreshToken =
      'test-refresh-token-that-is-never-stored-in-plaintext';
    const tokenHash = createHash('sha256')
      .update(rawRefreshToken)
      .digest('hex');

    await database.query(
      'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [principalId, randomUUID(), 'OAuth Test User', 'member', 'active', now, now],
    );
    await database.query(
      'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [randomUUID(), principalId, 'oauth-test@example.test', 'oauth-test@example.test', now, now],
    );
    await database.query(
      'INSERT INTO application_clients (id, client_id, name, client_type, enabled, created_at, client_secret_hash, redirect_uris_json, allowed_scopes_json) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)',
      [randomUUID(), 'oauth-test-client', 'OAuth Test Client', 'public', 1, now, '[]', '["openid","profile","email","offline_access"]'],
    );
    await database.query(
      'INSERT INTO oauth_token_families (id, client_id, principal_id, scope, revoked_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
      [
        familyId,
        'oauth-test-client',
        principalId,
        'openid profile email offline_access',
        now,
      ],
    );
    await database.query(
      'INSERT INTO oauth_tokens (id, family_id, token_type, token_hash, expires_at, consumed_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
      [randomUUID(), familyId, 'refresh', tokenHash, now + 60_000, now],
    );

    const originalQuery = database.query.bind(database);
    let refreshLookups = 0;
    let releaseRefreshLookups!: () => void;
    const bothRefreshLookups = new Promise<void>((resolve) => {
      releaseRefreshLookups = resolve;
    });
    vi.spyOn(database, 'query').mockImplementation(
      async <Row>(
        sql: string,
        params: unknown[] = [],
      ): Promise<DatabaseQueryResult<Row>> => {
        const result = await originalQuery<Row>(sql, params);
        if (
          sql.includes("WHERE t.token_hash = ? AND t.token_type = 'refresh'")
        ) {
          refreshLookups += 1;
          if (refreshLookups === 2) releaseRefreshLookups();
          await bothRefreshLookups;
        }
        return result;
      },
    );

    const attempts = await Promise.allSettled([
      service.exchangeToken({
        grantType: 'refresh_token',
        clientId: 'oauth-test-client',
        refreshToken: rawRefreshToken,
      }),
      service.exchangeToken({
        grantType: 'refresh_token',
        clientId: 'oauth-test-client',
        refreshToken: rawRefreshToken,
      }),
    ]);

    expect(
      attempts.filter((attempt) => attempt.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      attempts.filter((attempt) => attempt.status === 'rejected'),
    ).toHaveLength(1);

    const family = await database.query<{ revoked_at: number | null }>(
      'SELECT revoked_at FROM oauth_token_families WHERE id = ?',
      [familyId],
    );
    expect(family.rows[0]?.revoked_at).not.toBeNull();

    const tokens = await database.query<{ revoked_at: number | null }>(
      'SELECT revoked_at FROM oauth_tokens WHERE family_id = ?',
      [familyId],
    );
    expect(tokens.rows.length).toBeGreaterThanOrEqual(1);
    expect(tokens.rows.every((token) => token.revoked_at !== null)).toBe(true);

    const reuseEvents = await database.query<{ count: number }>(
      "SELECT COUNT(*) AS count FROM audit_events WHERE event_type = 'oauth.refresh_token_reuse_detected' AND actor_principal_id = ?",
      [principalId],
    );
    expect(Number(reuseEvents.rows[0]?.count)).toBe(1);
  });
});
