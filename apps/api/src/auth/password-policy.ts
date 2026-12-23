import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import type { DatabaseQuery } from '../database/database.service.js';

const DEFAULT_MIN_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;
const MAX_CONFIGURED_MIN_LENGTH = 64;
const DEFAULT_HISTORY_COUNT = 5;
const MAX_HISTORY_COUNT = 10;

export type PasswordPolicy = {
  minLength: number;
  historyCount: number;
};

function readInteger(
  name: string,
  raw: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const normalized = raw?.trim();
  if (!normalized) return fallback;
  const value = Number(normalized);
  if (
    !/^\d+$/.test(normalized) ||
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new Error(`${name} must be between ${minimum} and ${maximum}`);
  }
  return value;
}

export function resolvePasswordPolicy(
  env: NodeJS.ProcessEnv = process.env,
): PasswordPolicy {
  return {
    minLength: readInteger(
      'AUTH_PASSWORD_MIN_LENGTH',
      env.AUTH_PASSWORD_MIN_LENGTH,
      DEFAULT_MIN_LENGTH,
      DEFAULT_MIN_LENGTH,
      MAX_CONFIGURED_MIN_LENGTH,
    ),
    historyCount: readInteger(
      'AUTH_PASSWORD_HISTORY_COUNT',
      env.AUTH_PASSWORD_HISTORY_COUNT,
      DEFAULT_HISTORY_COUNT,
      0,
      MAX_HISTORY_COUNT,
    ),
  };
}

export function assertPasswordPolicy(password: string): PasswordPolicy {
  const policy = resolvePasswordPolicy();
  if (
    password.length < policy.minLength ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new BadRequestException(
      `Password must be between ${policy.minLength} and ${MAX_PASSWORD_LENGTH} characters`,
    );
  }
  return policy;
}

export async function assertPasswordNotReused(
  query: DatabaseQuery,
  principalId: string,
  password: string,
  currentHash: string,
  historyCount: number,
): Promise<void> {
  const hashes = [currentHash];
  if (historyCount > 0) {
    const history = await query<{ secret_hash: string }>(
      `SELECT secret_hash FROM password_history
       WHERE principal_id = ? ORDER BY created_at DESC, id DESC LIMIT ?`,
      [principalId, historyCount],
    );
    hashes.push(...history.rows.map((row) => row.secret_hash));
  }
  for (const passwordHash of hashes) {
    if (await verify(passwordHash, password).catch(() => false)) {
      throw new BadRequestException('Password has been used recently');
    }
  }
}

export async function recordPasswordHistory(
  query: DatabaseQuery,
  principalId: string,
  previousHash: string,
  now: number,
  historyCount: number,
): Promise<void> {
  if (historyCount === 0) {
    await query('DELETE FROM password_history WHERE principal_id = ?', [
      principalId,
    ]);
    return;
  }
  await query(
    'INSERT INTO password_history (id, principal_id, secret_hash, created_at) VALUES (?, ?, ?, ?)',
    [randomUUID(), principalId, previousHash, now],
  );
  const rows = await query<{ id: string }>(
    'SELECT id FROM password_history WHERE principal_id = ? ORDER BY created_at DESC, id DESC',
    [principalId],
  );
  for (const row of rows.rows.slice(historyCount)) {
    await query('DELETE FROM password_history WHERE id = ?', [row.id]);
  }
}
