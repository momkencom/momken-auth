CREATE TABLE `qr_login_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`poll_token_hash` text NOT NULL,
	`code_hash` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`approved_by_principal_id` text,
	`user_agent` text,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`approved_by_principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `qr_login_sessions_poll_token_hash_unique` ON `qr_login_sessions` (`poll_token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `qr_login_sessions_code_hash_unique` ON `qr_login_sessions` (`code_hash`);