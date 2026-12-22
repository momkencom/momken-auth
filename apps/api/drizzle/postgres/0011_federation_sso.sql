CREATE TABLE "federation_providers" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"client_id" text,
	"encrypted_client_secret" text,
	"allowed_domains_json" text DEFAULT '[]' NOT NULL,
	"updated_by_principal_id" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "federation_providers_provider_unique" UNIQUE("provider")
);
--> statement-breakpoint
ALTER TABLE "federation_providers" ADD CONSTRAINT "federation_providers_updated_by_principal_id_principals_id_fk" FOREIGN KEY ("updated_by_principal_id") REFERENCES "public"."principals"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE "external_identities" (
	"id" text PRIMARY KEY NOT NULL,
	"principal_id" text NOT NULL,
	"provider" text NOT NULL,
	"provider_user_id" text NOT NULL,
	"email" text,
	"display_name" text,
	"linked_at" bigint NOT NULL,
	"last_used_at" bigint
);
--> statement-breakpoint
ALTER TABLE "external_identities" ADD CONSTRAINT "external_identities_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "external_identities_provider_subject_idx" ON "external_identities" USING btree ("provider","provider_user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "external_identities_principal_provider_idx" ON "external_identities" USING btree ("principal_id","provider");
--> statement-breakpoint
CREATE INDEX "external_identities_principal_id_idx" ON "external_identities" USING btree ("principal_id");
--> statement-breakpoint
CREATE TABLE "federation_oauth_states" (
	"id" text PRIMARY KEY NOT NULL,
	"state_hash" text NOT NULL,
	"nonce_hash" text NOT NULL,
	"provider" text NOT NULL,
	"code_verifier" text NOT NULL,
	"intent" text NOT NULL,
	"principal_id" text,
	"expires_at" bigint NOT NULL,
	"consumed_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "federation_oauth_states_state_hash_unique" UNIQUE("state_hash")
);
--> statement-breakpoint
ALTER TABLE "federation_oauth_states" ADD CONSTRAINT "federation_oauth_states_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action;
