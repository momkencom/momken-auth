ALTER TABLE `application_clients` ADD `consent_policy` text DEFAULT 'always' NOT NULL;--> statement-breakpoint
CREATE TABLE `oauth_consents` (
	`id` text PRIMARY KEY NOT NULL,
	`principal_id` text NOT NULL,
	`client_id` text NOT NULL,
	`granted_scopes_json` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`revoked_at` integer,
	FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`client_id`) REFERENCES `application_clients`(`client_id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_consents_principal_client_idx` ON `oauth_consents` (`principal_id`,`client_id`);--> statement-breakpoint
CREATE INDEX `oauth_consents_client_id_idx` ON `oauth_consents` (`client_id`);
