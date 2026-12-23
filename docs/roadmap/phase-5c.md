# Phase 5C — Enterprise Session & Identity Policies

## Delivered in this increment

- Added `POST /v1/auth/sessions/revoke-all` for global sign-out across all active sessions belonging to the authenticated principal.
- Revokes the current session and every other unexpired session atomically; expired and already-revoked rows are left unchanged.
- Clears the browser session cookie after the revocation transaction succeeds.
- Writes an `auth.sessions_revoked` audit event with the number of sessions revoked; no bearer token or credential data is recorded.
- Added service-level regression coverage proving that multiple session tokens become unusable after global sign-out.

## Existing session controls

- Session listing and per-session revocation remain available.
- Password changes revoke all sessions except the current session.
- Password reset revokes all active sessions and pending MFA challenges.

## Delivered across Phase 5C increments

- Configurable absolute and idle session lifetimes, with database-backed last-activity tracking.
- Configurable per-principal concurrent-session cap; oldest active sessions are revoked transactionally before a new session is issued.
- A security audit event records the limit and number of sessions revoked without recording session tokens or credentials.
- MFA login challenges allow five invalid authenticator/recovery attempts, then consume the challenge and return HTTP 429; attempts are counted atomically and audited without recording submitted codes.
- Password and MFA sign-ins record keyed IP/user-agent fingerprints; changed contexts emit a redacted `auth.login_context_changed` audit signal without storing raw addresses or user-agent strings.

## Remaining work

- Risk-based step-up enforcement, adaptive scoring beyond new-context signals, and browser-level verification of global sign-out and cross-instance PostgreSQL behavior.
- Browser-level verification of the global sign-out flow and cross-instance PostgreSQL behavior.

No production database was migrated and no production service was deployed.
