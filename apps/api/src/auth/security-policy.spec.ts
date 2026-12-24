import { describe, expect, it } from 'vitest';
import {
  buildDefaultSecurityPolicy,
  formatTtlDuration,
  getPasswordExpirationState,
  getPasswordMinAgeRetryAt,
  isStepUpFresh,
  pickPublicPasswordPolicy,
  rowToSecurityPolicy,
  validatePasswordAgainstPolicy,
  validateSecurityPolicyInput,
} from './security-policy.js';

describe('security-policy domain rules', () => {
  it('builds defaults from env session policy fallback', () => {
    const policy = buildDefaultSecurityPolicy({
      AUTH_SESSION_TTL_MS: '3600000',
      AUTH_SESSION_IDLE_TIMEOUT_MS: '600000',
    });
    expect(policy).toEqual({
      requireAdminStrongAuth: false,
      sessionAbsoluteTtlMs: 3_600_000,
      sessionIdleTimeoutMs: 600_000,
      maxConcurrentSessions: 10,
      stepUpTtlMs: 300_000,
      passwordMinLength: 12,
      passwordRequireUppercase: false,
      passwordRequireLowercase: false,
      passwordRequireNumber: false,
      passwordRequireSymbol: false,
      passwordMinUniqueChars: 0,
      passwordMaxConsecutiveChars: 0,
      passwordDisallowUserInfo: false,
      passwordDisallowCommon: false,
      passwordMaxAgeDays: 0,
      passwordMinAgeHours: 0,
      passwordHistoryCount: 0,
      passwordResetTtlMs: 3_600_000,
      emailVerificationTtlMs: 86_400_000,
    });
  });

  it('maps SQLite integer booleans and PostgreSQL string bigints safely', () => {
    const mapped = rowToSecurityPolicy({
      require_admin_strong_auth: 1,
      session_absolute_ttl_ms: '86400000',
      session_idle_timeout_ms: '900000',
      max_concurrent_sessions: 5,
      step_up_ttl_ms: '600000',
      password_min_length: 14,
      password_require_uppercase: 1,
      password_require_lowercase: true,
      password_require_number: 1,
      password_require_symbol: 0,
      password_min_unique_chars: 10,
      password_max_consecutive_chars: 2,
      password_disallow_user_info: 1,
      password_disallow_common: true,
      password_max_age_days: 90,
      password_min_age_hours: 24,
      password_history_count: 5,
      password_reset_ttl_ms: '1800000',
      email_verification_ttl_ms: '43200000',
    });
    expect(mapped).toEqual({
      requireAdminStrongAuth: true,
      sessionAbsoluteTtlMs: 86_400_000,
      sessionIdleTimeoutMs: 900_000,
      maxConcurrentSessions: 5,
      stepUpTtlMs: 600_000,
      passwordMinLength: 14,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumber: true,
      passwordRequireSymbol: false,
      passwordMinUniqueChars: 10,
      passwordMaxConsecutiveChars: 2,
      passwordDisallowUserInfo: true,
      passwordDisallowCommon: true,
      passwordMaxAgeDays: 90,
      passwordMinAgeHours: 24,
      passwordHistoryCount: 5,
      passwordResetTtlMs: 1_800_000,
      emailVerificationTtlMs: 43_200_000,
    });
  });

  it('rejects out-of-range and conflicting policy bounds', () => {
    const base = buildDefaultSecurityPolicy({});
    expect(() =>
      validateSecurityPolicyInput({
        ...base,
        sessionAbsoluteTtlMs: 600_000,
        sessionIdleTimeoutMs: 900_000,
      }),
    ).toThrow(/idle timeout/i);
    expect(() =>
      validateSecurityPolicyInput({ ...base, passwordMinLength: 4 }),
    ).toThrow(/minimum length/i);
    expect(() =>
      validateSecurityPolicyInput({ ...base, maxConcurrentSessions: 101 }),
    ).toThrow(/concurrent sessions/i);
    expect(() =>
      validateSecurityPolicyInput({ ...base, stepUpTtlMs: 7_200_000 }),
    ).toThrow(/step-up/i);
    expect(() =>
      validateSecurityPolicyInput({
        ...base,
        passwordMinLength: 10,
        passwordMinUniqueChars: 12,
      }),
    ).toThrow(/unique characters/i);
    expect(() =>
      validateSecurityPolicyInput({ ...base, passwordMaxConsecutiveChars: 20 }),
    ).toThrow(/consecutive/i);
    expect(() =>
      validateSecurityPolicyInput({
        ...base,
        passwordMaxAgeDays: 1,
        passwordMinAgeHours: 24,
      }),
    ).toThrow(/minimum age/i);
    expect(() =>
      validateSecurityPolicyInput({ ...base, passwordHistoryCount: 25 }),
    ).toThrow(/history/i);
    expect(() =>
      validateSecurityPolicyInput({ ...base, passwordResetTtlMs: 60_000 }),
    ).toThrow(/reset token/i);
    expect(() =>
      validateSecurityPolicyInput({ ...base, emailVerificationTtlMs: 60_000 }),
    ).toThrow(/verification link/i);
  });

  it('validates passwords against character classes, uniqueness, runs, user info, and common blocklist', () => {
    const policy = pickPublicPasswordPolicy({
      ...buildDefaultSecurityPolicy({}),
      passwordMinLength: 10,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumber: true,
      passwordRequireSymbol: true,
      passwordMinUniqueChars: 8,
      passwordMaxConsecutiveChars: 2,
      passwordDisallowUserInfo: true,
      passwordDisallowCommon: true,
    });

    const failing = validatePasswordAgainstPolicy('weakpass', policy);
    expect(failing.valid).toBe(false);
    expect(failing.errors.length).toBeGreaterThanOrEqual(4);

    expect(
      validatePasswordAgainstPolicy('AAAbb1!cc2', policy).errors,
    ).toContain(
      'Password must not contain more than 2 identical consecutive characters',
    );

    expect(
      validatePasswordAgainstPolicy('Abc1!Abc1!', policy).errors,
    ).toContain('Password must include at least 8 distinct characters');

    expect(
      validatePasswordAgainstPolicy('AliceM!9876x', policy, {
        email: 'alice.smith@example.com',
        displayName: 'Alice Mercer',
      }).errors,
    ).toContain('Password must not contain your email address or display name');

    expect(
      validatePasswordAgainstPolicy('Password1234!', policy).errors,
    ).toContain(
      'Password is too common or predictable; choose a stronger password',
    );

    expect(
      validatePasswordAgainstPolicy('V3ry$tr0ngUn1q!', policy, {
        email: 'alice.smith@example.com',
        displayName: 'Alice Mercer',
      }),
    ).toEqual({ valid: true, errors: [] });
  });

  it('computes password expiration, min-age cooldown bypass on expiry, and TTL labels', () => {
    const now = 1_700_000_000_000;
    const msPerDay = 86_400_000;

    expect(getPasswordExpirationState(now - 5 * msPerDay, 0, now)).toEqual({
      passwordChangedAt: new Date(now - 5 * msPerDay).toISOString(),
      passwordExpiresAt: null,
      passwordExpired: false,
    });

    const expired = getPasswordExpirationState(now - 31 * msPerDay, 30, now);
    expect(expired.passwordExpired).toBe(true);
    expect(expired.passwordExpiresAt).toBe(
      new Date(now - msPerDay).toISOString(),
    );

    // Min age blocks recent changes while active, but bypasses when expired
    const cooldownRetry = getPasswordMinAgeRetryAt(now - 3_600_000, 24, 30, now);
    expect(cooldownRetry?.toISOString()).toBe(
      new Date(now + 23 * 3_600_000).toISOString(),
    );
    expect(getPasswordMinAgeRetryAt(now - 31 * msPerDay, 24, 30, now)).toBeNull();

    expect(formatTtlDuration(1_800_000)).toBe('30 minutes');
    expect(formatTtlDuration(3_600_000)).toBe('1 hour');
    expect(formatTtlDuration(172_800_000)).toBe('2 days');
  });

  it('checks step-up freshness strictly against stepUpTtlMs', () => {
    const now = 1_700_000_000_000;
    expect(isStepUpFresh(null, 300_000, now)).toBe(false);
    expect(isStepUpFresh(now - 300_000, 300_000, now)).toBe(false);
    expect(isStepUpFresh(now - 299_999, 300_000, now)).toBe(true);
    expect(isStepUpFresh(now + 1000, 300_000, now)).toBe(true);
  });
});
