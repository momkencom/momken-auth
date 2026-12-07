import { describe, expect, it } from 'vitest';
import { WebAuthnServerAdapter } from './webauthn.adapter.js';

describe('WebAuthnServerAdapter', () => {
  const adapter = new WebAuthnServerAdapter();

  it('rejects malformed registration responses instead of accepting client-supplied credential data', async () => {
    await expect(
      adapter.verifyRegistrationResponse({
        response: {
          id: 'not-a-real-credential',
          rawId: 'not-a-real-credential',
          type: 'public-key',
          response: { clientDataJSON: 'invalid', attestationObject: 'invalid' },
          clientExtensionResults: {},
        } as never,
        expectedChallenge: 'challenge',
        expectedOrigin: 'https://auth.example.com',
        expectedRPID: 'auth.example.com',
        requireUserVerification: true,
      }),
    ).rejects.toThrow();
  });

  it('rejects malformed authentication assertions before a session can be issued', async () => {
    await expect(
      adapter.verifyAuthenticationResponse({
        response: {
          id: 'not-a-real-credential',
          rawId: 'not-a-real-credential',
          type: 'public-key',
          response: {
            clientDataJSON: 'invalid',
            authenticatorData: 'invalid',
            signature: 'invalid',
          },
          clientExtensionResults: {},
        } as never,
        expectedChallenge: 'challenge',
        expectedOrigin: 'https://auth.example.com',
        expectedRPID: 'auth.example.com',
        requireUserVerification: true,
        credential: {
          id: 'not-a-real-credential',
          publicKey: new Uint8Array([1, 2, 3]),
          counter: 0,
        },
      }),
    ).rejects.toThrow();
  });
});
