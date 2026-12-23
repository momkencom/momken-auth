import { afterEach, describe, expect, it } from 'vitest';
import { resolveSessionPolicy } from './session-policy.js';

describe('resolveSessionPolicy', () => {
  const oldAbsolute = process.env.AUTH_SESSION_TTL_MS;
  const oldIdle = process.env.AUTH_SESSION_IDLE_TIMEOUT_MS;
  const oldMax = process.env.AUTH_SESSION_MAX_CONCURRENT;

  afterEach(() => {
    if (oldAbsolute === undefined) delete process.env.AUTH_SESSION_TTL_MS;
    else process.env.AUTH_SESSION_TTL_MS = oldAbsolute;
    if (oldIdle === undefined) delete process.env.AUTH_SESSION_IDLE_TIMEOUT_MS;
    else process.env.AUTH_SESSION_IDLE_TIMEOUT_MS = oldIdle;
    if (oldMax === undefined) delete process.env.AUTH_SESSION_MAX_CONCURRENT;
    else process.env.AUTH_SESSION_MAX_CONCURRENT = oldMax;
  });

  it('uses a 12-hour absolute lifetime and 30-minute idle timeout by default', () => {
    delete process.env.AUTH_SESSION_TTL_MS;
    delete process.env.AUTH_SESSION_IDLE_TIMEOUT_MS;
    expect(resolveSessionPolicy()).toEqual({
      absoluteTtlMs: 12 * 60 * 60 * 1000,
      idleTimeoutMs: 30 * 60 * 1000,
      maxConcurrentSessions: 10,
    });
  });

  it('accepts an idle timeout shorter than a configured absolute lifetime', () => {
    process.env.AUTH_SESSION_TTL_MS = '3600000';
    process.env.AUTH_SESSION_IDLE_TIMEOUT_MS = '600000';
    expect(resolveSessionPolicy()).toEqual({
      absoluteTtlMs: 3600000,
      idleTimeoutMs: 600000,
      maxConcurrentSessions: 10,
    });
  });

  it('uses the default session cap when the environment value is blank', () => {
    process.env.AUTH_SESSION_MAX_CONCURRENT = '  ';
    expect(resolveSessionPolicy().maxConcurrentSessions).toBe(10);
  });

  it('rejects invalid, zero, or overlong session policy values', () => {
    process.env.AUTH_SESSION_TTL_MS = '0';
    expect(() => resolveSessionPolicy()).toThrow('AUTH_SESSION_TTL_MS');
    process.env.AUTH_SESSION_TTL_MS = '3600000';
    process.env.AUTH_SESSION_IDLE_TIMEOUT_MS = '7200000';
    expect(() => resolveSessionPolicy()).toThrow('idle timeout cannot exceed');
    delete process.env.AUTH_SESSION_IDLE_TIMEOUT_MS;
    process.env.AUTH_SESSION_MAX_CONCURRENT = '101';
    expect(() => resolveSessionPolicy()).toThrow('AUTH_SESSION_MAX_CONCURRENT');
  });
});
