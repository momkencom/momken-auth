import { ServiceUnavailableException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function validateEncryptionKey(): void {
  encryptionKey();
}

export function isEncryptionKeyConfigured(): boolean {
  try {
    encryptionKey();
    return true;
  } catch {
    return false;
  }
}

function encryptionKey(): Buffer {
  const configured = process.env.AUTH_ENCRYPTION_KEY;
  if (!configured) {
    throw new ServiceUnavailableException(
      'AUTH_ENCRYPTION_KEY is required for MFA',
    );
  }
  const key = Buffer.from(configured, 'base64');
  if (
    key.length !== 32 ||
    key.toString('base64').replace(/=+$/g, '') !==
      configured.replace(/=+$/g, '')
  ) {
    throw new ServiceUnavailableException(
      'AUTH_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
    );
  }
  return key;
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ciphertext]
    .map((part) => part.toString('base64url'))
    .join('.');
}

export function decryptSecret(envelope: string): string {
  const [ivPart, tagPart, ciphertextPart, extra] = envelope.split('.');
  if (
    !ivPart ||
    !tagPart ||
    ciphertextPart === undefined ||
    extra !== undefined
  ) {
    throw new Error('Invalid encrypted secret envelope');
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(ivPart, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
