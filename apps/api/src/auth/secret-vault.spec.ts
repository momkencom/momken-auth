import { afterEach, describe, expect, it } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  validateEncryptionKey,
} from './secret-vault.js';

const previousKey = process.env.AUTH_ENCRYPTION_KEY;

afterEach(() => {
  if (previousKey === undefined) delete process.env.AUTH_ENCRYPTION_KEY;
  else process.env.AUTH_ENCRYPTION_KEY = previousKey;
});

describe('MFA secret vault', () => {
  it('encrypts secrets with authenticated encryption and decrypts them', () => {
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
    const encrypted = encryptSecret('private TOTP seed');
    expect(encrypted).not.toContain('private TOTP seed');
    expect(decryptSecret(encrypted)).toBe('private TOTP seed');
  });

  it('rejects tampered ciphertext', () => {
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString('base64');
    const encrypted = encryptSecret('private TOTP seed');
    const [iv, tag, ciphertext] = encrypted.split('.');
    const tampered = `${iv}.${tag}.${ciphertext}x`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it('validates the deployment encryption key before production startup', () => {
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64');
    expect(() => validateEncryptionKey()).not.toThrow();
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(16, 9).toString('base64');
    expect(() => validateEncryptionKey()).toThrow(
      'AUTH_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
    );
  });

  it('requires a correctly sized encryption key', () => {
    delete process.env.AUTH_ENCRYPTION_KEY;
    expect(() => encryptSecret('secret')).toThrow(
      'AUTH_ENCRYPTION_KEY is required for MFA',
    );
  });
});
