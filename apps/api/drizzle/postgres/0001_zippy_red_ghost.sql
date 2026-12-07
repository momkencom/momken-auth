CREATE TABLE "auth_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"principal_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" bigint NOT NULL,
	"revoked_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "auth_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "email_verification_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"principal_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" bigint NOT NULL,
	"consumed_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "email_verification_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"principal_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" bigint NOT NULL,
	"consumed_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "password_reset_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "application_clients" ALTER COLUMN "created_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "application_clients" ALTER COLUMN "created_at" TYPE bigint USING (EXTRACT(EPOCH FROM "created_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "audit_events" ALTER COLUMN "occurred_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "audit_events" ALTER COLUMN "occurred_at" TYPE bigint USING (EXTRACT(EPOCH FROM "occurred_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "credentials" ALTER COLUMN "created_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "credentials" ALTER COLUMN "created_at" TYPE bigint USING (EXTRACT(EPOCH FROM "created_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "credentials" ALTER COLUMN "updated_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "credentials" ALTER COLUMN "updated_at" TYPE bigint USING (EXTRACT(EPOCH FROM "updated_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "email_addresses" ALTER COLUMN "verified_at" TYPE bigint USING (EXTRACT(EPOCH FROM "verified_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "email_addresses" ALTER COLUMN "created_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "email_addresses" ALTER COLUMN "created_at" TYPE bigint USING (EXTRACT(EPOCH FROM "created_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "principals" ALTER COLUMN "created_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "principals" ALTER COLUMN "created_at" TYPE bigint USING (EXTRACT(EPOCH FROM "created_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "principals" ALTER COLUMN "updated_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "principals" ALTER COLUMN "updated_at" TYPE bigint USING (EXTRACT(EPOCH FROM "updated_at") * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "email_verification_tokens_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action;
