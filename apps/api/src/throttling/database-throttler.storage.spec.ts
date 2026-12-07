import { afterEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { DatabaseService } from '../database/database.service.js';
import { DatabaseThrottlerStorage } from './database-throttler.storage.js';

describe('DatabaseThrottlerStorage', () => {
  let database: DatabaseService;
  let storage: DatabaseThrottlerStorage;
  const oldNodeEnv = process.env.NODE_ENV;
  const oldDatabaseUrl = process.env.DATABASE_URL;
  afterEach(async () => {
    if (database) await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldNodeEnv;
    if (oldDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldDatabaseUrl;
  });
  async function setup(): Promise<void> {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/throttler.sqlite';
    database = new DatabaseService();
    await database.onModuleInit();
    await database.query(
      'CREATE TABLE rate_limit_buckets (bucket_key TEXT PRIMARY KEY, total_hits INTEGER NOT NULL, expires_at BIGINT NOT NULL, blocked_until BIGINT NOT NULL DEFAULT 0)',
    );
    storage = new DatabaseThrottlerStorage(database);
  }
  it('allows requests up to the configured limit and blocks the next request', async () => {
    await setup();
    const first = await storage.increment(
      'client-a',
      60_000,
      2,
      60_000,
      'default',
    );
    const second = await storage.increment(
      'client-a',
      60_000,
      2,
      60_000,
      'default',
    );
    const third = await storage.increment(
      'client-a',
      60_000,
      2,
      60_000,
      'default',
    );
    expect(first.isBlocked).toBe(false);
    expect(second.isBlocked).toBe(false);
    expect(third.isBlocked).toBe(true);
    expect(third.totalHits).toBe(3);
    expect(third.timeToBlockExpire).toBeGreaterThan(0);
  });
  it('isolates throttler names and client keys', async () => {
    await setup();
    await storage.increment('client-a', 60_000, 1, 60_000, 'login');
    expect(
      (await storage.increment('client-b', 60_000, 1, 60_000, 'login'))
        .isBlocked,
    ).toBe(false);
    expect(
      (await storage.increment('client-a', 60_000, 1, 60_000, 'global'))
        .isBlocked,
    ).toBe(false);
  });
  it('resets expired windows and clears expired blocks', async () => {
    await setup();
    await storage.increment('client-a', 60_000, 1, 60_000, 'default');
    await database.query(
      'UPDATE rate_limit_buckets SET total_hits = ?, expires_at = ?, blocked_until = ? WHERE bucket_key = (SELECT bucket_key FROM rate_limit_buckets LIMIT 1)',
      [99, Date.now() - 1, Date.now() - 1],
    );
    const result = await storage.increment(
      'client-a',
      60_000,
      1,
      60_000,
      'default',
    );
    expect(result.totalHits).toBe(1);
    expect(result.isBlocked).toBe(false);
    expect(result.timeToExpire).toBeGreaterThan(0);
    expect(result.timeToBlockExpire).toBe(0);
  });
  it('counts concurrent requests atomically without losing increments', async () => {
    await setup();
    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        storage.increment('concurrent-client', 60_000, 5, 60_000, 'default'),
      ),
    );
    expect(Math.max(...results.map((result) => result.totalHits))).toBe(12);
    expect(results.filter((result) => result.isBlocked)).toHaveLength(7);
  });

  it('does not store the supplied client key in plaintext', async () => {
    await setup();
    await storage.increment('192.0.2.10', 60_000, 5, 60_000, 'default');
    const rows = await database.query<{ bucket_key: string }>(
      'SELECT bucket_key FROM rate_limit_buckets',
    );
    expect(rows.rows[0]?.bucket_key).not.toContain('192.0.2.10');
  });
});
