ALTER TABLE `application_clients` ADD `grant_types_json` text DEFAULT '["authorization_code","refresh_token"]' NOT NULL;--> statement-breakpoint
ALTER TABLE `application_clients` ADD `post_logout_redirect_uris_json` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE TABLE `oauth_m2m_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`jti` text NOT NULL,
	`token_hash` text NOT NULL,
	`scope` text NOT NULL,
	`expires_at` integer NOT NULL,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `application_clients`(`client_id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_m2m_tokens_jti_unique` ON `oauth_m2m_tokens` (`jti`);--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_m2m_tokens_token_hash_unique` ON `oauth_m2m_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `oauth_m2m_tokens_client_id_idx` ON `oauth_m2m_tokens` (`client_id`);--> statement-breakpoint
CREATE INDEX `oauth_m2m_tokens_expires_at_idx` ON `oauth_m2m_tokens` (`expires_at`);
