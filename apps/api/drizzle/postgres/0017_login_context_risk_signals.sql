CREATE TABLE "auth_login_contexts" (
  "principal_id" text PRIMARY KEY NOT NULL REFERENCES "principals"("id") ON DELETE CASCADE,
  "ip_hash" text NOT NULL,
  "user_agent_hash" text NOT NULL,
  "updated_at" bigint NOT NULL
);
