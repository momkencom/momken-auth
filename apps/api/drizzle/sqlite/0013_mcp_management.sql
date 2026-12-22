CREATE TABLE `mcp_server_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`allow_anonymous_discovery` integer DEFAULT false NOT NULL,
	`allowed_origins_json` text DEFAULT '[]' NOT NULL,
	`updated_by_principal_id` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`updated_by_principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE TABLE `mcp_tools` (
	`name` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`required_scope` text NOT NULL,
	`updated_by_principal_id` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`updated_by_principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE TABLE `mcp_access_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`principal_id` text NOT NULL,
	`name` text NOT NULL,
	`token_prefix` text NOT NULL,
	`token_hash` text NOT NULL,
	`scopes_json` text NOT NULL,
	`last_used_at` integer,
	`expires_at` integer,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `mcp_access_tokens_token_hash_unique` ON `mcp_access_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `mcp_access_tokens_principal_id_idx` ON `mcp_access_tokens` (`principal_id`);--> statement-breakpoint
CREATE TABLE `mcp_invocations` (
	`id` text PRIMARY KEY NOT NULL,
	`token_id` text,
	`principal_id` text,
	`tool_name` text NOT NULL,
	`outcome` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`error_message` text,
	`metadata_json` text,
	`occurred_at` integer NOT NULL,
	FOREIGN KEY (`token_id`) REFERENCES `mcp_access_tokens`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE INDEX `mcp_invocations_occurred_at_idx` ON `mcp_invocations` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `mcp_invocations_tool_name_idx` ON `mcp_invocations` (`tool_name`);
