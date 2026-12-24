import type { DatabaseQuery } from '../database/database.service.js';
import { resolveSessionPolicy } from './session-policy.js';

export const SECURITY_POLICY_ID = 'default';

export const SESSION_ABSOLUTE_TTL_MIN_MS = 5 * 60 * 1000;
export const SESSION_ABSOLUTE_TTL_MAX_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_IDLE_TIMEOUT_MIN_MS = 60 * 1000;
export const SESSION_IDLE_TIMEOUT_MAX_MS = SESSION_ABSOLUTE_TTL_MAX_MS;
export const MAX_CONCURRENT_SESSIONS_MIN = 0; // 0 = unlimited
export const MAX_CONCURRENT_SESSIONS_MAX = 100;
export const STEP_UP_TTL_MIN_MS = 60 * 1000;
export const STEP_UP_TTL_MAX_MS = 60 * 60 * 1000;
export const PASSWORD_MIN_LENGTH_MIN = 8;
export const PASSWORD_MIN_LENGTH_MAX = 128;
export const PASSWORD_MIN_UNIQUE_CHARS_MIN = 0;
export const PASSWORD_MIN_UNIQUE_CHARS_MAX = 32;
export const PASSWORD_MAX_CONSECUTIVE_CHARS_MIN = 0;
export const PASSWORD_MAX_CONSECUTIVE_CHARS_MAX = 16;
export const PASSWORD_MAX_AGE_DAYS_MIN = 0;
export const PASSWORD_MAX_AGE_DAYS_MAX = 3650;
export const PASSWORD_MIN_AGE_HOURS_MIN = 0;
export const PASSWORD_MIN_AGE_HOURS_MAX = 720;
export const PASSWORD_HISTORY_COUNT_MIN = 0;
export const PASSWORD_HISTORY_COUNT_MAX = 24;
export const PASSWORD_RESET_TTL_MIN_MS = 5 * 60 * 1000;
export const PASSWORD_RESET_TTL_MAX_MS = 24 * 60 * 60 * 1000;
export const EMAIL_VERIFICATION_TTL_MIN_MS = 15 * 60 * 1000;
export const EMAIL_VERIFICATION_TTL_MAX_MS = 7 * 24 * 60 * 60 * 1000;

export const DEFAULT_MAX_CONCURRENT_SESSIONS = 10;
export const DEFAULT_STEP_UP_TTL_MS = 5 * 60 * 1000;
export const DEFAULT_PASSWORD_MIN_LENGTH = 12;
export const DEFAULT_PASSWORD_MIN_UNIQUE_CHARS = 0;
export const DEFAULT_PASSWORD_MAX_CONSECUTIVE_CHARS = 0;
export const DEFAULT_PASSWORD_MAX_AGE_DAYS = 0;
export const DEFAULT_PASSWORD_MIN_AGE_HOURS = 0;
export const DEFAULT_PASSWORD_HISTORY_COUNT = 0;
export const DEFAULT_PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
export const DEFAULT_EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '0123456789',
  '987654321',
  '9876543210',
  '11111111',
  '00000000',
  'password',
  'password1',
  'password12',
  'password123',
  'password1234',
  'passw0rd',
  'p@ssword',
  'p@ssw0rd',
  'qwerty',
  'qwerty123',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  'letmein',
  'welcome',
  'welcome1',
  'welcome123',
  'admin',
  'admin123',
  'admin1234',
  'administrator',
  'root',
  'changeme',
  'changeme123',
  'trustno1',
  'iloveyou',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'dragon',
  'monkey',
  'master',
  'shadow',
  'superman',
  'batman',
  'michael',
  'charlie',
  'thomas',
  'ashley',
  'bailey',
  'cookie',
  'pepper',
  'secret',
  'default',
  'momken',
  'momkenauth',
  'test1234',
  'testing123',
  'abcd1234',
  'abc12345',
  'qazwsxedc',
  '1qaz2wsx',
  '1q2w3e4r',
  '1q2w3e4r5t',
  'zaq12wsx',
]);

const COMMON_WEAK_STEMS = new Set([
  'password',
  'passw0rd',
  'p@ssword',
  'p@ssw0rd',
  'qwerty',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  'letmein',
  'welcome',
  'admin',
  'administrator',
  'changeme',
  'iloveyou',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'dragon',
  'monkey',
  'master',
  'shadow',
  'superman',
  'momken',
  'momkenauth',
]);

export interface PasswordPolicyConfig {
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSymbol: boolean;
  passwordMinUniqueChars: number;
  passwordMaxConsecutiveChars: number;
  passwordDisallowUserInfo: boolean;
  passwordDisallowCommon: boolean;
  passwordMaxAgeDays: number;
  passwordMinAgeHours: number;
  passwordHistoryCount: number;
}

export interface SecurityPolicyConfig extends PasswordPolicyConfig {
  requireAdminStrongAuth: boolean;
  sessionAbsoluteTtlMs: number;
  sessionIdleTimeoutMs: number;
  maxConcurrentSessions: number;
  stepUpTtlMs: number;
  passwordResetTtlMs: number;
  emailVerificationTtlMs: number;
}

export interface PasswordContext {
  email?: string | null;
  displayName?: string | null;
}

export interface PasswordExpirationState {
  passwordChangedAt: string | null;
  passwordExpiresAt: string | null;
  passwordExpired: boolean;
}

export interface SecurityPolicyRow {
  require_admin_strong_auth: boolean | number;
  session_absolute_ttl_ms?: number | string | null;
  session_idle_timeout_ms?: number | string | null;
  max_concurrent_sessions?: number | string | null;
  step_up_ttl_ms?: number | string | null;
  password_min_length?: number | string | null;
  password_require_uppercase?: boolean | number | null;
  password_require_lowercase?: boolean | number | null;
  password_require_number?: boolean | number | null;
  password_require_symbol?: boolean | number | null;
  password_min_unique_chars?: number | string | null;
  password_max_consecutive_chars?: number | string | null;
  password_disallow_user_info?: boolean | number | null;
  password_disallow_common?: boolean | number | null;
  password_max_age_days?: number | string | null;
  password_min_age_hours?: number | string | null;
  password_history_count?: number | string | null;
  password_reset_ttl_ms?: number | string | null;
  email_verification_ttl_ms?: number | string | null;
  updated_at?: number | string | null;
  updated_by_principal_id?: string | null;
}

export const SECURITY_POLICY_SELECT_COLUMNS = `
  require_admin_strong_auth,
  session_absolute_ttl_ms,
  session_idle_timeout_ms,
  max_concurrent_sessions,
  step_up_ttl_ms,
  password_min_length,
  password_require_uppercase,
  password_require_lowercase,
  password_require_number,
  password_require_symbol,
  password_min_unique_chars,
  password_max_consecutive_chars,
  password_disallow_user_info,
  password_disallow_common,
  password_max_age_days,
  password_min_age_hours,
  password_history_count,
  password_reset_ttl_ms,
  email_verification_ttl_ms,
  updated_at,
  updated_by_principal_id
`;

function toFiniteNumber(
  value: number | string | null | undefined,
  fallback: number,
): number {
  if (value === null || value === undefined) return fallback;
  const parsed = typeof value === 'string' ? Number(value) : value;
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

function toBoolean(
  value: boolean | number | null | undefined,
  fallback = false,
): boolean {
  if (value === null || value === undefined) return fallback;
  return Boolean(value);
}

export function buildDefaultSecurityPolicy(
  env: NodeJS.ProcessEnv = process.env,
): SecurityPolicyConfig {
  const session = resolveSessionPolicy(env);
  return {
    requireAdminStrongAuth: false,
    sessionAbsoluteTtlMs: session.absoluteTtlMs,
    sessionIdleTimeoutMs: session.idleTimeoutMs,
    maxConcurrentSessions: DEFAULT_MAX_CONCURRENT_SESSIONS,
    stepUpTtlMs: DEFAULT_STEP_UP_TTL_MS,
    passwordMinLength: DEFAULT_PASSWORD_MIN_LENGTH,
    passwordRequireUppercase: false,
    passwordRequireLowercase: false,
    passwordRequireNumber: false,
    passwordRequireSymbol: false,
    passwordMinUniqueChars: DEFAULT_PASSWORD_MIN_UNIQUE_CHARS,
    passwordMaxConsecutiveChars: DEFAULT_PASSWORD_MAX_CONSECUTIVE_CHARS,
    passwordDisallowUserInfo: false,
    passwordDisallowCommon: false,
    passwordMaxAgeDays: DEFAULT_PASSWORD_MAX_AGE_DAYS,
    passwordMinAgeHours: DEFAULT_PASSWORD_MIN_AGE_HOURS,
    passwordHistoryCount: DEFAULT_PASSWORD_HISTORY_COUNT,
    passwordResetTtlMs: DEFAULT_PASSWORD_RESET_TTL_MS,
    emailVerificationTtlMs: DEFAULT_EMAIL_VERIFICATION_TTL_MS,
  };
}

export function rowToSecurityPolicy(
  row: SecurityPolicyRow | undefined,
  env: NodeJS.ProcessEnv = process.env,
): SecurityPolicyConfig {
  const defaults = buildDefaultSecurityPolicy(env);
  if (!row) return defaults;

  const sessionAbsoluteTtlMs = toFiniteNumber(
    row.session_absolute_ttl_ms,
    defaults.sessionAbsoluteTtlMs,
  );
  const rawIdle = toFiniteNumber(
    row.session_idle_timeout_ms,
    defaults.sessionIdleTimeoutMs,
  );
  const sessionIdleTimeoutMs = Math.min(rawIdle, sessionAbsoluteTtlMs);

  return {
    requireAdminStrongAuth: toBoolean(
      row.require_admin_strong_auth,
      defaults.requireAdminStrongAuth,
    ),
    sessionAbsoluteTtlMs,
    sessionIdleTimeoutMs,
    maxConcurrentSessions: toFiniteNumber(
      row.max_concurrent_sessions,
      defaults.maxConcurrentSessions,
    ),
    stepUpTtlMs: toFiniteNumber(row.step_up_ttl_ms, defaults.stepUpTtlMs),
    passwordMinLength: toFiniteNumber(
      row.password_min_length,
      defaults.passwordMinLength,
    ),
    passwordRequireUppercase: toBoolean(
      row.password_require_uppercase,
      defaults.passwordRequireUppercase,
    ),
    passwordRequireLowercase: toBoolean(
      row.password_require_lowercase,
      defaults.passwordRequireLowercase,
    ),
    passwordRequireNumber: toBoolean(
      row.password_require_number,
      defaults.passwordRequireNumber,
    ),
    passwordRequireSymbol: toBoolean(
      row.password_require_symbol,
      defaults.passwordRequireSymbol,
    ),
    passwordMinUniqueChars: toFiniteNumber(
      row.password_min_unique_chars,
      defaults.passwordMinUniqueChars,
    ),
    passwordMaxConsecutiveChars: toFiniteNumber(
      row.password_max_consecutive_chars,
      defaults.passwordMaxConsecutiveChars,
    ),
    passwordDisallowUserInfo: toBoolean(
      row.password_disallow_user_info,
      defaults.passwordDisallowUserInfo,
    ),
    passwordDisallowCommon: toBoolean(
      row.password_disallow_common,
      defaults.passwordDisallowCommon,
    ),
    passwordMaxAgeDays: toFiniteNumber(
      row.password_max_age_days,
      defaults.passwordMaxAgeDays,
    ),
    passwordMinAgeHours: toFiniteNumber(
      row.password_min_age_hours,
      defaults.passwordMinAgeHours,
    ),
    passwordHistoryCount: toFiniteNumber(
      row.password_history_count,
      defaults.passwordHistoryCount,
    ),
    passwordResetTtlMs: toFiniteNumber(
      row.password_reset_ttl_ms,
      defaults.passwordResetTtlMs,
    ),
    emailVerificationTtlMs: toFiniteNumber(
      row.email_verification_ttl_ms,
      defaults.emailVerificationTtlMs,
    ),
  };
}

export function pickPublicPasswordPolicy(
  policy: SecurityPolicyConfig,
): PasswordPolicyConfig {
  return {
    passwordMinLength: policy.passwordMinLength,
    passwordRequireUppercase: policy.passwordRequireUppercase,
    passwordRequireLowercase: policy.passwordRequireLowercase,
    passwordRequireNumber: policy.passwordRequireNumber,
    passwordRequireSymbol: policy.passwordRequireSymbol,
    passwordMinUniqueChars: policy.passwordMinUniqueChars,
    passwordMaxConsecutiveChars: policy.passwordMaxConsecutiveChars,
    passwordDisallowUserInfo: policy.passwordDisallowUserInfo,
    passwordDisallowCommon: policy.passwordDisallowCommon,
    passwordMaxAgeDays: policy.passwordMaxAgeDays,
    passwordMinAgeHours: policy.passwordMinAgeHours,
    passwordHistoryCount: policy.passwordHistoryCount,
  };
}

export function validateSecurityPolicyInput(
  policy: SecurityPolicyConfig,
): SecurityPolicyConfig {
  if (
    !Number.isSafeInteger(policy.sessionAbsoluteTtlMs) ||
    policy.sessionAbsoluteTtlMs < SESSION_ABSOLUTE_TTL_MIN_MS ||
    policy.sessionAbsoluteTtlMs > SESSION_ABSOLUTE_TTL_MAX_MS
  ) {
    throw new Error(
      `Session lifetime must be between ${SESSION_ABSOLUTE_TTL_MIN_MS / 60_000} minutes and ${SESSION_ABSOLUTE_TTL_MAX_MS / MS_PER_DAY} days`,
    );
  }
  if (
    !Number.isSafeInteger(policy.sessionIdleTimeoutMs) ||
    policy.sessionIdleTimeoutMs < SESSION_IDLE_TIMEOUT_MIN_MS ||
    policy.sessionIdleTimeoutMs > SESSION_IDLE_TIMEOUT_MAX_MS
  ) {
    throw new Error(
      `Session idle timeout must be between ${SESSION_IDLE_TIMEOUT_MIN_MS / 60_000} minute and ${SESSION_IDLE_TIMEOUT_MAX_MS / MS_PER_DAY} days`,
    );
  }
  if (policy.sessionIdleTimeoutMs > policy.sessionAbsoluteTtlMs) {
    throw new Error('Session idle timeout cannot exceed session lifetime');
  }
  if (
    !Number.isSafeInteger(policy.maxConcurrentSessions) ||
    policy.maxConcurrentSessions < MAX_CONCURRENT_SESSIONS_MIN ||
    policy.maxConcurrentSessions > MAX_CONCURRENT_SESSIONS_MAX
  ) {
    throw new Error(
      `Max concurrent sessions must be between ${MAX_CONCURRENT_SESSIONS_MIN} (unlimited) and ${MAX_CONCURRENT_SESSIONS_MAX}`,
    );
  }
  if (
    !Number.isSafeInteger(policy.stepUpTtlMs) ||
    policy.stepUpTtlMs < STEP_UP_TTL_MIN_MS ||
    policy.stepUpTtlMs > STEP_UP_TTL_MAX_MS
  ) {
    throw new Error(
      `Step-up freshness window must be between ${STEP_UP_TTL_MIN_MS / 60_000} and ${STEP_UP_TTL_MAX_MS / 60_000} minutes`,
    );
  }
  if (
    !Number.isSafeInteger(policy.passwordMinLength) ||
    policy.passwordMinLength < PASSWORD_MIN_LENGTH_MIN ||
    policy.passwordMinLength > PASSWORD_MIN_LENGTH_MAX
  ) {
    throw new Error(
      `Password minimum length must be between ${PASSWORD_MIN_LENGTH_MIN} and ${PASSWORD_MIN_LENGTH_MAX}`,
    );
  }
  if (
    !Number.isSafeInteger(policy.passwordMinUniqueChars) ||
    policy.passwordMinUniqueChars < PASSWORD_MIN_UNIQUE_CHARS_MIN ||
    policy.passwordMinUniqueChars > PASSWORD_MIN_UNIQUE_CHARS_MAX
  ) {
    throw new Error(
      `Minimum unique characters must be between ${PASSWORD_MIN_UNIQUE_CHARS_MIN} and ${PASSWORD_MIN_UNIQUE_CHARS_MAX}`,
    );
  }
  if (
    policy.passwordMinUniqueChars > 0 &&
    policy.passwordMinUniqueChars > policy.passwordMinLength
  ) {
    throw new Error(
      'Minimum unique characters cannot exceed password minimum length',
    );
  }
  if (
    !Number.isSafeInteger(policy.passwordMaxConsecutiveChars) ||
    policy.passwordMaxConsecutiveChars < PASSWORD_MAX_CONSECUTIVE_CHARS_MIN ||
    policy.passwordMaxConsecutiveChars > PASSWORD_MAX_CONSECUTIVE_CHARS_MAX
  ) {
    throw new Error(
      `Maximum consecutive identical characters must be between ${PASSWORD_MAX_CONSECUTIVE_CHARS_MIN} and ${PASSWORD_MAX_CONSECUTIVE_CHARS_MAX}`,
    );
  }
  if (
    !Number.isSafeInteger(policy.passwordMaxAgeDays) ||
    policy.passwordMaxAgeDays < PASSWORD_MAX_AGE_DAYS_MIN ||
    policy.passwordMaxAgeDays > PASSWORD_MAX_AGE_DAYS_MAX
  ) {
    throw new Error(
      `Password expiration interval must be between ${PASSWORD_MAX_AGE_DAYS_MIN} and ${PASSWORD_MAX_AGE_DAYS_MAX} days`,
    );
  }
  if (
    !Number.isSafeInteger(policy.passwordMinAgeHours) ||
    policy.passwordMinAgeHours < PASSWORD_MIN_AGE_HOURS_MIN ||
    policy.passwordMinAgeHours > PASSWORD_MIN_AGE_HOURS_MAX
  ) {
    throw new Error(
      `Password minimum age cooldown must be between ${PASSWORD_MIN_AGE_HOURS_MIN} and ${PASSWORD_MIN_AGE_HOURS_MAX} hours`,
    );
  }
  if (
    policy.passwordMaxAgeDays > 0 &&
    policy.passwordMinAgeHours > 0 &&
    policy.passwordMinAgeHours >= policy.passwordMaxAgeDays * 24
  ) {
    throw new Error(
      'Password minimum age cooldown must be shorter than password expiration interval',
    );
  }
  if (
    !Number.isSafeInteger(policy.passwordHistoryCount) ||
    policy.passwordHistoryCount < PASSWORD_HISTORY_COUNT_MIN ||
    policy.passwordHistoryCount > PASSWORD_HISTORY_COUNT_MAX
  ) {
    throw new Error(
      `Password history depth must be between ${PASSWORD_HISTORY_COUNT_MIN} and ${PASSWORD_HISTORY_COUNT_MAX}`,
    );
  }
  if (
    !Number.isSafeInteger(policy.passwordResetTtlMs) ||
    policy.passwordResetTtlMs < PASSWORD_RESET_TTL_MIN_MS ||
    policy.passwordResetTtlMs > PASSWORD_RESET_TTL_MAX_MS
  ) {
    throw new Error(
      `Password reset token lifetime must be between ${PASSWORD_RESET_TTL_MIN_MS / 60_000} minutes and ${PASSWORD_RESET_TTL_MAX_MS / MS_PER_HOUR} hours`,
    );
  }
  if (
    !Number.isSafeInteger(policy.emailVerificationTtlMs) ||
    policy.emailVerificationTtlMs < EMAIL_VERIFICATION_TTL_MIN_MS ||
    policy.emailVerificationTtlMs > EMAIL_VERIFICATION_TTL_MAX_MS
  ) {
    throw new Error(
      `Email verification link lifetime must be between ${EMAIL_VERIFICATION_TTL_MIN_MS / 60_000} minutes and ${EMAIL_VERIFICATION_TTL_MAX_MS / MS_PER_DAY} days`,
    );
  }
  return { ...policy };
}

function getMaxConsecutiveCharRun(password: string): number {
  let maxRun = 0;
  let currentRun = 0;
  let previousChar: string | null = null;
  for (const ch of password) {
    if (ch === previousChar) {
      currentRun += 1;
    } else {
      previousChar = ch;
      currentRun = 1;
    }
    if (currentRun > maxRun) maxRun = currentRun;
  }
  return maxRun;
}

function extractUserInfoTokens(context?: PasswordContext): string[] {
  if (!context) return [];
  const tokens = new Set<string>();
  const addToken = (raw: string | null | undefined) => {
    const clean = raw?.trim().toLowerCase();
    if (clean && clean.length >= 3) {
      tokens.add(clean);
    }
  };

  if (context.email) {
    const normalizedEmail = context.email.trim().toLowerCase();
    addToken(normalizedEmail);
    const [localPart] = normalizedEmail.split('@');
    addToken(localPart);
    if (localPart) {
      for (const segment of localPart.split(/[._+-]+/)) {
        addToken(segment);
      }
    }
  }

  if (context.displayName) {
    const normalizedName = context.displayName.trim().toLowerCase();
    addToken(normalizedName.replace(/\s+/g, ''));
    for (const segment of normalizedName.split(/[\s._-]+/)) {
      addToken(segment);
    }
  }

  return Array.from(tokens);
}

export function isCommonWeakPassword(password: string): boolean {
  const normalized = password.trim().toLowerCase();
  if (!normalized) return false;
  if (COMMON_WEAK_PASSWORDS.has(normalized)) return true;
  const stemMatch = normalized.match(/^(.+?)[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]*$/);
  const stem = stemMatch?.[1];
  return Boolean(stem && COMMON_WEAK_STEMS.has(stem));
}

export function validatePasswordAgainstPolicy(
  password: string,
  policy: PasswordPolicyConfig,
  context?: PasswordContext,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (password.length < policy.passwordMinLength) {
    errors.push(
      `Password must be at least ${policy.passwordMinLength} characters`,
    );
  }
  if (password.length > PASSWORD_MIN_LENGTH_MAX) {
    errors.push(
      `Password must be at most ${PASSWORD_MIN_LENGTH_MAX} characters`,
    );
  }
  if (policy.passwordRequireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Password must include at least one uppercase letter');
  }
  if (policy.passwordRequireLowercase && !/[a-z]/.test(password)) {
    errors.push('Password must include at least one lowercase letter');
  }
  if (policy.passwordRequireNumber && !/[0-9]/.test(password)) {
    errors.push('Password must include at least one number');
  }
  if (policy.passwordRequireSymbol && !/[^A-Za-z0-9]/.test(password)) {
    errors.push('Password must include at least one symbol');
  }
  if (policy.passwordMinUniqueChars > 0) {
    const uniqueCount = new Set(Array.from(password)).size;
    if (uniqueCount < policy.passwordMinUniqueChars) {
      errors.push(
        `Password must include at least ${policy.passwordMinUniqueChars} distinct characters`,
      );
    }
  }
  if (policy.passwordMaxConsecutiveChars > 0) {
    const maxRun = getMaxConsecutiveCharRun(password);
    if (maxRun > policy.passwordMaxConsecutiveChars) {
      errors.push(
        `Password must not contain more than ${policy.passwordMaxConsecutiveChars} identical consecutive characters`,
      );
    }
  }
  if (policy.passwordDisallowUserInfo) {
    const lowered = password.toLowerCase();
    const tokens = extractUserInfoTokens(context);
    if (tokens.some((token) => lowered.includes(token))) {
      errors.push(
        'Password must not contain your email address or display name',
      );
    }
  }
  if (policy.passwordDisallowCommon && isCommonWeakPassword(password)) {
    errors.push(
      'Password is too common or predictable; choose a stronger password',
    );
  }
  return { valid: errors.length === 0, errors };
}

export function getPasswordExpirationState(
  passwordUpdatedAt: number | string | null | undefined,
  passwordMaxAgeDays: number,
  now: number = Date.now(),
): PasswordExpirationState {
  if (passwordUpdatedAt === null || passwordUpdatedAt === undefined) {
    return {
      passwordChangedAt: null,
      passwordExpiresAt: null,
      passwordExpired: false,
    };
  }
  const changedMs =
    typeof passwordUpdatedAt === 'string'
      ? Number(passwordUpdatedAt)
      : passwordUpdatedAt;
  if (!Number.isFinite(changedMs) || changedMs <= 0) {
    return {
      passwordChangedAt: null,
      passwordExpiresAt: null,
      passwordExpired: false,
    };
  }
  const passwordChangedAt = new Date(changedMs).toISOString();
  if (passwordMaxAgeDays <= 0) {
    return {
      passwordChangedAt,
      passwordExpiresAt: null,
      passwordExpired: false,
    };
  }
  const expiresMs = changedMs + passwordMaxAgeDays * MS_PER_DAY;
  return {
    passwordChangedAt,
    passwordExpiresAt: new Date(expiresMs).toISOString(),
    passwordExpired: expiresMs <= now,
  };
}

export function getPasswordMinAgeRetryAt(
  passwordUpdatedAt: number | string | null | undefined,
  passwordMinAgeHours: number,
  passwordMaxAgeDays: number,
  now: number = Date.now(),
): Date | null {
  if (passwordMinAgeHours <= 0) return null;
  if (passwordUpdatedAt === null || passwordUpdatedAt === undefined) return null;
  const changedMs =
    typeof passwordUpdatedAt === 'string'
      ? Number(passwordUpdatedAt)
      : passwordUpdatedAt;
  if (!Number.isFinite(changedMs) || changedMs <= 0) return null;

  // Always permit immediate rotation if the password is already expired.
  if (passwordMaxAgeDays > 0 && changedMs + passwordMaxAgeDays * MS_PER_DAY <= now) {
    return null;
  }
  const earliestChangeMs = changedMs + passwordMinAgeHours * MS_PER_HOUR;
  return earliestChangeMs > now ? new Date(earliestChangeMs) : null;
}

export function formatTtlDuration(ttlMs: number): string {
  if (ttlMs >= MS_PER_DAY && ttlMs % MS_PER_DAY === 0) {
    const days = ttlMs / MS_PER_DAY;
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }
  if (ttlMs >= MS_PER_HOUR && ttlMs % MS_PER_HOUR === 0) {
    const hours = ttlMs / MS_PER_HOUR;
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }
  const minutes = Math.max(1, Math.round(ttlMs / 60_000));
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

export function isStepUpFresh(
  stepUpVerifiedAt: number | string | null | undefined,
  stepUpTtlMs: number,
  now: number = Date.now(),
): boolean {
  if (stepUpVerifiedAt === null || stepUpVerifiedAt === undefined) return false;
  const verifiedMs =
    typeof stepUpVerifiedAt === 'string'
      ? Number(stepUpVerifiedAt)
      : stepUpVerifiedAt;
  if (!Number.isFinite(verifiedMs) || verifiedMs <= 0) return false;
  return verifiedMs > now - stepUpTtlMs;
}

export function stepUpValidUntilIso(
  stepUpVerifiedAt: number | string | null | undefined,
  stepUpTtlMs: number,
  now: number = Date.now(),
): string | null {
  if (!isStepUpFresh(stepUpVerifiedAt, stepUpTtlMs, now)) return null;
  const verifiedMs =
    typeof stepUpVerifiedAt === 'string'
      ? Number(stepUpVerifiedAt)
      : stepUpVerifiedAt!;
  return new Date(verifiedMs + stepUpTtlMs).toISOString();
}

export async function loadSecurityPolicy(
  query: DatabaseQuery,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{
  policy: SecurityPolicyConfig;
  updatedAt: Date | null;
  updatedByPrincipalId: string | null;
}> {
  const rows = await query<SecurityPolicyRow>(
    `SELECT ${SECURITY_POLICY_SELECT_COLUMNS}
     FROM security_policies
     WHERE id = ? LIMIT 1`,
    [SECURITY_POLICY_ID],
  );
  const row = rows.rows[0];
  const policy = rowToSecurityPolicy(row, env);
  const updatedAtMs =
    row?.updated_at !== null && row?.updated_at !== undefined
      ? Number(row.updated_at)
      : null;
  return {
    policy,
    updatedAt:
      updatedAtMs !== null && Number.isFinite(updatedAtMs)
        ? new Date(updatedAtMs)
        : null,
    updatedByPrincipalId: row?.updated_by_principal_id ?? null,
  };
}

/**
 * Revokes the oldest active sessions for a principal so that inserting one new
 * session keeps the active session count <= maxConcurrentSessions.
 * A limit of 0 disables the cap.
 */
export async function enforceConcurrentSessionLimit(
  query: DatabaseQuery,
  principalId: string,
  maxConcurrentSessions: number,
  now: number,
): Promise<number> {
  if (maxConcurrentSessions <= 0) return 0;
  const keepExisting = maxConcurrentSessions - 1;
  const active = await query<{ id: string }>(
    `SELECT id FROM auth_sessions
     WHERE principal_id = ? AND revoked_at IS NULL AND expires_at > ?
     ORDER BY created_at DESC, id DESC`,
    [principalId, now],
  );
  if (active.rows.length <= keepExisting) return 0;
  const toRevoke = active.rows.slice(keepExisting).map((row) => row.id);
  let evicted = 0;
  for (const sessionId of toRevoke) {
    const result = await query(
      'UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
      [now, sessionId],
    );
    evicted += result.rowCount;
  }
  return evicted;
}
