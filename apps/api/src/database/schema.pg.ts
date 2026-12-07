import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const principals = pgTable('principals', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull().unique(),
  displayName: text('display_name'),
  status: text('status').notNull().default('active'),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const emailAddresses = pgTable('email_addresses', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  normalizedEmail: text('normalized_email').notNull().unique(),
  verifiedAt: bigint('verified_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const credentials = pgTable('credentials', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  secretHash: text('secret_hash').notNull(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const applicationClients = pgTable('application_clients', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  name: text('name').notNull(),
  clientType: text('client_type').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const auditEvents = pgTable('audit_events', {
  id: text('id').primaryKey(),
  actorPrincipalId: text('actor_principal_id').references(() => principals.id, {
    onDelete: 'set null',
  }),
  eventType: text('event_type').notNull(),
  outcome: text('outcome').notNull(),
  correlationId: text('correlation_id'),
  metadataJson: text('metadata_json'),
  occurredAt: bigint('occurred_at', { mode: 'number' }).notNull(),
});

export const emailVerificationTokens = pgTable('email_verification_tokens', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const authSessions = pgTable('auth_sessions', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  revokedAt: bigint('revoked_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const mfaTotpFactors = pgTable('mfa_totp_factors', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .unique()
    .references(() => principals.id, { onDelete: 'cascade' }),
  encryptedSecret: text('encrypted_secret').notNull(),
  verifiedAt: bigint('verified_at', { mode: 'number' }),
  lastUsedStep: bigint('last_used_step', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const mfaRecoveryCodes = pgTable('mfa_recovery_codes', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull().unique(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const mfaLoginChallenges = pgTable('mfa_login_challenges', {
  id: text('id').primaryKey(),
  principalId: text('principal_id')
    .notNull()
    .references(() => principals.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  consumedAt: bigint('consumed_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const signingKeys = pgTable(
  'signing_keys',
  {
    id: text('id').primaryKey(),
    kid: text('kid').notNull().unique(),
    encryptedPrivateKey: text('encrypted_private_key').notNull(),
    publicJwkJson: text('public_jwk_json').notNull(),
    status: text('status').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    activatedAt: bigint('activated_at', { mode: 'number' }).notNull(),
    retiredAt: bigint('retired_at', { mode: 'number' }),
  },
  (table) => [
    uniqueIndex('signing_keys_single_active')
      .on(table.status)
      .where(sql`${table.status} = 'active'`),
  ],
);
