const DEFAULT_ABSOLUTE_TTL_MS = 12 * 60 * 60 * 1000;
const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type SessionPolicy = {
  absoluteTtlMs: number;
  idleTimeoutMs: number;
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
  return { absoluteTtlMs, idleTimeoutMs };
}
