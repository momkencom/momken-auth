# Engineering Rules

- Follow Matt Pocock-style engineering: align on domain language, keep modules deep with small public APIs, prefer simple explicit types, and make deliberate incremental changes.
- Use test-driven development for every behavior change: write a failing test, implement the smallest passing change, refactor, then run focused and full suites.
- TypeScript strict mode; avoid `any`, unsafe casts, hidden global state, and broad catch-and-ignore handlers.
- Validate all external input at the boundary. Never trust claims from an unverified token or SAML response.
- Keep authentication separate from application authorization.
- Use standards-compliant protocol libraries where possible; do not hand-roll cryptographic primitives or protocol parsing.
- Use parameterized database operations and migrations. Never generate production schema changes without a migration and rollback plan.
- Secrets must come from environment/secret storage, never source control. Never log passwords, OTPs, bearer tokens, authorization codes, cookies, or private keys.
- Every auth flow must have abuse controls, expiry, replay protection where applicable, and audit coverage.
- No Docker in development. SQLite in development; PostgreSQL in production.
- Keep commits small and descriptive. Verify typecheck, tests, and build before marking a phase complete.
