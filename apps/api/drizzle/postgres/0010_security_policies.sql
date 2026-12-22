CREATE TABLE "security_policies" (
	"id" text PRIMARY KEY NOT NULL,
	"require_admin_strong_auth" boolean DEFAULT false NOT NULL,
	"updated_by_principal_id" text,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "security_policies" ADD CONSTRAINT "security_policies_updated_by_principal_id_principals_id_fk" FOREIGN KEY ("updated_by_principal_id") REFERENCES "public"."principals"("id") ON DELETE set null ON UPDATE no action;
