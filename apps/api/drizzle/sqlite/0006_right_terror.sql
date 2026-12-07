CREATE TABLE `rate_limit_buckets` (
	`bucket_key` text PRIMARY KEY NOT NULL,
	`total_hits` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`blocked_until` integer DEFAULT 0 NOT NULL
);
