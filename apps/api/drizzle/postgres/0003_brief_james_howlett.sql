CREATE TABLE "signing_keys" (
	"id" text PRIMARY KEY NOT NULL,
	"kid" text NOT NULL,
	"encrypted_private_key" text NOT NULL,
	"public_jwk_json" text NOT NULL,
	"status" text NOT NULL,
	"created_at" bigint NOT NULL,
	"activated_at" bigint NOT NULL,
	"retired_at" bigint,
	CONSTRAINT "signing_keys_kid_unique" UNIQUE("kid")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "signing_keys_single_active" ON "signing_keys" USING btree ("status") WHERE "signing_keys"."status" = 'active';