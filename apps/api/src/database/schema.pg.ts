import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const principals = pgTable('principals', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull().unique(),
  displayName: text('display_name'),
  role: text('role').notNull().default('member'),
  status: text('status').notNull().default('active'),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const emailAddresses = pgTable('email_addresses', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  normalizedEmail: text('normalized_email').notNull().unique(),
  verifiedAt: bigint('verified_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const qrLoginSessions = pgTable('qr_login_sessions', {
  id: text('id').primaryKey(),
  pollTokenHash: text('poll_token_hash').notNull().unique(),
  codeHash: text('code_hash').notNull().unique(),
  status: text('status').notNull().default('pending'),
  approvedByPrincipalId: text('approved_by_principal_id').references(
    () => principals.id,
    { onDelete: 'cascade' },
  ),
  userAgent: text('user_agent'),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const credentials = pgTable('credentials', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  secretHash: text('secret_hash').notNull(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const applicationClients = pgTable('application_clients', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  name: text('name').notNull(),
  clientType: text('client_type').notNull(),
  clientSecretHash: text('client_secret_hash'),
  redirectUrisJson: text('redirect_uris_json').notNull().default('[]'),
  postLogoutRedirectUrisJson: text('post_logout_redirect_uris_json')
    .notNull()
    .default('[]'),
  allowedScopesJson: text('allowed_scopes_json')
    .notNull()
    .default('["openid","profile","email"]'),
  grantTypesJson: text('grant_types_json')
    .notNull()
    .default('["authorization_code","refresh_token"]'),
  consentPolicy: text('consent_policy').notNull().default('always'),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const auditEvents = pgTable('audit_events', {
  id: text('id').primaryKey(),
  actorPrincipalId: text('actor_principal_id').references(() => principals.id, {
    onDelete: 'set null',
  }),
  eventType: text('event_type').notNull(),
  outcome: text('outcome').notNull(),
  correlationId: text('correlation_id'),
  metadataJson: text('metadata_json'),
  occurredAt: bigint('occurred_at', { mode: 'number' }).notNull(),
});

export const emailVerificationTokens = pgTable('email_verification_tokens', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const authSessions = pgTable('auth_sessions', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  lastActivityAt: bigint('last_activity_at', { mode: 'number' }).notNull(),
  stepUpVerifiedAt: bigint('step_up_verified_at', { mode: 'number' }),
  revokedAt: bigint('revoked_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const mfaTotpFactors = pgTable('mfa_totp_factors', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .unique()
    .references(() => principals.id, { onDelete: 'cascade' }),
  encryptedSecret: text('encrypted_secret').notNull(),
  verifiedAt: bigint('verified_at', { mode: 'number' }),
  lastUsedStep: bigint('last_used_step', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const mfaRecoveryCodes = pgTable('mfa_recovery_codes', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull().unique(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const mfaLoginChallenges = pgTable('mfa_login_challenges', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const signingKeys = pgTable(
  'signing_keys',
  {
    id: text('id').primaryKey(),
    kid: text('kid').notNull().unique(),
    encryptedPrivateKey: text('encrypted_private_key').notNull(),
    publicJwkJson: text('public_jwk_json').notNull(),
    status: text('status').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    activatedAt: bigint('activated_at', { mode: 'number' }).notNull(),
    retiredAt: bigint('retired_at', { mode: 'number' }),
  },
  (table) => [
    uniqueIndex('signing_keys_single_active')
      .on(table.status)
      .where(sql`${table.status} = 'active'`),
  ],
);

export const oauthAuthorizationCodes = pgTable('oauth_authorization_codes', {
  id: text('id').primaryKey(),
  clientId: text('client_id')
    .notNull()
    .references(() => applicationClients.clientId, { onDelete: 'cascade' }),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull().unique(),
  redirectUri: text('redirect_uri').notNull(),
  scope: text('scope').notNull(),
  nonce: text('nonce'),
  codeChallenge: text('code_challenge').notNull(),
  codeChallengeMethod: text('code_challenge_method').notNull(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const oauthTokenFamilies = pgTable('oauth_token_families', {
  id: text('id').primaryKey(),
  clientId: text('client_id')
    .notNull()
    .references(() => applicationClients.clientId, { onDelete: 'cascade' }),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  scope: text('scope').notNull(),
  revokedAt: bigint('revoked_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const oauthTokens = pgTable('oauth_tokens', {
  id: text('id').primaryKey(),
  familyId: text('family_id')
    .notNull()
    .references(() => oauthTokenFamilies.id, { onDelete: 'cascade' }),
  tokenType: text('token_type').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  revokedAt: bigint('revoked_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const rateLimitBuckets = pgTable('rate_limit_buckets', {
  bucketKey: text('bucket_key').primaryKey(),
  totalHits: bigint('total_hits', { mode: 'number' }).notNull(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  blockedUntil: bigint('blocked_until', { mode: 'number' })
    .notNull()
    .default(0),
});

export const passkeyCredentials = pgTable(
  'passkey_credentials',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    credentialId: text('credential_id').notNull().unique(),
    publicKey: text('public_key').notNull(),
    counter: bigint('counter', { mode: 'number' }).notNull().default(0),
    transportsJson: text('transports_json').notNull().default('[]'),
    deviceType: text('device_type').notNull(),
    backedUp: boolean('backed_up').notNull().default(false),
    name: text('name').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    lastUsedAt: bigint('last_used_at', { mode: 'number' }),
  },
  (table) => [
    index('passkey_credentials_principal_id_idx').on(table.principalId),
  ],
);

export const passkeyChallenges = pgTable('passkey_challenges', {
  id: text('id').primaryKey(),
  principalId: text('principal_id').references(() => principals.id, {
    onDelete: 'cascade',
  }),
  challengeHash: text('challenge_hash').notNull(),
  challengeType: text('challenge_type').notNull(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const securityPolicies = pgTable('security_policies', {
  id: text('id').primaryKey(),
  requireAdminStrongAuth: boolean('require_admin_strong_auth')
    .notNull()
    .default(false),
  sessionAbsoluteTtlMs: bigint('session_absolute_ttl_ms', { mode: 'number' })
    .notNull()
    .default(43_200_000),
  sessionIdleTimeoutMs: bigint('session_idle_timeout_ms', { mode: 'number' })
    .notNull()
    .default(1_800_000),
  maxConcurrentSessions: integer('max_concurrent_sessions')
    .notNull()
    .default(10),
  stepUpTtlMs: bigint('step_up_ttl_ms', { mode: 'number' })
    .notNull()
    .default(300_000),
  passwordMinLength: integer('password_min_length').notNull().default(12),
  passwordRequireUppercase: boolean('password_require_uppercase')
    .notNull()
    .default(false),
  passwordRequireLowercase: boolean('password_require_lowercase')
    .notNull()
    .default(false),
  passwordRequireNumber: boolean('password_require_number')
    .notNull()
    .default(false),
  passwordRequireSymbol: boolean('password_require_symbol')
    .notNull()
    .default(false),
  passwordMinUniqueChars: integer('password_min_unique_chars')
    .notNull()
    .default(0),
  passwordMaxConsecutiveChars: integer('password_max_consecutive_chars')
    .notNull()
    .default(0),
  passwordDisallowUserInfo: boolean('password_disallow_user_info')
    .notNull()
    .default(false),
  passwordDisallowCommon: boolean('password_disallow_common')
    .notNull()
    .default(false),
  passwordMaxAgeDays: integer('password_max_age_days').notNull().default(0),
  passwordMinAgeHours: integer('password_min_age_hours').notNull().default(0),
  passwordHistoryCount: integer('password_history_count').notNull().default(0),
  passwordResetTtlMs: bigint('password_reset_ttl_ms', { mode: 'number' })
    .notNull()
    .default(3_600_000),
  emailVerificationTtlMs: bigint('email_verification_ttl_ms', {
    mode: 'number',
  })
    .notNull()
    .default(86_400_000),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const passwordHistory = pgTable(
  'password_history',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    secretHash: text('secret_hash').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('password_history_principal_created_idx').on(
      table.principalId,
      table.createdAt,
    ),
  ],
);

export const federationProviders = pgTable('federation_providers', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull().unique(),
  enabled: boolean('enabled').notNull().default(false),
  clientId: text('client_id'),
  encryptedClientSecret: text('encrypted_client_secret'),
  allowedDomainsJson: text('allowed_domains_json').notNull().default('[]'),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const externalIdentities = pgTable(
  'external_identities',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    providerUserId: text('provider_user_id').notNull(),
    email: text('email'),
    displayName: text('display_name'),
    linkedAt: bigint('linked_at', { mode: 'number' }).notNull(),
    lastUsedAt: bigint('last_used_at', { mode: 'number' }),
  },
  (table) => [
    uniqueIndex('external_identities_provider_subject_idx').on(
      table.provider,
      table.providerUserId,
    ),
    uniqueIndex('external_identities_principal_provider_idx').on(
      table.principalId,
      table.provider,
    ),
    index('external_identities_principal_id_idx').on(table.principalId),
  ],
);

export const federationOAuthStates = pgTable('federation_oauth_states', {
  id: text('id').primaryKey(),
  stateHash: text('state_hash').notNull().unique(),
  nonceHash: text('nonce_hash').notNull(),
  provider: text('provider').notNull(),
  codeVerifier: text('code_verifier').notNull(),
  intent: text('intent').notNull(),
  principalId: text('principal_id').references(() => principals.id, {
    onDelete: 'cascade',
  }),
  sessionId: text('session_id').references(() => authSessions.id, {
    onDelete: 'cascade',
  }),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const oauthConsents = pgTable(
  'oauth_consents',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    clientId: text('client_id')
      .notNull()
      .references(() => applicationClients.clientId, { onDelete: 'cascade' }),
    grantedScopesJson: text('granted_scopes_json').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
    revokedAt: bigint('revoked_at', { mode: 'number' }),
  },
  (table) => [
    uniqueIndex('oauth_consents_principal_client_idx').on(
      table.principalId,
      table.clientId,
    ),
    index('oauth_consents_client_id_idx').on(table.clientId),
  ],
);

export const mcpServerSettings = pgTable('mcp_server_settings', {
  id: text('id').primaryKey(),
  enabled: boolean('enabled').notNull().default(true),
  allowAnonymousDiscovery: boolean('allow_anonymous_discovery')
    .notNull()
    .default(false),
  allowedOriginsJson: text('allowed_origins_json').notNull().default('[]'),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const mcpTools = pgTable('mcp_tools', {
  name: text('name').primaryKey(),
  enabled: boolean('enabled').notNull().default(true),
  requiredScope: text('required_scope').notNull(),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const mcpAccessTokens = pgTable(
  'mcp_access_tokens',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    tokenPrefix: text('token_prefix').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    scopesJson: text('scopes_json').notNull(),
    lastUsedAt: bigint('last_used_at', { mode: 'number' }),
    expiresAt: bigint('expires_at', { mode: 'number' }),
    revokedAt: bigint('revoked_at', { mode: 'number' }),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('mcp_access_tokens_principal_id_idx').on(table.principalId),
  ],
);

export const mcpInvocations = pgTable(
  'mcp_invocations',
  {
    id: text('id').primaryKey(),
    tokenId: text('token_id').references(() => mcpAccessTokens.id, {
      onDelete: 'set null',
    }),
    principalId: text('principal_id').references(() => principals.id, {
      onDelete: 'set null',
    }),
    toolName: text('tool_name').notNull(),
    outcome: text('outcome').notNull(),
    durationMs: integer('duration_ms').notNull(),
    errorMessage: text('error_message'),
    metadataJson: text('metadata_json'),
    occurredAt: bigint('occurred_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('mcp_invocations_occurred_at_idx').on(table.occurredAt),
    index('mcp_invocations_tool_name_idx').on(table.toolName),
  ],
);

export const oauthM2mTokens = pgTable(
  'oauth_m2m_tokens',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => applicationClients.clientId, { onDelete: 'cascade' }),
    jti: text('jti').notNull().unique(),
    tokenHash: text('token_hash').notNull().unique(),
    scope: text('scope').notNull(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
    revokedAt: bigint('revoked_at', { mode: 'number' }),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('oauth_m2m_tokens_client_id_idx').on(table.clientId),
    index('oauth_m2m_tokens_expires_at_idx').on(table.expiresAt),
  ],
);
