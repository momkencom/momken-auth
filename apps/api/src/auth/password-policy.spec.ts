import { afterEach, describe, expect, it } from 'vitest';
import { resolvePasswordPolicy } from './password-policy.js';

const oldMinLength = process.env.AUTH_PASSWORD_MIN_LENGTH;
const oldHistoryCount = process.env.AUTH_PASSWORD_HISTORY_COUNT;

afterEach(() => {
  if (oldMinLength === undefined) delete process.env.AUTH_PASSWORD_MIN_LENGTH;
  else process.env.AUTH_PASSWORD_MIN_LENGTH = oldMinLength;
  if (oldHistoryCount === undefined)
    delete process.env.AUTH_PASSWORD_HISTORY_COUNT;
  else process.env.AUTH_PASSWORD_HISTORY_COUNT = oldHistoryCount;
});

describe('password policy configuration', () => {
  it('defaults to a 12 character minimum and five previous passwords', () => {
    delete process.env.AUTH_PASSWORD_MIN_LENGTH;
    delete process.env.AUTH_PASSWORD_HISTORY_COUNT;
    expect(resolvePasswordPolicy()).toEqual({ minLength: 12, historyCount: 5 });
  });

  it('accepts supported policy overrides', () => {
    process.env.AUTH_PASSWORD_MIN_LENGTH = '16';
    process.env.AUTH_PASSWORD_HISTORY_COUNT = '3';
    expect(resolvePasswordPolicy()).toEqual({ minLength: 16, historyCount: 3 });
  });

  it('rejects out-of-range policy values', () => {
    process.env.AUTH_PASSWORD_MIN_LENGTH = '11';
    expect(() => resolvePasswordPolicy()).toThrow('AUTH_PASSWORD_MIN_LENGTH');
    process.env.AUTH_PASSWORD_MIN_LENGTH = '12';
    process.env.AUTH_PASSWORD_HISTORY_COUNT = '11';
    expect(() => resolvePasswordPolicy()).toThrow(
      'AUTH_PASSWORD_HISTORY_COUNT',
    );
  });
});
