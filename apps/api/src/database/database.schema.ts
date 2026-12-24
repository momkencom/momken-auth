export const POSTGRES_REQUIRED_TABLES = [
  'application_clients',
  'audit_events',
  'auth_sessions',
  'credentials',
  'email_addresses',
  'email_verification_tokens',
  'external_identities',
  'federation_oauth_states',
  'federation_providers',
  'mcp_access_tokens',
  'mcp_invocations',
  'mcp_server_settings',
  'mcp_tools',
  'mfa_login_challenges',
  'mfa_recovery_codes',
  'mfa_totp_factors',
  'oauth_authorization_codes',
  'oauth_consents',
  'oauth_m2m_tokens',
  'oauth_token_families',
  'oauth_tokens',
  'passkey_challenges',
  'passkey_credentials',
  'password_history',
  'password_reset_tokens',
  'principals',
  'rate_limit_buckets',
  'qr_login_sessions',
  'security_policies',
  'signing_keys',
] as const;

export function assertPostgresSchema(tableNames: readonly string[]): void {
  const available = new Set(tableNames);
  const missing = POSTGRES_REQUIRED_TABLES.filter(
    (tableName) => !available.has(tableName),
  );

  if (missing.length > 0) {
    throw new Error(
      `Production PostgreSQL schema is incomplete; run the database migrations before starting Momken Auth. Missing tables: ${missing.join(', ')}`,
    );
  }
}

export function assertPostgresSchemaColumns(
  columns: readonly { table_name: string; column_name: string }[],
): void {
  const available = new Set(
    columns.map(
      ({ table_name, column_name }) => `${table_name}.${column_name}`,
    ),
  );
  const required = [
    'auth_sessions.last_activity_at',
    'auth_sessions.step_up_verified_at',
    'application_clients.consent_policy',
    'application_clients.grant_types_json',
    'application_clients.post_logout_redirect_uris_json',
    'federation_oauth_states.session_id',
    'security_policies.session_absolute_ttl_ms',
    'security_policies.session_idle_timeout_ms',
    'security_policies.max_concurrent_sessions',
    'security_policies.step_up_ttl_ms',
    'security_policies.password_min_length',
    'security_policies.password_require_uppercase',
    'security_policies.password_require_lowercase',
    'security_policies.password_require_number',
    'security_policies.password_require_symbol',
    'security_policies.password_min_unique_chars',
    'security_policies.password_max_consecutive_chars',
    'security_policies.password_disallow_user_info',
    'security_policies.password_disallow_common',
    'security_policies.password_max_age_days',
    'security_policies.password_min_age_hours',
    'security_policies.password_history_count',
    'security_policies.password_reset_ttl_ms',
    'security_policies.email_verification_ttl_ms',
  ];
  const missing = required.filter((column) => !available.has(column));
  if (missing.length > 0) {
    throw new Error(
      `Production PostgreSQL schema is incomplete; run the database migrations before starting Momken Auth. Missing columns: ${missing.join(', ')}`,
    );
  }
}
