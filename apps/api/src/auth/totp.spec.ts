import { describe, expect, it } from 'vitest';
import {
  base32Decode,
  base32Encode,
  generateTotp,
  verifyTotp,
} from './totp.js';

describe('TOTP primitives', () => {
  it('round-trips arbitrary bytes through unpadded base32', () => {
    const source = Buffer.from('Momken Auth MFA');
    expect(base32Decode(base32Encode(source))).toEqual(source);
  });

  it('matches the RFC 6238 SHA-1 test vector', () => {
    const secret = base32Encode(Buffer.from('12345678901234567890'));
    expect(generateTotp(secret, 59_000, 8)).toBe('94287082');
  });

  it('accepts only a valid code in the configured time window', () => {
    const secret = base32Encode(
      Buffer.from('a sufficiently random test secret'),
    );
    const now = 1_700_000_000_000;
    const code = generateTotp(secret, now);
    expect(verifyTotp(secret, code, now)).toEqual({
      valid: true,
      step: Math.floor(now / 30_000),
    });
    expect(verifyTotp(secret, code, now + 120_000)).toEqual({ valid: false });
  });

  it('rejects TOTP secrets shorter than 128 bits', () => {
    expect(() => generateTotp(base32Encode(Buffer.from('short')))).toThrow(
      'TOTP secret must contain at least 128 bits',
    );
  });

  it('rejects malformed codes without throwing', () => {
    const secret = base32Encode(
      Buffer.from('another sufficiently random secret'),
    );
    expect(verifyTotp(secret, 'abc123', 1_700_000_000_000)).toEqual({
      valid: false,
    });
  });
});
