import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
  type VerifiedAuthenticationResponse,
  type VerifiedRegistrationResponse,
} from '@simplewebauthn/server';

export type RegistrationOptionsInput = Parameters<
  typeof generateRegistrationOptions
>[0];
export type AuthenticationOptionsInput = Parameters<
  typeof generateAuthenticationOptions
>[0];
export type RegistrationVerificationInput = Parameters<
  typeof verifyRegistrationResponse
>[0];
export type AuthenticationVerificationInput = Parameters<
  typeof verifyAuthenticationResponse
>[0];

export interface WebAuthnAdapter {
  generateRegistrationOptions(
    options: RegistrationOptionsInput,
  ): Promise<PublicKeyCredentialCreationOptionsJSON>;
  generateAuthenticationOptions(
    options: AuthenticationOptionsInput,
  ): Promise<PublicKeyCredentialRequestOptionsJSON>;
  verifyRegistrationResponse(
    options: RegistrationVerificationInput,
  ): Promise<VerifiedRegistrationResponse>;
  verifyAuthenticationResponse(
    options: AuthenticationVerificationInput,
  ): Promise<VerifiedAuthenticationResponse>;
}

export class WebAuthnServerAdapter implements WebAuthnAdapter {
  generateRegistrationOptions(options: RegistrationOptionsInput) {
    return generateRegistrationOptions(options);
  }

  generateAuthenticationOptions(options: AuthenticationOptionsInput) {
    return generateAuthenticationOptions(options);
  }

  verifyRegistrationResponse(options: RegistrationVerificationInput) {
    return verifyRegistrationResponse(options);
  }

  verifyAuthenticationResponse(options: AuthenticationVerificationInput) {
    return verifyAuthenticationResponse(options);
  }
}

export type { AuthenticationResponseJSON, RegistrationResponseJSON };
export const WEBAUTHN_ADAPTER = Symbol('WEBAUTHN_ADAPTER');
