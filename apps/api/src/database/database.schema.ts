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
    'application_clients.consent_policy',
    'application_clients.grant_types_json',
    'application_clients.post_logout_redirect_uris_json',
  ];
  const missing = required.filter((column) => !available.has(column));
  if (missing.length > 0) {
    throw new Error(
      `Production PostgreSQL schema is incomplete; run the database migrations before starting Momken Auth. Missing columns: ${missing.join(', ')}`,
    );
  }
}
