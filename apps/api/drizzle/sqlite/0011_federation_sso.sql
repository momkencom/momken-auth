CREATE TABLE `federation_providers` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`client_id` text,
	`encrypted_client_secret` text,
	`allowed_domains_json` text DEFAULT '[]' NOT NULL,
	`updated_by_principal_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`updated_by_principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `federation_providers_provider_unique` ON `federation_providers` (`provider`);
--> statement-breakpoint
CREATE TABLE `external_identities` (
	`id` text PRIMARY KEY NOT NULL,
	`principal_id` text NOT NULL,
	`provider` text NOT NULL,
	`provider_user_id` text NOT NULL,
	`email` text,
	`display_name` text,
	`linked_at` integer NOT NULL,
	`last_used_at` integer,
	FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `external_identities_provider_subject_idx` ON `external_identities` (`provider`,`provider_user_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `external_identities_principal_provider_idx` ON `external_identities` (`principal_id`,`provider`);
--> statement-breakpoint
CREATE INDEX `external_identities_principal_id_idx` ON `external_identities` (`principal_id`);
--> statement-breakpoint
CREATE TABLE `federation_oauth_states` (
	`id` text PRIMARY KEY NOT NULL,
	`state_hash` text NOT NULL,
	`nonce_hash` text NOT NULL,
	`provider` text NOT NULL,
	`code_verifier` text NOT NULL,
	`intent` text NOT NULL,
	`principal_id` text,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `federation_oauth_states_state_hash_unique` ON `federation_oauth_states` (`state_hash`);
