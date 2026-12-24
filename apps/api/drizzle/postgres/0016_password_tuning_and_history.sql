ALTER TABLE "security_policies" ADD COLUMN "password_min_unique_chars" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_max_consecutive_chars" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_disallow_user_info" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_disallow_common" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_max_age_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_min_age_hours" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_history_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_reset_ttl_ms" bigint DEFAULT 3600000 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "email_verification_ttl_ms" bigint DEFAULT 86400000 NOT NULL;--> statement-breakpoint
CREATE TABLE "password_history" (
	"id" text PRIMARY KEY NOT NULL,
	"principal_id" text NOT NULL,
	"secret_hash" text NOT NULL,
	"created_at" bigint NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "password_history" ADD CONSTRAINT "password_history_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX "password_history_principal_created_idx" ON "password_history" ("principal_id", "created_at");
