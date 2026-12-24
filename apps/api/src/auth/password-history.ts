import { BadRequestException } from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import { randomUUID } from 'node:crypto';
import type { DatabaseQuery } from '../database/database.service.js';
import { PASSWORD_HISTORY_COUNT_MAX } from './security-policy.js';

export async function recordPasswordHistory(
  query: DatabaseQuery,
  principalId: string,
  secretHash: string,
  now: number = Date.now(),
): Promise<void> {
  await query(
    'INSERT INTO password_history (id, principal_id, secret_hash, created_at) VALUES (?, ?, ?, ?)',
    [randomUUID(), principalId, secretHash, now],
  );

  const retained = await query<{ id: string }>(
    `SELECT id FROM password_history
     WHERE principal_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [principalId, PASSWORD_HISTORY_COUNT_MAX],
  );
  if (retained.rows.length < PASSWORD_HISTORY_COUNT_MAX) return;

  const keepIds = new Set(retained.rows.map((row) => row.id));
  const allRows = await query<{ id: string }>(
    'SELECT id FROM password_history WHERE principal_id = ?',
    [principalId],
  );
  for (const row of allRows.rows) {
    if (!keepIds.has(row.id)) {
      await query('DELETE FROM password_history WHERE id = ?', [row.id]);
    }
  }
}

export async function assertPasswordNotReused(
  query: DatabaseQuery,
  principalId: string,
  candidatePassword: string,
  historyCount: number,
  currentSecretHash?: string | null,
): Promise<void> {
  if (historyCount <= 0) return;

  const historyRows = await query<{ secret_hash: string }>(
    `SELECT secret_hash FROM password_history
     WHERE principal_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [principalId, historyCount],
  );

  const hashes = new Set<string>();
  if (currentSecretHash) {
    hashes.add(currentSecretHash);
  }
  for (const row of historyRows.rows) {
    if (hashes.size >= historyCount) break;
    hashes.add(row.secret_hash);
  }

  for (const secretHash of hashes) {
    const matched = await verify(secretHash, candidatePassword).catch(
      () => false,
    );
    if (matched) {
      throw new BadRequestException(
        `Password cannot reuse any of your last ${historyCount} password(s)`,
      );
    }
  }
}
