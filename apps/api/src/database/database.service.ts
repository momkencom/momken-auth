import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import BetterSqlite3 from 'better-sqlite3';
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3';
import { Pool } from 'pg';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import type { QueryResult as PgQueryResult } from 'pg';
import { resolveDatabaseConfig } from './database.config.js';

export type DatabaseQueryResult<T> = { rows: T[]; rowCount: number };
export type DatabaseQuery = <T = Record<string, unknown>>(
  sql: string,
  params?: unknown[],
) => Promise<DatabaseQueryResult<T>>;

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly sqlite: BetterSqlite3.Database | undefined;
  private readonly postgres: Pool | undefined;
  readonly db:
    ReturnType<typeof drizzleSqlite> | ReturnType<typeof drizzlePostgres>;
  private sqliteQueue: Promise<void> = Promise.resolve();

  constructor() {
    const config = resolveDatabaseConfig(process.env);

    if (config.dialect === 'sqlite') {
      const filePath = resolve(config.url);
      mkdirSync(dirname(filePath), { recursive: true });
      this.sqlite = new BetterSqlite3(filePath);
      this.sqlite.pragma('foreign_keys = ON');
      this.db = drizzleSqlite(this.sqlite);
      return;
    }

    this.postgres = new Pool({ connectionString: config.url, max: 10 });
    this.db = drizzlePostgres(this.postgres);
  }

  private toPostgresSql(sql: string): string {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
  }

  private async withSqliteLock<T>(work: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const previous = this.sqliteQueue;
    this.sqliteQueue = new Promise<void>((resolve) => {
      release = resolve;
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
    if (statement.reader) {
      const rows = statement.all(...params) as T[];
      return { rows, rowCount: rows.length };
    }
    const result = statement.run(...params);
    return { rows: [], rowCount: result.changes };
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
    return this.withSqliteLock(() => this.querySqlite<T>(sql, params));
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

    return this.withSqliteLock(async () => {
      const query: DatabaseQuery = <Row>(sql: string, params: unknown[] = []) =>
        this.querySqlite<Row>(sql, params);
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

  async onModuleInit(): Promise<void> {
    if (this.postgres) {
      await this.postgres.query('SELECT 1');
    } else {
      this.sqlite?.prepare('SELECT 1').get();
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.sqlite?.close();
    await this.postgres?.end();
  }
}
