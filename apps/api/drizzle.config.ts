import { defineConfig } from 'drizzle-kit';

const isProduction = process.env.NODE_ENV === 'production';

export default defineConfig({
  dialect: isProduction ? 'postgresql' : 'sqlite',
  schema: isProduction
    ? './src/database/schema.pg.ts'
    : './src/database/schema.sqlite.ts',
  out: isProduction ? './drizzle/postgres' : './drizzle/sqlite',
  dbCredentials: isProduction
    ? { url: process.env.DATABASE_URL ?? '' }
    : {
        url:
          process.env.DATABASE_URL?.replace(/^file:/, '') ??
          './.data/momken-auth.sqlite',
      },
  strict: true,
  verbose: true,
});
