import { createHmac, timingSafeEqual } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD_SECONDS = 30;

export function base32Encode(input: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Buffer {
  const normalized = input
    .toUpperCase()
    .replace(/=+$/g, '')
    .replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);
    if (index < 0) throw new Error('Invalid base32 secret');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  if (bits > 0 && (value & ((1 << bits) - 1)) !== 0) {
    throw new Error('Invalid base32 padding');
  }
  return Buffer.from(output);
}

export function generateTotp(
  secret: string,
  timestampMs = Date.now(),
  digits = 6,
): string {
  if (!Number.isInteger(digits) || digits < 6 || digits > 8) {
    throw new Error('TOTP digits must be between 6 and 8');
  }
  const counter = BigInt(Math.floor(timestampMs / (PERIOD_SECONDS * 1000)));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const key = base32Decode(secret);
  if (key.length < 16)
    throw new Error('TOTP secret must contain at least 128 bits');
  const digest = createHmac('sha1', key).update(message).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    ((digest[offset + 1]! & 0xff) << 16) |
    ((digest[offset + 2]! & 0xff) << 8) |
    (digest[offset + 3]! & 0xff);
  return String(binary % 10 ** digits).padStart(digits, '0');
}

export function verifyTotp(
  secret: string,
  code: string,
  timestampMs = Date.now(),
  window = 1,
): { valid: true; step: number } | { valid: false } {
  if (
    !/^\d{6}$/.test(code) ||
    !Number.isInteger(window) ||
    window < 0 ||
    window > 2
  ) {
    return { valid: false };
  }
  const currentStep = Math.floor(timestampMs / (PERIOD_SECONDS * 1000));
  const supplied = Buffer.from(code, 'ascii');
  for (let offset = -window; offset <= window; offset += 1) {
    const step = currentStep + offset;
    if (step < 0) continue;
    const expected = Buffer.from(
      generateTotp(secret, step * PERIOD_SECONDS * 1000),
      'ascii',
    );
    if (timingSafeEqual(supplied, expected)) return { valid: true, step };
  }
  return { valid: false };
}
