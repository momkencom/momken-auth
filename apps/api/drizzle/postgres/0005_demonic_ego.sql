CREATE TABLE "qr_login_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"poll_token_hash" text NOT NULL,
	"code_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"approved_by_principal_id" text,
	"user_agent" text,
	"expires_at" bigint NOT NULL,
	"consumed_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "qr_login_sessions_poll_token_hash_unique" UNIQUE("poll_token_hash"),
	CONSTRAINT "qr_login_sessions_code_hash_unique" UNIQUE("code_hash")
);
--> statement-breakpoint
ALTER TABLE "qr_login_sessions" ADD CONSTRAINT "qr_login_sessions_approved_by_principal_id_principals_id_fk" FOREIGN KEY ("approved_by_principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action;