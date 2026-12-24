'use client';

export interface WebAuthnCredentialDescriptorJSON {
  id: string;
  type: 'public-key';
  transports?: AuthenticatorTransport[];
}

export interface PasskeyCreationOptionsJSON {
  rp: PublicKeyCredentialRpEntity;
  user: {
    id: string;
    name: string;
    displayName: string;
  };
  challenge: string;
  pubKeyCredParams: PublicKeyCredentialParameters[];
  timeout?: number;
  excludeCredentials?: WebAuthnCredentialDescriptorJSON[];
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  attestation?: AttestationConveyancePreference;
  extensions?: AuthenticationExtensionsClientInputs;
}

export interface PasskeyRequestOptionsJSON {
  challenge: string;
  timeout?: number;
  rpId?: string;
  allowCredentials?: WebAuthnCredentialDescriptorJSON[];
  userVerification?: UserVerificationRequirement;
  extensions?: AuthenticationExtensionsClientInputs;
}

export interface PasskeyRegistrationResponseJSON {
  id: string;
  rawId: string;
  type: 'public-key';
  response: {
    clientDataJSON: string;
    attestationObject: string;
    transports?: AuthenticatorTransport[];
  };
  authenticatorAttachment?: 'platform' | 'cross-platform';
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
}

export interface PasskeyAuthenticationResponseJSON {
  id: string;
  rawId: string;
  type: 'public-key';
  response: {
    clientDataJSON: string;
    authenticatorData: string;
    signature: string;
    userHandle?: string;
  };
  authenticatorAttachment?: 'platform' | 'cross-platform';
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
}

export type PasskeyClientErrorCode =
  | 'unsupported'
  | 'cancelled'
  | 'already_registered'
  | 'domain_mismatch'
  | 'failed';

export class PasskeyClientError extends Error {
  readonly code: PasskeyClientErrorCode;

  constructor(code: PasskeyClientErrorCode, message: string) {
    super(message);
    this.name = 'PasskeyClientError';
    this.code = code;
  }
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function'
  );
}

export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  if (
    typeof window.PublicKeyCredential
      .isUserVerifyingPlatformAuthenticatorAvailable !== 'function'
  ) {
    return false;
  }
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64Url(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function mapWebAuthnError(error: unknown): PasskeyClientError {
  if (error instanceof PasskeyClientError) {
    return error;
  }
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'AbortError':
        return new PasskeyClientError('cancelled', error.message);
      case 'InvalidStateError':
        return new PasskeyClientError('already_registered', error.message);
      case 'SecurityError':
        return new PasskeyClientError('domain_mismatch', error.message);
      case 'NotSupportedError':
        return new PasskeyClientError('unsupported', error.message);
      default:
        return new PasskeyClientError('failed', error.message);
    }
  }
  return new PasskeyClientError(
    'failed',
    error instanceof Error ? error.message : 'WebAuthn operation failed',
  );
}

const KNOWN_TRANSPORTS = new Set<AuthenticatorTransport>([
  'ble',
  'hybrid',
  'internal',
  'nfc',
  'usb',
]);

function filterTransports(
  raw: string[] | undefined,
): AuthenticatorTransport[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  const narrowed = raw.filter((item): item is AuthenticatorTransport =>
    KNOWN_TRANSPORTS.has(item as AuthenticatorTransport),
  );
  return narrowed.length > 0 ? narrowed : undefined;
}

export async function createPasskeyCredential(
  options: PasskeyCreationOptionsJSON,
): Promise<PasskeyRegistrationResponseJSON> {
  if (!isWebAuthnSupported()) {
    throw new PasskeyClientError(
      'unsupported',
      'WebAuthn passkeys are not supported in this browser.',
    );
  }

  const publicKey: PublicKeyCredentialCreationOptions = {
    rp: options.rp,
    user: {
      id: base64UrlToBytes(options.user.id),
      name: options.user.name,
      displayName: options.user.displayName,
    },
    challenge: base64UrlToBytes(options.challenge),
    pubKeyCredParams: options.pubKeyCredParams,
    timeout: options.timeout,
    excludeCredentials: options.excludeCredentials?.map((cred) => ({
      id: base64UrlToBytes(cred.id),
      type: cred.type,
      transports: cred.transports,
    })),
    authenticatorSelection: options.authenticatorSelection,
    attestation: options.attestation,
    extensions: options.extensions,
  };

  let credential: Credential | null;
  try {
    credential = await navigator.credentials.create({ publicKey });
  } catch (error) {
    throw mapWebAuthnError(error);
  }

  if (!(credential instanceof PublicKeyCredential)) {
    throw new PasskeyClientError('failed', 'No passkey credential returned.');
  }

  const response = credential.response as AuthenticatorAttestationResponse;
  const transports =
    typeof response.getTransports === 'function'
      ? filterTransports(response.getTransports())
      : undefined;

  const attachment =
    credential.authenticatorAttachment === 'platform' ||
    credential.authenticatorAttachment === 'cross-platform'
      ? credential.authenticatorAttachment
      : undefined;

  return {
    id: credential.id,
    rawId: bytesToBase64Url(credential.rawId),
    type: 'public-key',
    response: {
      clientDataJSON: bytesToBase64Url(response.clientDataJSON),
      attestationObject: bytesToBase64Url(response.attestationObject),
      ...(transports ? { transports } : {}),
    },
    ...(attachment ? { authenticatorAttachment: attachment } : {}),
    clientExtensionResults: credential.getClientExtensionResults(),
  };
}

export async function getPasskeyAssertion(
  options: PasskeyRequestOptionsJSON,
): Promise<PasskeyAuthenticationResponseJSON> {
  if (!isWebAuthnSupported()) {
    throw new PasskeyClientError(
      'unsupported',
      'WebAuthn passkeys are not supported in this browser.',
    );
  }

  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToBytes(options.challenge),
    timeout: options.timeout,
    rpId: options.rpId,
    allowCredentials: options.allowCredentials?.map((cred) => ({
      id: base64UrlToBytes(cred.id),
      type: cred.type,
      transports: cred.transports,
    })),
    userVerification: options.userVerification,
    extensions: options.extensions,
  };

  let credential: Credential | null;
  try {
    credential = await navigator.credentials.get({ publicKey });
  } catch (error) {
    throw mapWebAuthnError(error);
  }

  if (!(credential instanceof PublicKeyCredential)) {
    throw new PasskeyClientError('failed', 'No passkey assertion returned.');
  }

  const response = credential.response as AuthenticatorAssertionResponse;
  const attachment =
    credential.authenticatorAttachment === 'platform' ||
    credential.authenticatorAttachment === 'cross-platform'
      ? credential.authenticatorAttachment
      : undefined;

  return {
    id: credential.id,
    rawId: bytesToBase64Url(credential.rawId),
    type: 'public-key',
    response: {
      clientDataJSON: bytesToBase64Url(response.clientDataJSON),
      authenticatorData: bytesToBase64Url(response.authenticatorData),
      signature: bytesToBase64Url(response.signature),
      ...(response.userHandle
        ? { userHandle: bytesToBase64Url(response.userHandle) }
        : {}),
    },
    ...(attachment ? { authenticatorAttachment: attachment } : {}),
    clientExtensionResults: credential.getClientExtensionResults(),
  };
}
