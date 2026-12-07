import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import { createLocalJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { DatabaseService } from '../database/database.service.js';
import { SigningKeyService } from './signing-key.service.js';

describe('SigningKeyService', () => {
  let database: DatabaseService;
  let service: SigningKeyService;
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/signing-keys.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 17).toString('base64');
    database = new DatabaseService();
    await database.onModuleInit();
    await database.query(`CREATE TABLE signing_keys (
      id TEXT PRIMARY KEY,
      kid TEXT NOT NULL UNIQUE,
      encrypted_private_key TEXT NOT NULL,
      public_jwk_json TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      activated_at INTEGER NOT NULL,
      retired_at INTEGER
    )`);
    service = new SigningKeyService(database);
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousEncryptionKey === undefined)
      delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = previousEncryptionKey;
  });

  it('creates a persistent RSA signing key and exposes only its public JWK', async () => {
    const jwks = await service.getJwks();
    expect(jwks.keys).toHaveLength(1);
    expect(jwks.keys[0]).toMatchObject({
      kty: 'RSA',
      alg: 'RS256',
      use: 'sig',
    });
    expect(jwks.keys[0]).not.toHaveProperty('d');
    expect(jwks.keys[0]).not.toHaveProperty('p');

    const stored = await database.query<{
      encrypted_private_key: string;
      status: string;
    }>('SELECT encrypted_private_key, status FROM signing_keys');
    expect(stored.rows[0]?.status).toBe('active');
    expect(stored.rows[0]?.encrypted_private_key).not.toContain('PRIVATE KEY');

    const restarted = new SigningKeyService(database);
    await expect(restarted.getJwks()).resolves.toEqual(jwks);
  });

  it('coalesces concurrent first-use requests into one active key', async () => {
    const documents = await Promise.all(
      Array.from({ length: 5 }, () => service.getJwks()),
    );
    const kids = documents.map((document) => document.keys[0]?.kid);
    expect(new Set(kids).size).toBe(1);
    const stored = await database.query<{ count: number }>(
      "SELECT COUNT(*) AS count FROM signing_keys WHERE status = 'active'",
    );
    expect(Number(stored.rows[0]?.count)).toBe(1);
  });

  it('signs RS256 JWTs and retains the previous public key during rotation', async () => {
    const before = await service.getJwks();
    const oldToken = await service.signJwt(
      {
        sub: 'principal-1',
        iss: 'https://auth.example.test/v1',
        aud: 'client-1',
      },
      60,
    );
    const oldKid = decodeProtectedHeader(oldToken).kid;
    expect(oldKid).toBe(before.keys[0]?.kid);

    const newKid = await service.rotateSigningKey();
    expect(newKid).not.toBe(oldKid);
    const after = await service.getJwks();
    expect(after.keys).toHaveLength(2);
    const verified = await jwtVerify(oldToken, createLocalJWKSet(after), {
      issuer: 'https://auth.example.test/v1',
      audience: 'client-1',
    });
    expect(verified.payload.sub).toBe('principal-1');

    const newToken = await service.signJwt(
      {
        sub: 'principal-2',
        iss: 'https://auth.example.test/v1',
        aud: 'client-1',
      },
      60,
    );
    expect(decodeProtectedHeader(newToken).kid).toBe(newKid);
  });

  it('throws a structured 503 ServiceUnavailableException when AUTH_ENCRYPTION_KEY is unset', async () => {
    delete process.env.AUTH_ENCRYPTION_KEY;
    await expect(service.getJwks()).rejects.toMatchObject({
      status: 503,
      message: 'AUTH_ENCRYPTION_KEY is required for MFA',
    });
  });
});
