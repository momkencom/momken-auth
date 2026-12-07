import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { Pool } from 'pg';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import type { QueryResult as PgQueryResult } from 'pg';
import { resolveDatabaseConfig } from './database.config.js';
import {
  assertPostgresSchema,
  assertPostgresSchemaColumns,
} from './database.schema.js';

export type DatabaseQueryResult<T> = { rows: T[]; rowCount: number };
export type DatabaseQuery = <T = Record<string, unknown>>(
  sql: string,
  params?: unknown[],
) => Promise<DatabaseQueryResult<T>>;

function toSqliteParams(params: unknown[]): SQLInputValue[] {
  return params.map((value): SQLInputValue => {
    if (value === undefined || value === null) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'bigint' ||
      value instanceof Uint8Array
    ) {
      return value;
    }
    throw new TypeError(`Unsupported SQLite parameter type: ${typeof value}`);
  });
}

function createPlaceholderDrizzleDb(): ReturnType<typeof drizzlePostgres> {
  const noOp = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (d?: { data?: Record<string, unknown> }) => d?.data ?? {},
    update: async (d?: { data?: Record<string, unknown> }) => d?.data ?? {},
    delete: async () => ({}),
  };
  return new Proxy({} as ReturnType<typeof drizzlePostgres>, {
    get: (_target, prop) =>
      prop === 'query' ? new Proxy({}, { get: () => noOp }) : async () => [],
  });
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly sqlite: DatabaseSync | undefined;
  private readonly postgres: Pool | undefined;
  private sqliteQueue: Promise<void> = Promise.resolve();
  readonly db: ReturnType<typeof drizzlePostgres>;

  constructor() {
    const config = resolveDatabaseConfig(process.env);

    if (config.dialect === 'sqlite') {
      const filePath = resolve(config.url);
      mkdirSync(dirname(filePath), { recursive: true });
      this.sqlite = new DatabaseSync(filePath);
      this.sqlite.exec('PRAGMA foreign_keys = ON');
      this.db = createPlaceholderDrizzleDb();
      return;
    }

    this.postgres = new Pool({
      connectionString: config.url,
      max: 10,
      connectionTimeoutMillis: 5_000,
    });
    this.db = drizzlePostgres(this.postgres);
  }

  private toPostgresSql(sql: string): string {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
  }

  private async withSqliteLock<T>(work: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const previous = this.sqliteQueue;
    this.sqliteQueue = new Promise<void>((resolveLock) => {
      release = resolveLock;
    });
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }

  private async querySqlite<T>(
    sql: string,
    params: unknown[] = [],
  ): Promise<DatabaseQueryResult<T>> {
    const statement = this.sqlite!.prepare(sql);
    const boundParams = toSqliteParams(params);
    if (statement.columns().length > 0) {
      const rows = statement
        .all(...boundParams)
        .map((row) => ({ ...(row as Record<string, unknown>) })) as T[];
      return { rows, rowCount: rows.length };
    }
    const result = statement.run(...boundParams);
    return { rows: [], rowCount: Number(result.changes) };
  }

  async applySqliteMigrations(): Promise<void> {
    if (!this.sqlite) return;
    const migrationsDir = resolve(import.meta.dirname, '../../drizzle/sqlite');
    if (!existsSync(migrationsDir)) return;

    const files = readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    await this.withSqliteLock(async () => {
      this.sqlite!.exec(
        'CREATE TABLE IF NOT EXISTS __drizzle_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)',
      );
      const appliedRows = this.sqlite!.prepare(
        'SELECT hash FROM __drizzle_migrations',
      ).all() as Array<{ hash: string }>;
      const applied = new Set(appliedRows.map((row) => row.hash));

      for (const file of files) {
        const sqlContent = readFileSync(join(migrationsDir, file), 'utf8');
        const migrationHash = createHash('sha256')
          .update(`${file}:${sqlContent}`)
          .digest('hex');
        if (applied.has(migrationHash)) continue;

        const statements = sqlContent
          .split('--> statement-breakpoint')
          .map((part) => part.trim())
          .filter((part) => part.length > 0);

        this.sqlite!.exec('BEGIN IMMEDIATE');
        try {
          for (const statement of statements) {
            this.sqlite!.exec(statement);
          }
          this.sqlite!.prepare(
            'INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)',
          ).run(migrationHash, Date.now());
          this.sqlite!.exec('COMMIT');
        } catch (error) {
          this.sqlite!.exec('ROLLBACK');
          throw error;
        }
      }
    });
  }

  async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<DatabaseQueryResult<T>> {
    if (this.postgres) {
      const result: PgQueryResult = await this.postgres.query(
        this.toPostgresSql(sql),
        params,
      );
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
    }
    if (this.sqlite) {
      return this.withSqliteLock(() => this.querySqlite<T>(sql, params));
    }
    return { rows: [], rowCount: 0 };
  }

  async transaction<T>(work: (query: DatabaseQuery) => Promise<T>): Promise<T> {
    if (this.postgres) {
      const client = await this.postgres.connect();
      const query: DatabaseQuery = async <Row>(
        sql: string,
        params: unknown[] = [],
      ) => {
        const result = await client.query(this.toPostgresSql(sql), params);
        return { rows: result.rows as Row[], rowCount: result.rowCount ?? 0 };
      };
      try {
        await client.query('BEGIN');
        const result = await work(query);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }

    if (this.sqlite) {
      return this.withSqliteLock(async () => {
        const query: DatabaseQuery = <Row>(
          sql: string,
          params: unknown[] = [],
        ) => this.querySqlite<Row>(sql, params);
        try {
          this.sqlite!.exec('BEGIN IMMEDIATE');
          const result = await work(query);
          this.sqlite!.exec('COMMIT');
          return result;
        } catch (error) {
          this.sqlite!.exec('ROLLBACK');
          throw error;
        }
      });
    }

    const mockQuery: DatabaseQuery = async <Row>() => ({
      rows: [] as Row[],
      rowCount: 0,
    });
    return work(mockQuery);
  }

  async onModuleInit(): Promise<void> {
    if (this.postgres) {
      try {
        await this.postgres.query('SELECT 1');
        const schema = await this.postgres.query<{ table_name: string }>(
          `SELECT table_name
           FROM information_schema.tables
           WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
        );
        assertPostgresSchema(schema.rows.map((row) => row.table_name));
        const columns = await this.postgres.query<{
          table_name: string;
          column_name: string;
        }>(
          `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'`,
        );
        assertPostgresSchemaColumns(columns.rows);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.startsWith('Production PostgreSQL schema is incomplete')
        ) {
          throw error;
        }
        throw new Error('Production PostgreSQL connection failed', {
          cause: error,
        });
      }
      return;
    }

    if (this.sqlite) {
      this.sqlite.prepare('SELECT 1').get();
      if (process.env.NODE_ENV !== 'test') {
        await this.applySqliteMigrations();
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.sqlite?.close();
    await this.postgres?.end();
  }
}
