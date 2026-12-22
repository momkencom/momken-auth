CREATE TABLE `security_policies` (
	`id` text PRIMARY KEY NOT NULL,
	`require_admin_strong_auth` integer DEFAULT false NOT NULL,
	`updated_by_principal_id` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`updated_by_principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE set null
);
