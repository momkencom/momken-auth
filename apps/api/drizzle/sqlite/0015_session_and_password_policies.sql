ALTER TABLE `security_policies` ADD `session_absolute_ttl_ms` integer DEFAULT 43200000 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `session_idle_timeout_ms` integer DEFAULT 1800000 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `max_concurrent_sessions` integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `step_up_ttl_ms` integer DEFAULT 300000 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_min_length` integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_require_uppercase` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_require_lowercase` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_require_number` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `security_policies` ADD `password_require_symbol` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `auth_sessions` ADD `step_up_verified_at` integer;--> statement-breakpoint
ALTER TABLE `federation_oauth_states` ADD `session_id` text REFERENCES `auth_sessions`(`id`) ON UPDATE no action ON DELETE cascade;
