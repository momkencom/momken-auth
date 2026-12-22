import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { DatabaseService } from '../database/database.service.js';
import { AdminBootstrapService } from './admin-bootstrap.service.js';
import { AuthService } from './auth.service.js';

class NoopMailer {
  async send(): Promise<void> {}
}

describe('AdminBootstrapService', () => {
  let database: DatabaseService;
  let bootstrap: AdminBootstrapService;
  let auth: AuthService;
  const oldNodeEnv = process.env.NODE_ENV;
  const oldDatabaseUrl = process.env.DATABASE_URL;
  const oldSeedEmail = process.env.ADMIN_SEED_EMAIL;
  const oldSeedPassword = process.env.ADMIN_SEED_PASSWORD;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/admin-bootstrap.sqlite';
    delete process.env.ADMIN_SEED_EMAIL;
    delete process.env.ADMIN_SEED_PASSWORD;
    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();
    bootstrap = new AdminBootstrapService(database);
    auth = new AuthService(database, new NoopMailer());
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldNodeEnv;
    if (oldDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldDatabaseUrl;
    if (oldSeedEmail === undefined) delete process.env.ADMIN_SEED_EMAIL;
    else process.env.ADMIN_SEED_EMAIL = oldSeedEmail;
    if (oldSeedPassword === undefined) delete process.env.ADMIN_SEED_PASSWORD;
    else process.env.ADMIN_SEED_PASSWORD = oldSeedPassword;
  });

  it('seeds once and never overwrites or elevates an existing identity', async () => {
    process.env.ADMIN_SEED_PASSWORD = 'random-seed-password-1';
    await expect(bootstrap.seedFromEnvironment()).resolves.toEqual({
      seeded: true,
      email: 'admin@momken.com',
    });

    const session = await auth.login({
      email: 'admin@momken.com',
      password: 'random-seed-password-1',
    });
    expect(session.kind).toBe('session');
    if (session.kind === 'session') {
      const verified = await auth.authenticateSession(session.token);
      expect(verified.role).toBe('admin');
    }

    await database.query(
      `UPDATE principals
       SET role = 'member', status = 'active'
       WHERE id = (
         SELECT principal_id FROM email_addresses WHERE normalized_email = ?
       )`,
      ['admin@momken.com'],
    );
    process.env.ADMIN_SEED_PASSWORD = 'random-seed-password-2';

    await expect(bootstrap.seedFromEnvironment()).resolves.toEqual({
      seeded: false,
      email: 'admin@momken.com',
    });
    const originalPasswordSession = await auth.login({
      email: 'admin@momken.com',
      password: 'random-seed-password-1',
    });
    expect(originalPasswordSession.kind).toBe('session');
    if (originalPasswordSession.kind === 'session') {
      const verified = await auth.authenticateSession(
        originalPasswordSession.token,
      );
      expect(verified.role).toBe('member');
    }
    await expect(
      auth.login({
        email: 'admin@momken.com',
        password: 'random-seed-password-2',
      }),
    ).rejects.toThrow('Invalid email or password');

    await database.query(
      `UPDATE principals
       SET status = 'disabled'
       WHERE id = (
         SELECT principal_id FROM email_addresses WHERE normalized_email = ?
       )`,
      ['admin@momken.com'],
    );
    process.env.ADMIN_SEED_PASSWORD = 'random-seed-password-3';
    await expect(bootstrap.seedFromEnvironment()).resolves.toEqual({
      seeded: false,
      email: 'admin@momken.com',
    });
    const principal = await database.query<{ role: string; status: string }>(
      `SELECT role, status FROM principals
       WHERE id = (
         SELECT principal_id FROM email_addresses WHERE normalized_email = ?
       )`,
      ['admin@momken.com'],
    );
    expect(principal.rows[0]).toEqual({ role: 'member', status: 'disabled' });
  });

  it('creates only one administrator when environment seeding runs concurrently', async () => {
    process.env.ADMIN_SEED_PASSWORD = 'concurrent-bootstrap-password';

    const results = await Promise.all([
      bootstrap.seedFromEnvironment(),
      bootstrap.seedFromEnvironment(),
    ]);

    expect(results.filter((result) => result.seeded)).toHaveLength(1);
    const administrators = await database.query<{ count: number }>(
      `SELECT COUNT(*) AS count
       FROM principals p
       INNER JOIN email_addresses e ON e.principal_id = p.id
       WHERE e.normalized_email = ? AND p.role = 'admin'`,
      ['admin@momken.com'],
    );
    expect(Number(administrators.rows[0]?.count)).toBe(1);
  });

  it('allows one-time first-run bootstrap when env password is unset and locks afterward', async () => {
    await expect(auth.getAdminBootstrapStatus()).resolves.toEqual({
      bootstrapRequired: true,
      adminEmail: 'admin@momken.com',
    });

    await expect(
      auth.bootstrapAdmin('first-run-admin-password'),
    ).resolves.toEqual({
      bootstrapped: true,
      email: 'admin@momken.com',
    });

    await expect(auth.getAdminBootstrapStatus()).resolves.toEqual({
      bootstrapRequired: false,
      adminEmail: 'admin@momken.com',
    });

    await expect(
      auth.bootstrapAdmin('second-attempt-password'),
    ).rejects.toThrow('Administrator account already exists');
  });
});
