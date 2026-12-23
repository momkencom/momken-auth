ALTER TABLE `mfa_login_challenges`
ADD COLUMN `attempt_count` integer NOT NULL DEFAULT 0;
