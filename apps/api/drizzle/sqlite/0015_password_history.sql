CREATE TABLE `password_history` (
  `id` text PRIMARY KEY NOT NULL,
  `principal_id` text NOT NULL,
  `secret_hash` text NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `password_history_principal_created_idx` ON `password_history` (`principal_id`, `created_at`);
