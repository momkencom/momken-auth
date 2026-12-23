CREATE TABLE "password_history" (
  "id" text PRIMARY KEY NOT NULL,
  "principal_id" text NOT NULL REFERENCES "principals"("id") ON DELETE CASCADE,
  "secret_hash" text NOT NULL,
  "created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "password_history_principal_created_idx" ON "password_history" ("principal_id", "created_at");
