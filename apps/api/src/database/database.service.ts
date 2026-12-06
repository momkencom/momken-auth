import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import BetterSqlite3 from 'better-sqlite3';
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3';
import { Pool } from 'pg';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import { resolveDatabaseConfig } from './database.config.js';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly sqlite: BetterSqlite3.Database | undefined;
  private readonly postgres: Pool | undefined;
  readonly db: ReturnType<typeof drizzleSqlite> | ReturnType<typeof drizzlePostgres>;

  constructor() {
    const config = resolveDatabaseConfig(process.env);

    if (config.dialect === 'sqlite') {
      const filePath = resolve(config.url);
      mkdirSync(dirname(filePath), { recursive: true });
      this.sqlite = new BetterSqlite3(filePath);
      this.db = drizzleSqlite(this.sqlite);
      return;
    }

    this.postgres = new Pool({ connectionString: config.url, max: 10 });
    this.db = drizzlePostgres(this.postgres);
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
