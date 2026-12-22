import { afterEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { DatabaseService } from './database.service.js';

const previousNodeEnv = process.env.NODE_ENV;
const previousDatabaseUrl = process.env.DATABASE_URL;

async function closeDatabase(service: DatabaseService): Promise<void> {
  await service.onModuleDestroy();
}

afterEach(() => {
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousNodeEnv;

  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;

  rmSync('./.tmp', { recursive: true, force: true });
});

describe('DatabaseService', () => {
  it('opens the configured SQLite database and verifies connectivity', async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/momken-auth-test.sqlite';

    const database = new DatabaseService();
    await expect(database.onModuleInit()).resolves.toBeUndefined();
    const foreignKeys = await database.query<{ foreign_keys: number }>(
      'PRAGMA foreign_keys',
    );
    expect(foreignKeys.rows[0]?.foreign_keys).toBe(1);
    await closeDatabase(database);
  });

  it('fails production startup when PostgreSQL is unavailable instead of using a mock', async () => {
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL =
      'postgresql://invalid:invalid@127.0.0.1:1/momken_auth';
    const database = new DatabaseService();
    try {
      await expect(database.onModuleInit()).rejects.toThrow(
        'Production PostgreSQL connection failed',
      );
    } finally {
      await closeDatabase(database);
    }
  });

  it('applies the shared rate-limit bucket migration to a fresh SQLite database', async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/momken-auth-rate-limit-migration.sqlite';
    const database = new DatabaseService();
    await database.onModuleInit();
    try {
      await database.applySqliteMigrations();
      const result = await database.query<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'rate_limit_buckets'",
      );
      expect(result.rows).toHaveLength(1);
    } finally {
      await closeDatabase(database);
    }
  });

  it('applies the passkey credential and challenge migrations to a fresh SQLite database', async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/momken-auth-passkey-migration.sqlite';
    const database = new DatabaseService();
    await database.onModuleInit();
    try {
      await database.applySqliteMigrations();
      const result = await database.query<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('passkey_credentials', 'passkey_challenges') ORDER BY name",
      );
      expect(result.rows.map((row) => row.name)).toEqual([
        'passkey_challenges',
        'passkey_credentials',
      ]);
      const indexes = await database.query<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'passkey_credentials_principal_id_idx'",
      );
      expect(indexes.rows).toHaveLength(1);
    } finally {
      await closeDatabase(database);
    }
  });

  it('applies the QR login session migration to a fresh SQLite database', async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/momken-auth-qr-migration.sqlite';
    const database = new DatabaseService();
    await database.onModuleInit();
    try {
      await database.applySqliteMigrations();
      const result = await database.query<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'qr_login_sessions'",
      );
      expect(result.rows).toHaveLength(1);
    } finally {
      await closeDatabase(database);
    }
  });

  it('applies the security policies migration to a fresh SQLite database', async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/momken-auth-security-policy-migration.sqlite';
    const database = new DatabaseService();
    await database.onModuleInit();
    try {
      await database.applySqliteMigrations();
      const result = await database.query<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'security_policies'",
      );
      expect(result.rows).toHaveLength(1);
    } finally {
      await closeDatabase(database);
    }
  });

  it('keeps concurrent SQLite queries outside an open transaction', async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/momken-auth-transaction.sqlite';
    const database = new DatabaseService();
    await database.onModuleInit();
    try {
      await database.query(
        'CREATE TABLE transaction_probe (value INTEGER NOT NULL)',
      );
      const transaction = database.transaction(async (query) => {
        await query('INSERT INTO transaction_probe (value) VALUES (?)', [1]);
        await new Promise((resolve) => setTimeout(resolve, 30));
        await query('INSERT INTO transaction_probe (value) VALUES (?)', [2]);
      });
      const outsideRead = database.query<{ count: number }>(
        'SELECT COUNT(*) AS count FROM transaction_probe',
      );
      await transaction;
      const result = await outsideRead;
      expect(result.rows[0]?.count).toBe(2);
    } finally {
      await closeDatabase(database);
    }
  });

  it('rolls back all SQLite writes when a transaction fails', async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/momken-auth-rollback.sqlite';
    const database = new DatabaseService();
    await database.onModuleInit();
    try {
      await database.query(
        'CREATE TABLE rollback_probe (value INTEGER NOT NULL)',
      );
      await expect(
        database.transaction(async (query) => {
          await query('INSERT INTO rollback_probe (value) VALUES (?)', [1]);
          throw new Error('force rollback');
        }),
      ).rejects.toThrow('force rollback');
      const result = await database.query<{ count: number }>(
        'SELECT COUNT(*) AS count FROM rollback_probe',
      );
      expect(result.rows[0]?.count).toBe(0);
    } finally {
      await closeDatabase(database);
    }
  });
});
