CREATE TABLE "mcp_server_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"allow_anonymous_discovery" boolean DEFAULT false NOT NULL,
	"allowed_origins_json" text DEFAULT '[]' NOT NULL,
	"updated_by_principal_id" text,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "mcp_server_settings_updated_by_principal_id_principals_id_fk" FOREIGN KEY ("updated_by_principal_id") REFERENCES "public"."principals"("id") ON DELETE set null ON UPDATE no action
);--> statement-breakpoint
CREATE TABLE "mcp_tools" (
	"name" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"required_scope" text NOT NULL,
	"updated_by_principal_id" text,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "mcp_tools_updated_by_principal_id_principals_id_fk" FOREIGN KEY ("updated_by_principal_id") REFERENCES "public"."principals"("id") ON DELETE set null ON UPDATE no action
);--> statement-breakpoint
CREATE TABLE "mcp_access_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"principal_id" text NOT NULL,
	"name" text NOT NULL,
	"token_prefix" text NOT NULL,
	"token_hash" text NOT NULL,
	"scopes_json" text NOT NULL,
	"last_used_at" bigint,
	"expires_at" bigint,
	"revoked_at" bigint,
	"created_at" bigint NOT NULL,
	CONSTRAINT "mcp_access_tokens_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "mcp_access_tokens_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE cascade ON UPDATE no action
);--> statement-breakpoint
CREATE INDEX "mcp_access_tokens_principal_id_idx" ON "mcp_access_tokens" USING btree ("principal_id");--> statement-breakpoint
CREATE TABLE "mcp_invocations" (
	"id" text PRIMARY KEY NOT NULL,
	"token_id" text,
	"principal_id" text,
	"tool_name" text NOT NULL,
	"outcome" text NOT NULL,
	"duration_ms" integer NOT NULL,
	"error_message" text,
	"metadata_json" text,
	"occurred_at" bigint NOT NULL,
	CONSTRAINT "mcp_invocations_token_id_mcp_access_tokens_id_fk" FOREIGN KEY ("token_id") REFERENCES "public"."mcp_access_tokens"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "mcp_invocations_principal_id_principals_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."principals"("id") ON DELETE set null ON UPDATE no action
);--> statement-breakpoint
CREATE INDEX "mcp_invocations_occurred_at_idx" ON "mcp_invocations" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "mcp_invocations_tool_name_idx" ON "mcp_invocations" USING btree ("tool_name");
