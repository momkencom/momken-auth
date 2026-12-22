import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { rmSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import {
  DatabaseService,
  type DatabaseQueryResult,
} from '../database/database.service.js';
import { OAuthService } from './oauth.service.js';
import { SigningKeyService } from './signing-key.service.js';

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
