import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const principals = sqliteTable('principals', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull().unique(),
  displayName: text('display_name'),
  role: text('role').notNull().default('member'),
  status: text('status').notNull().default('active'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const emailAddresses = sqliteTable('email_addresses', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  normalizedEmail: text('normalized_email').notNull().unique(),
  verifiedAt: integer('verified_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const qrLoginSessions = sqliteTable('qr_login_sessions', {
  id: text('id').primaryKey(),
  pollTokenHash: text('poll_token_hash').notNull().unique(),
  codeHash: text('code_hash').notNull().unique(),
  status: text('status').notNull().default('pending'),
  approvedByPrincipalId: text('approved_by_principal_id').references(
    () => principals.id,
    { onDelete: 'cascade' },
  ),
  userAgent: text('user_agent'),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const credentials = sqliteTable('credentials', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  secretHash: text('secret_hash').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const applicationClients = sqliteTable('application_clients', {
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
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const auditEvents = sqliteTable('audit_events', {
  id: text('id').primaryKey(),
  actorPrincipalId: text('actor_principal_id').references(() => principals.id, {
    onDelete: 'set null',
  }),
  eventType: text('event_type').notNull(),
  outcome: text('outcome').notNull(),
  correlationId: text('correlation_id'),
  metadataJson: text('metadata_json'),
  occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull(),
});

export const emailVerificationTokens = sqliteTable(
  'email_verification_tokens',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
);

export const passwordResetTokens = sqliteTable('password_reset_tokens', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const authSessions = sqliteTable('auth_sessions', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  lastActivityAt: integer('last_activity_at', {
    mode: 'timestamp_ms',
  }).notNull(),
  stepUpVerifiedAt: integer('step_up_verified_at', {
    mode: 'timestamp_ms',
  }),
  revokedAt: integer('revoked_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const mfaTotpFactors = sqliteTable('mfa_totp_factors', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .unique()
    .references(() => principals.id, { onDelete: 'cascade' }),
  encryptedSecret: text('encrypted_secret').notNull(),
  verifiedAt: integer('verified_at', { mode: 'timestamp_ms' }),
  lastUsedStep: integer('last_used_step'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const mfaRecoveryCodes = sqliteTable('mfa_recovery_codes', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull().unique(),
  consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const mfaLoginChallenges = sqliteTable('mfa_login_challenges', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const signingKeys = sqliteTable(
  'signing_keys',
  {
    id: text('id').primaryKey(),
    kid: text('kid').notNull().unique(),
    encryptedPrivateKey: text('encrypted_private_key').notNull(),
    publicJwkJson: text('public_jwk_json').notNull(),
    status: text('status').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    activatedAt: integer('activated_at', { mode: 'timestamp_ms' }).notNull(),
    retiredAt: integer('retired_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    uniqueIndex('signing_keys_single_active')
      .on(table.status)
      .where(sql`${table.status} = 'active'`),
  ],
);

export const oauthAuthorizationCodes = sqliteTable(
  'oauth_authorization_codes',
  {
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
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
);

export const oauthTokenFamilies = sqliteTable('oauth_token_families', {
  id: text('id').primaryKey(),
  clientId: text('client_id')
    .notNull()
    .references(() => applicationClients.clientId, { onDelete: 'cascade' }),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  scope: text('scope').notNull(),
  revokedAt: integer('revoked_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const oauthTokens = sqliteTable('oauth_tokens', {
  id: text('id').primaryKey(),
  familyId: text('family_id')
    .notNull()
    .references(() => oauthTokenFamilies.id, { onDelete: 'cascade' }),
  tokenType: text('token_type').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
  revokedAt: integer('revoked_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const rateLimitBuckets = sqliteTable('rate_limit_buckets', {
  bucketKey: text('bucket_key').primaryKey(),
  totalHits: integer('total_hits').notNull(),
  expiresAt: integer('expires_at').notNull(),
  blockedUntil: integer('blocked_until').notNull().default(0),
});

export const passkeyCredentials = sqliteTable(
  'passkey_credentials',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    credentialId: text('credential_id').notNull().unique(),
    publicKey: text('public_key').notNull(),
    counter: integer('counter').notNull().default(0),
    transportsJson: text('transports_json').notNull().default('[]'),
    deviceType: text('device_type').notNull(),
    backedUp: integer('backed_up', { mode: 'boolean' })
      .notNull()
      .default(false),
    name: text('name').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    lastUsedAt: integer('last_used_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    index('passkey_credentials_principal_id_idx').on(table.principalId),
  ],
);

export const passkeyChallenges = sqliteTable('passkey_challenges', {
  id: text('id').primaryKey(),
  principalId: text('principal_id').references(() => principals.id, {
    onDelete: 'cascade',
  }),
  challengeHash: text('challenge_hash').notNull(),
  challengeType: text('challenge_type').notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const securityPolicies = sqliteTable('security_policies', {
  id: text('id').primaryKey(),
  requireAdminStrongAuth: integer('require_admin_strong_auth', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  sessionAbsoluteTtlMs: integer('session_absolute_ttl_ms')
    .notNull()
    .default(43_200_000),
  sessionIdleTimeoutMs: integer('session_idle_timeout_ms')
    .notNull()
    .default(1_800_000),
  maxConcurrentSessions: integer('max_concurrent_sessions')
    .notNull()
    .default(10),
  stepUpTtlMs: integer('step_up_ttl_ms').notNull().default(300_000),
  passwordMinLength: integer('password_min_length').notNull().default(12),
  passwordRequireUppercase: integer('password_require_uppercase', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  passwordRequireLowercase: integer('password_require_lowercase', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  passwordRequireNumber: integer('password_require_number', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  passwordRequireSymbol: integer('password_require_symbol', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  passwordMinUniqueChars: integer('password_min_unique_chars')
    .notNull()
    .default(0),
  passwordMaxConsecutiveChars: integer('password_max_consecutive_chars')
    .notNull()
    .default(0),
  passwordDisallowUserInfo: integer('password_disallow_user_info', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  passwordDisallowCommon: integer('password_disallow_common', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  passwordMaxAgeDays: integer('password_max_age_days').notNull().default(0),
  passwordMinAgeHours: integer('password_min_age_hours').notNull().default(0),
  passwordHistoryCount: integer('password_history_count').notNull().default(0),
  passwordResetTtlMs: integer('password_reset_ttl_ms')
    .notNull()
    .default(3_600_000),
  emailVerificationTtlMs: integer('email_verification_ttl_ms')
    .notNull()
    .default(86_400_000),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const passwordHistory = sqliteTable(
  'password_history',
  {
    id: text('id').primaryKey(),
    principalId: text('principal_id')
      .notNull()
      .references(() => principals.id, { onDelete: 'cascade' }),
    secretHash: text('secret_hash').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('password_history_principal_created_idx').on(
      table.principalId,
      table.createdAt,
    ),
  ],
);

export const federationProviders = sqliteTable('federation_providers', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull().unique(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
  clientId: text('client_id'),
  encryptedClientSecret: text('encrypted_client_secret'),
  allowedDomainsJson: text('allowed_domains_json').notNull().default('[]'),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const externalIdentities = sqliteTable(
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
    linkedAt: integer('linked_at', { mode: 'timestamp_ms' }).notNull(),
    lastUsedAt: integer('last_used_at', { mode: 'timestamp_ms' }),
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

export const federationOAuthStates = sqliteTable('federation_oauth_states', {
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
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const oauthConsents = sqliteTable(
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
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
    revokedAt: integer('revoked_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    uniqueIndex('oauth_consents_principal_client_idx').on(
      table.principalId,
      table.clientId,
    ),
    index('oauth_consents_client_id_idx').on(table.clientId),
  ],
);

export const mcpServerSettings = sqliteTable('mcp_server_settings', {
  id: text('id').primaryKey(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  allowAnonymousDiscovery: integer('allow_anonymous_discovery', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  allowedOriginsJson: text('allowed_origins_json').notNull().default('[]'),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const mcpTools = sqliteTable('mcp_tools', {
  name: text('name').primaryKey(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  requiredScope: text('required_scope').notNull(),
  updatedByPrincipalId: text('updated_by_principal_id').references(
    () => principals.id,
    { onDelete: 'set null' },
  ),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const mcpAccessTokens = sqliteTable(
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
    lastUsedAt: integer('last_used_at', { mode: 'timestamp_ms' }),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
    revokedAt: integer('revoked_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('mcp_access_tokens_principal_id_idx').on(table.principalId),
  ],
);

export const mcpInvocations = sqliteTable(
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
    occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('mcp_invocations_occurred_at_idx').on(table.occurredAt),
    index('mcp_invocations_tool_name_idx').on(table.toolName),
  ],
);

export const oauthM2mTokens = sqliteTable(
  'oauth_m2m_tokens',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => applicationClients.clientId, { onDelete: 'cascade' }),
    jti: text('jti').notNull().unique(),
    tokenHash: text('token_hash').notNull().unique(),
    scope: text('scope').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    revokedAt: integer('revoked_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('oauth_m2m_tokens_client_id_idx').on(table.clientId),
    index('oauth_m2m_tokens_expires_at_idx').on(table.expiresAt),
  ],
);
