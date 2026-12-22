import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import { assertSameOriginForCookieMutation } from './admin.guard.js';

function makeRequest(
  method: string,
  headers: Record<string, string | undefined> = {},
): Request {
  return { method, headers } as Request;
}

describe('assertSameOriginForCookieMutation', () => {
  it.each(['GET', 'HEAD', 'OPTIONS'])(
    'does not require Origin for %s requests',
    (method) => {
      expect(() =>
        assertSameOriginForCookieMutation(makeRequest(method)),
      ).not.toThrow();
    },
  );

  it('rejects unsafe cookie mutations when Origin is missing', () => {
    expect(() =>
      assertSameOriginForCookieMutation(
        makeRequest('POST', { host: 'auth.momken.com' }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows an unsafe cookie mutation from the request host', () => {
    expect(() =>
      assertSameOriginForCookieMutation(
        makeRequest('POST', {
          origin: 'https://auth.momken.com',
          host: 'auth.momken.com',
        }),
      ),
    ).not.toThrow();
  });

  it('rejects an unsafe cookie mutation from a different origin', () => {
    expect(() =>
      assertSameOriginForCookieMutation(
        makeRequest('POST', {
          origin: 'https://attacker.example',
          host: 'auth.momken.com',
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
