export const POSTGRES_REQUIRED_TABLES = [
  'application_clients',
  'audit_events',
  'auth_sessions',
  'credentials',
  'email_addresses',
  'email_verification_tokens',
  'mfa_login_challenges',
  'mfa_recovery_codes',
  'mfa_totp_factors',
  'oauth_authorization_codes',
  'oauth_token_families',
  'oauth_tokens',
  'passkey_challenges',
  'passkey_credentials',
  'password_reset_tokens',
  'principals',
  'rate_limit_buckets',
  'qr_login_sessions',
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
  const required = ['auth_sessions.last_activity_at'];
  const missing = required.filter((column) => !available.has(column));
  if (missing.length > 0) {
    throw new Error(
      `Production PostgreSQL schema is incomplete; run the database migrations before starting Momken Auth. Missing columns: ${missing.join(', ')}`,
    );
  }
}
