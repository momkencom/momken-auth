CREATE TABLE "rate_limit_buckets" (
	"bucket_key" text PRIMARY KEY NOT NULL,
	"total_hits" bigint NOT NULL,
	"expires_at" bigint NOT NULL,
	"blocked_until" bigint DEFAULT 0 NOT NULL
);
