import { describe, expect, it } from 'vitest';
import { resolveDatabaseConfig } from './database.config.js';

describe('resolveDatabaseConfig', () => {
  it('defaults to a local SQLite database outside production', () => {
    expect(resolveDatabaseConfig({ NODE_ENV: 'development' })).toEqual({
      dialect: 'sqlite',
      url: './.data/momken-auth.sqlite',
    });
  });

  it('requires a PostgreSQL URL in production', () => {
    expect(() => resolveDatabaseConfig({ NODE_ENV: 'production' })).toThrow(
      'DATABASE_URL is required in production',
    );
  });

  it('rejects SQLite URLs in production', () => {
    expect(() =>
      resolveDatabaseConfig({
        NODE_ENV: 'production',
        DATABASE_URL: 'file:./momken-auth.sqlite',
      }),
    ).toThrow('Production database must use PostgreSQL');
  });

  it('uses the configured PostgreSQL URL in production', () => {
    expect(
      resolveDatabaseConfig({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://localhost/momken_auth',
      }),
    ).toEqual({
      dialect: 'postgres',
      url: 'postgresql://localhost/momken_auth',
    });
  });
});
