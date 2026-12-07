ALTER TABLE "auth_sessions" ADD COLUMN "last_activity_at" bigint NOT NULL DEFAULT 0;
ALTER TABLE "auth_sessions" ALTER COLUMN "last_activity_at" DROP DEFAULT;