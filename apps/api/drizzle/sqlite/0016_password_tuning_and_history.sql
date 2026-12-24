ALTER TABLE `security_policies` ADD `password_min_unique_chars` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_max_consecutive_chars` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_disallow_user_info` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_disallow_common` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_max_age_days` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_min_age_hours` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_history_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_reset_ttl_ms` integer DEFAULT 3600000 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `email_verification_ttl_ms` integer DEFAULT 86400000 NOT NULL;--> statement-breakpoint
CREATE TABLE `password_history` (
	`id` text PRIMARY KEY NOT NULL,
	`principal_id` text NOT NULL,
	`secret_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `password_history_principal_created_idx` ON `password_history` (`principal_id`, `created_at`);
