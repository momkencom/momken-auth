import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import { ARGON2_OPTIONS } from './auth.service.js';

const DEFAULT_ADMIN_EMAIL = 'admin@momken.com';

function normalizeEmail(email: string): string {
  return email.trim().normalize('NFKC').toLowerCase();
}

export function configuredAdminEmail(): string {
  const raw = process.env.ADMIN_SEED_EMAIL?.trim();
  return normalizeEmail(raw && raw.length > 0 ? raw : DEFAULT_ADMIN_EMAIL);
}

@Injectable()
export class AdminBootstrapService implements OnModuleInit {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;
    await this.seedFromEnvironment();
  }

  async seedFromEnvironment(): Promise<{ seeded: boolean; email: string }> {
    const email = configuredAdminEmail();
    const existing = await this.database.query<{ principal_id: string }>(
      'SELECT principal_id FROM email_addresses WHERE normalized_email = ? LIMIT 1',
      [email],
    );
    if (existing.rows[0]) {
      return { seeded: false, email };
    }

    const password = process.env.ADMIN_SEED_PASSWORD?.trim();
    if (!password) {
      return { seeded: false, email };
    }
    if (password.length < 12 || password.length > 128) {
      throw new Error(
        'ADMIN_SEED_PASSWORD must be between 12 and 128 characters',
      );
    }

    const passwordHash = await hash(password, ARGON2_OPTIONS);
    const now = Date.now();

    const seeded = await this.database.transaction(async (query) => {
      const current = await query<{ principal_id: string }>(
        'SELECT principal_id FROM email_addresses WHERE normalized_email = ? LIMIT 1',
        [email],
      );
      if (current.rows[0]) return false;

      const principalId = randomUUID();
      await query(
        'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          principalId,
          randomUUID(),
          'Administrator',
          'admin',
          'active',
          now,
          now,
        ],
      );
      await query(
        'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), principalId, email, email, now, now],
      );
      await query(
        'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), principalId, 'password', passwordHash, now, now],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'identity.admin_seeded',
          'success',
          JSON.stringify({ source: 'env' }),
          now,
        ],
      );
      return true;
    });
    return { seeded, email };
  }
}
