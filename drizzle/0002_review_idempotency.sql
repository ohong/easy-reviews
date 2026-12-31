-- Safe for existing rows: both columns are nullable, and SQLite treats NULLs
-- as distinct in a UNIQUE index.
-- Reversible via:
--   DROP INDEX IF EXISTS `reviews_idempotency_key_unique`;
--   ALTER TABLE `reviews` DROP COLUMN `idempotency_key`;
--   ALTER TABLE `reviews` DROP COLUMN `last_regenerate_key`;
ALTER TABLE `reviews` ADD COLUMN `idempotency_key` text;
--> statement-breakpoint
ALTER TABLE `reviews` ADD COLUMN `last_regenerate_key` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_idempotency_key_unique` ON `reviews` (`idempotency_key`);
