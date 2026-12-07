export type DatabaseConfig =
  { dialect: 'sqlite'; url: string } | { dialect: 'postgres'; url: string };

export type Environment = Readonly<Record<string, string | undefined>>;

export function resolveDatabaseConfig(env: Environment): DatabaseConfig {
  const nodeEnvironment = env.NODE_ENV ?? 'development';
  const databaseUrl = env.DATABASE_URL?.trim();

  if (nodeEnvironment === 'production') {
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required in production');
    }

    if (
      !databaseUrl.startsWith('postgres://') &&
      !databaseUrl.startsWith('postgresql://')
    ) {
      throw new Error('Production database must use PostgreSQL');
    }

    return { dialect: 'postgres', url: databaseUrl };
  }

  if (
    databaseUrl &&
    !databaseUrl.startsWith('file:') &&
    !databaseUrl.endsWith('.sqlite')
  ) {
    throw new Error('Development database must use SQLite');
  }

  return {
    dialect: 'sqlite',
    url: databaseUrl?.replace(/^file:/, '') || './.data/momken-auth.sqlite',
  };
}
