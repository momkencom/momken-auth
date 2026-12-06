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
    await closeDatabase(database);
  });
});
