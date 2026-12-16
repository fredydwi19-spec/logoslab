CREATE TABLE `bank_soal_word_search` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`theme` varchar(255) NOT NULL,
	`description` text,
	`difficulty` enum('MUDAH','SEDANG','SULIT') NOT NULL,
	`words` text NOT NULL,
	`created_by` bigint unsigned,
	`created_at` timestamp DEFAULT (now()),
	`updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bank_soal_word_search_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `bank_soal_word_search` ADD CONSTRAINT `bank_soal_word_search_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;