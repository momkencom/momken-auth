import { randomUUID } from 'node:crypto';
import type { DatabaseQuery } from '../database/database.service.js';

const DEFAULT_ABSOLUTE_TTL_MS = 12 * 60 * 60 * 1000;
const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DEFAULT_MAX_CONCURRENT_SESSIONS = 10;
const MAX_CONCURRENT_SESSIONS = 100;

export type SessionPolicy = {
  absoluteTtlMs: number;
  idleTimeoutMs: number;
  maxConcurrentSessions: number;
};

function readDuration(
  name: string,
  value: string | undefined,
  fallback: number,
): number {
  if (value === undefined || value.trim() === '') return fallback;
  if (!/^\d+$/.test(value))
    throw new Error(`${name} must be a positive integer in milliseconds`);
  const parsed = Number(value);
  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1000 ||
    parsed > MAX_SESSION_TTL_MS
  ) {
    throw new Error(
      `${name} must be between 1000 and ${MAX_SESSION_TTL_MS} milliseconds`,
    );
  }
  return parsed;
}

export function resolveSessionPolicy(
  env: NodeJS.ProcessEnv = process.env,
): SessionPolicy {
  const absoluteTtlMs = readDuration(
    'AUTH_SESSION_TTL_MS',
    env.AUTH_SESSION_TTL_MS,
    DEFAULT_ABSOLUTE_TTL_MS,
  );
  const idleTimeoutMs = readDuration(
    'AUTH_SESSION_IDLE_TIMEOUT_MS',
    env.AUTH_SESSION_IDLE_TIMEOUT_MS,
    DEFAULT_IDLE_TIMEOUT_MS,
  );
  if (idleTimeoutMs > absoluteTtlMs) {
    throw new Error(
      'AUTH_SESSION_IDLE_TIMEOUT_MS idle timeout cannot exceed AUTH_SESSION_TTL_MS',
    );
  }
  const rawMaxSessions = env.AUTH_SESSION_MAX_CONCURRENT?.trim();
  const maxConcurrentSessions = rawMaxSessions
    ? Number(rawMaxSessions)
    : DEFAULT_MAX_CONCURRENT_SESSIONS;
  if (
    !/^\d+$/.test(rawMaxSessions || String(DEFAULT_MAX_CONCURRENT_SESSIONS)) ||
    !Number.isSafeInteger(maxConcurrentSessions) ||
    maxConcurrentSessions < 1 ||
    maxConcurrentSessions > MAX_CONCURRENT_SESSIONS
  ) {
    throw new Error(
      `AUTH_SESSION_MAX_CONCURRENT must be between 1 and ${MAX_CONCURRENT_SESSIONS}`,
    );
  }
  return { absoluteTtlMs, idleTimeoutMs, maxConcurrentSessions };
}

/** Keep only the newest configured number of live sessions before issuing another.
 * The no-op principal update serializes PostgreSQL issuers for the same principal;
 * SQLite transactions already take an immediate write lock.
 */
export async function enforceConcurrentSessionLimit(
  query: DatabaseQuery,
  principalId: string,
  now: number,
  maxConcurrentSessions: number,
  idleTimeoutMs: number,
): Promise<number> {
  await query('UPDATE principals SET updated_at = updated_at WHERE id = ?', [
    principalId,
  ]);
  const active = await query<{ id: string }>(
    `SELECT id FROM auth_sessions
     WHERE principal_id = ? AND revoked_at IS NULL AND expires_at > ?
       AND last_activity_at > ?
     ORDER BY created_at DESC, id DESC`,
    [principalId, now, now - idleTimeoutMs],
  );
  const toRevoke = active.rows.slice(maxConcurrentSessions - 1);
  let revokedCount = 0;
  for (const session of toRevoke) {
    const revoked = await query(
      'UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
      [now, session.id],
    );
    revokedCount += revoked.rowCount;
  }
  if (revokedCount > 0) {
    await query(
      `INSERT INTO audit_events
       (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?)`,
      [
        randomUUID(),
        principalId,
        'auth.concurrent_session_limit',
        'success',
        JSON.stringify({ limit: maxConcurrentSessions, revokedCount }),
        now,
      ],
    );
  }
  return revokedCount;
}
