import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const principals = pgTable('principals', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull().unique(),
  displayName: text('display_name'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const emailAddresses = pgTable('email_addresses', {
  id: text('id').primaryKey(),
  principalId: text('principal_id').notNull().references(() => principals.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  normalizedEmail: text('normalized_email').notNull().unique(),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const credentials = pgTable('credentials', {
  id: text('id').primaryKey(),
  principalId: text('principal_id').notNull().references(() => principals.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  secretHash: text('secret_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const applicationClients = pgTable('application_clients', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  name: text('name').notNull(),
  clientType: text('client_type').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const auditEvents = pgTable('audit_events', {
  id: text('id').primaryKey(),
  actorPrincipalId: text('actor_principal_id').references(() => principals.id, { onDelete: 'set null' }),
  eventType: text('event_type').notNull(),
  outcome: text('outcome').notNull(),
  correlationId: text('correlation_id'),
  metadataJson: text('metadata_json'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
});
