ALTER TABLE "application_clients" ADD COLUMN "grant_types_json" text DEFAULT '["authorization_code","refresh_token"]' NOT NULL;--> statement-breakpoint
ALTER TABLE "application_clients" ADD COLUMN "post_logout_redirect_uris_json" text DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE TABLE "oauth_m2m_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"jti" text NOT NULL,
	"token_hash" text NOT NULL,
	"scope" text NOT NULL,
	"expires_at" bigint NOT NULL,
	"revoked_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "oauth_m2m_tokens_client_id_application_clients_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."application_clients"("client_id") ON DELETE cascade ON UPDATE no action
);--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_m2m_tokens_jti_unique" ON "oauth_m2m_tokens" USING btree ("jti");--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_m2m_tokens_token_hash_unique" ON "oauth_m2m_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "oauth_m2m_tokens_client_id_idx" ON "oauth_m2m_tokens" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauth_m2m_tokens_expires_at_idx" ON "oauth_m2m_tokens" USING btree ("expires_at");
