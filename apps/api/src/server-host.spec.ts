import { describe, expect, it } from 'vitest';
import { resolveListenHost } from './server-host.js';

describe('resolveListenHost', () => {
  it('uses an explicit host when configured', () => {
    expect(resolveListenHost({ HOST: '127.0.0.1' })).toBe('127.0.0.1');
  });

  it('preserves the all-interface default for existing deployments', () => {
    expect(resolveListenHost({})).toBe('0.0.0.0');
  });

  it('rejects an empty host override', () => {
    expect(() => resolveListenHost({ HOST: '   ' })).toThrow('HOST must not be empty');
  });
});
