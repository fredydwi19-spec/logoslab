ALTER TABLE `bank_soal_ftb` ADD `paket_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_ftb` ADD `reviewed_by` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_quiz` ADD `paket_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_quiz` ADD `reviewed_by` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_tts` ADD `paket_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_tts` ADD `reviewed_by` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_word_search` ADD `paket_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_word_search` ADD `reviewed_by` bigint unsigned;--> statement-breakpoint
ALTER TABLE `bank_soal_ftb` ADD CONSTRAINT `bank_soal_ftb_paket_id_projects_id_fk` FOREIGN KEY (`paket_id`) REFERENCES `projects`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bank_soal_ftb` ADD CONSTRAINT `bank_soal_ftb_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bank_soal_quiz` ADD CONSTRAINT `bank_soal_quiz_paket_id_projects_id_fk` FOREIGN KEY (`paket_id`) REFERENCES `projects`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bank_soal_quiz` ADD CONSTRAINT `bank_soal_quiz_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bank_soal_tts` ADD CONSTRAINT `bank_soal_tts_paket_id_projects_id_fk` FOREIGN KEY (`paket_id`) REFERENCES `projects`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bank_soal_tts` ADD CONSTRAINT `bank_soal_tts_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bank_soal_word_search` ADD CONSTRAINT `bank_soal_word_search_paket_id_projects_id_fk` FOREIGN KEY (`paket_id`) REFERENCES `projects`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bank_soal_word_search` ADD CONSTRAINT `bank_soal_word_search_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;