# Momken Auth — Security Review Findings

**Review date:** 2026-12-19  
**Reviewed repository:** `momkencom/momken-auth`  
**Reviewed base commit:** `a92e767cccef67172ed40f74479e146fffbb7de0`  
**Review type:** Static, read-only source review  
**Status:** Preliminary findings; remediation and runtime verification are not included in this change.

## Executive summary

The codebase has a substantial authentication foundation: Argon2 password hashing, hashed opaque session/token storage, OAuth authorization-code flow with PKCE S256, refresh-token rotation and reuse detection, MFA/passkeys, and database-backed throttling.

The review identified five areas that should be addressed or explicitly validated before production approval:

| ID | Severity | Finding | Confidence |
|---|---|---|---|
| AUTH-01 | Medium (P2) | Cookie mutation guard accepts a missing `Origin` header | High |
| AUTH-02 | Medium (P2) | Reverse-proxy client IP trust is not explicitly configured in the API | Medium; deployment-dependent |
| AUTH-03 | Medium (P2) | Password-reset request may disclose account existence through response timing | Medium; verify with measurement |
| AUTH-04 | Medium (P2) | Content Security Policy is disabled without a visible replacement policy | High for reviewed configuration |
| AUTH-05 | Low–Medium (P3) | Repeated password-reset requests can invalidate previously issued links and create email noise | Medium; validate rate limits and UX |

These are code-review findings, not confirmed production exploits. No live deployment, production database, or browser-based attack simulation was tested.

---

## AUTH-01 — Missing Origin is accepted for cookie-authenticated mutations

**Severity:** Medium (P2)  
**Confidence:** High  
**Area:** Admin/session CSRF protection  
**File:** `apps/api/src/auth/admin.guard.ts`

### Evidence

The `assertSameOriginForCookieMutation()` path returns early when the request has no `Origin` header. This means the same-origin check is not enforced for that request shape.

### Impact

For state-changing endpoints authenticated by browser cookies, accepting requests without an Origin check weakens the CSRF boundary. Whether this is exploitable in a particular browser/deployment combination depends on cookie attributes, endpoint behavior, and other request validation.

### Recommendation

- Reject missing `Origin` for cookie-authenticated state-changing requests, unless a documented compatibility case applies.
- If compatibility is required, use a strict fallback based on `Referer` and/or Fetch Metadata; fail closed when neither provides a trustworthy same-origin signal.
- Keep non-browser bearer-token clients on a separately defined authentication path rather than weakening the cookie path.

### Regression tests

- Same-origin mutation with a valid Origin succeeds.
- Cross-origin mutation is rejected.
- Missing-Origin cookie mutation is rejected.
- Missing-Origin non-cookie/bearer request follows its separately documented policy.
- Cover relevant browser preflight and form-submit request shapes.

---

## AUTH-02 — Reverse-proxy client IP trust is not explicitly configured

**Severity:** Medium (P2), deployment-dependent  
**Confidence:** Medium  
**Area:** Rate limiting / reverse proxy  
**Files:** `apps/api/src/main.ts`, `deploy/nginx/auth.momken.com.conf`, `apps/api/src/throttling/database-throttler.storage.ts`

### Evidence

The reviewed Nginx virtual host forwards `X-Real-IP` and `X-Forwarded-For`. The reviewed API bootstrap does not explicitly configure Express `trust proxy`.

The database-backed throttler uses a client key supplied by the request layer. If that key is derived from `request.ip` while Express sees only the reverse proxy address, many clients may share one rate-limit bucket. Conversely, an overly broad proxy-trust setting could allow client-supplied forwarding headers to spoof the key.

### Impact

Depending on the actual deployment topology and framework adapter, IP-based limits may be ineffective per client or may cause unrelated users to share a bucket. This can lead to throttling collisions or weaken abuse controls.

### Recommendation

- Document the exact proxy chain for each deployment.
- Configure `trust proxy` narrowly for the known proxy hop(s) or trusted proxy CIDRs; do not blindly trust arbitrary forwarded headers.
- Ensure the edge proxy overwrites/sanitizes forwarding headers from untrusted clients.
- Prefer account-based controls in addition to IP-based controls.

### Regression tests

- Requests through the production-like proxy resolve to the expected client IP.
- Spoofed `X-Forwarded-For` from an untrusted direct client cannot alter the resolved IP.
- Two distinct clients receive distinct IP buckets.
- Requests from one client share a bucket across API instances as intended.

---

## AUTH-03 — Password-reset response timing may reveal account existence

**Severity:** Medium (P2)  
**Confidence:** Medium; requires timing measurement  
**Area:** Account recovery  
**File:** `apps/api/src/auth/auth.service.ts`

### Evidence

The reviewed password-reset flow performs email delivery for an eligible existing account while the unknown-account path can return without equivalent work. Although the external response is intentionally generic, differing synchronous work may create a measurable timing signal.

### Impact

An attacker may be able to infer whether an email address corresponds to an account, particularly with repeated measurements and low network variance.

### Recommendation

- Queue email delivery asynchronously and return the same generic response without waiting for the mail provider.
- Apply account-keyed and network-keyed request limits.
- Avoid making response timing depend on whether an account exists.
- Do not introduce artificial fixed sleeps as the sole mitigation.

### Regression tests

- Compare response-time distributions for existing, unknown, disabled, and unverified accounts under controlled conditions.
- Assert the endpoint returns the same status and response shape for all cases.
- Verify queue failures do not change the public response.

---

## AUTH-04 — Content Security Policy is disabled without a visible replacement

**Severity:** Medium (P2)  
**Confidence:** High for reviewed configuration  
**Area:** Browser security headers  
**Files:** `apps/api/src/main.ts`, `deploy/nginx/auth.momken.com.conf`

### Evidence

Helmet's Content Security Policy is explicitly disabled in the reviewed API bootstrap. The reviewed Nginx configuration adds HSTS, `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`, but no CSP header was found in the reviewed deployment configuration.

### Impact

If the admin UI/API deployment serves browser content without a CSP elsewhere in the hosting layer, the application loses a defense-in-depth control against script injection and framing-related abuse. This is not evidence of an XSS vulnerability by itself.

### Recommendation

- Define a CSP compatible with the actual admin UI, QR/OIDC flows, and required assets.
- Start with report-only mode, collect violations, then enforce a restrictive policy.
- Prefer nonces or hashes over broad `unsafe-inline` allowances.
- Set `frame-ancestors` explicitly to the required embedding policy.
- Verify whether the hosting platform adds headers outside the repository before concluding that production lacks CSP.

### Regression tests

- Assert expected security headers on HTML and API responses.
- Exercise login, passkey, QR approval, and OIDC callback flows under the enforced policy.
- Verify untrusted scripts and unauthorized framing are blocked.

---

## AUTH-05 — Repeated reset requests can invalidate earlier recovery links

**Severity:** Low–Medium (P3)  
**Confidence:** Medium; verify endpoint throttling and user experience  
**Area:** Account recovery  
**File:** `apps/api/src/auth/auth.service.ts`

### Evidence

The reviewed reset-request behavior consumes/replaces prior reset tokens when a new request is issued for the same account.

### Impact

A party who knows a user's email address may repeatedly request resets, invalidating a link the user is trying to use and generating repeated email notifications. The impact is primarily account-recovery disruption and email nuisance, not direct account takeover.

### Recommendation

- Enforce a cooldown and account-keyed request budget.
- Avoid invalidating a still-valid token on every duplicate request; consider reusing the active token or coalescing requests.
- Keep responses generic and log abuse signals without recording raw tokens or sensitive email content.

### Regression tests

- Repeated requests inside the cooldown do not continuously invalidate the user's usable recovery path.
- Limits apply across API instances.
- A valid reset token remains single-use and expires as expected.

---

## Positive controls observed

The reviewed source includes several sound controls:

- Password hashing with Argon2.
- Hashed opaque session and OAuth token storage.
- OAuth authorization-code flow with PKCE S256 and exact redirect URI validation.
- Refresh-token rotation with reuse detection and token-family revocation.
- TOTP/recovery-code and WebAuthn/passkey flows with challenge and relying-party/origin validation.
- Database-backed throttling with atomic increment behavior and tests for concurrent increments.
- Session revocation on password change.

These observations do not replace protocol conformance testing or an independent penetration test.

## Items not established by this review

- No tests, builds, migrations, or application processes were executed as part of this static review.
- No production Coolify deployment, runtime environment variables, proxy chain, database, or backup/restore process was inspected.
- No browser-driven CSRF, timing, CSP, OAuth, or WebAuthn attack simulation was performed.
- The reviewed snapshot is the base commit listed above; findings should be rechecked against the current branch head before remediation.

## Recommended remediation order

1. AUTH-01 — close the missing-Origin gap.
2. AUTH-02 — verify and explicitly configure trusted proxy behavior.
3. AUTH-03 — remove account-dependent synchronous work from reset responses.
4. AUTH-04 — establish and test an enforced CSP.
5. AUTH-05 — harden reset-request cooldown and token lifecycle.

**Release recommendation:** Do not treat this review as production security sign-off. Resolve or formally accept the findings, run the regression tests above, validate the actual deployment configuration, and obtain independent security review for a production identity service.
