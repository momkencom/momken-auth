CREATE TABLE `auth_login_contexts` (
  `principal_id` text PRIMARY KEY NOT NULL,
  `ip_hash` text NOT NULL,
  `user_agent_hash` text NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`principal_id`) REFERENCES `principals`(`id`) ON UPDATE no action ON DELETE cascade
);
