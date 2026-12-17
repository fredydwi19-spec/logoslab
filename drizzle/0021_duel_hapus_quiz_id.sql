-- Relasi quiz_id -> projects bernama berbeda di database lama (quiz_duels_ibfk_3) dan database baru
-- (quiz_duels_quiz_id_projects_id_fk), jadi namanya dicari dulu sebelum dihapus.
SET @fk := (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quiz_duels' AND COLUMN_NAME = 'quiz_id' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
--> statement-breakpoint
SET @q := IF(@fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `quiz_duels` DROP FOREIGN KEY `', @fk, '`'));
--> statement-breakpoint
PREPARE hapus_fk FROM @q;
--> statement-breakpoint
EXECUTE hapus_fk;
--> statement-breakpoint
DEALLOCATE PREPARE hapus_fk;
--> statement-breakpoint
ALTER TABLE `quiz_duels` DROP COLUMN `quiz_id`;
