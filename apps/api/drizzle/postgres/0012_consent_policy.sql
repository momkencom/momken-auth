ALTER TABLE "application_clients" ADD COLUMN "consent_policy" text DEFAULT 'always' NOT NULL;--> statement-breakpoint
CREATE TABLE "oauth_consents" (
	"id" text PRIMARY KEY NOT NULL,
	"principal_id" text NOT NULL,
	"client_id" text NOT NULL,
	"granted_scopes_json" text NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"revoked_at" bigint,
	CONSTRAINT "oauth_consents_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "oauth_consents_client_id_application_clients_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."application_clients"("client_id") ON DELETE cascade ON UPDATE no action
);--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_consents_principal_client_idx" ON "oauth_consents" USING btree ("principal_id","client_id");--> statement-breakpoint
CREATE INDEX "oauth_consents_client_id_idx" ON "oauth_consents" USING btree ("client_id");
