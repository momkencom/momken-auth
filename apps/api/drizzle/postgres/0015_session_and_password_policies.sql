ALTER TABLE "security_policies" ADD COLUMN "session_absolute_ttl_ms" bigint DEFAULT 43200000 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "session_idle_timeout_ms" bigint DEFAULT 1800000 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "max_concurrent_sessions" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "step_up_ttl_ms" bigint DEFAULT 300000 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_min_length" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_require_uppercase" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_require_lowercase" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_require_number" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "security_policies" ADD COLUMN "password_require_symbol" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD COLUMN "step_up_verified_at" bigint;--> statement-breakpoint
ALTER TABLE "federation_oauth_states" ADD COLUMN "session_id" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "federation_oauth_states" ADD CONSTRAINT "federation_oauth_states_session_id_auth_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."auth_sessions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
