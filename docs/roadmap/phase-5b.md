# Phase 5B — WebAuthn / Passkeys

## Delivered

- WebAuthn server verification through `@simplewebauthn/server`.
- Password-reauthenticated passkey enrollment with required resident credentials and user verification.
- Passwordless discoverable passkey authentication with required user verification.
- Exact origin and RP ID validation; production requires HTTPS and explicit configuration.
- Five-minute, one-use challenges; only SHA-256 challenge digests are stored.
- Credential ID uniqueness, indexed principal lookups, public-key storage, signature counter updates, backup/device metadata, and credential ownership checks.
- Session issuance uses the existing secure HttpOnly cookie behavior.
- Passkey listing and password-reauthenticated revocation, with audit events.
- SQLite and PostgreSQL migrations; PostgreSQL startup schema validation requires both new tables.

## Security decisions

- Passkeys are discoverable and passwordless; authentication does not reveal whether an email/account exists.
- User verification is required at registration and authentication. A verified passkey assertion is treated as phishing-resistant MFA for that sign-in.
- Public keys are not secrets; only credential metadata and public keys are stored. Private key material remains inside the authenticator/passkey provider.
- Challenge IDs bind the client response to one exact outstanding ceremony, avoiding cross-tab challenge ambiguity.

## API

- `POST /v1/auth/passkeys/registration/options` (authenticated; current password required)
- `POST /v1/auth/passkeys/registration/verify` (authenticated)
- `POST /v1/auth/passkeys/authentication/options` (public)
- `POST /v1/auth/passkeys/authentication/verify` (public; sets session cookie)
- `GET /v1/auth/passkeys` (authenticated)
- `POST /v1/auth/passkeys/:credentialId/revoke` (authenticated; current password required)

## Configuration

Set `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME`, and exact `WEBAUTHN_ORIGIN`. Production requires an HTTPS origin. RP ID must match the origin hostname or be one of its parent domains.

## Remaining release gates

- Browser/device compatibility testing with platform authenticators and roaming security keys.
- FIDO2/WebAuthn conformance and negative test vectors with real attestation/assertion fixtures.
- Threat model and independent security review.
- Admin UI and client SDK integration for the browser credential ceremonies.
- Production migration rehearsal, backup/restore, and disaster-recovery drills.

No production database was migrated and no production service was deployed.
