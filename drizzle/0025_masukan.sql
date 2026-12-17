CREATE TABLE `masukan` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`jenis` enum('BUG','SARAN','SOAL') NOT NULL,
	`pesan` text NOT NULL,
	`halaman` varchar(255) NOT NULL,
	`status` enum('BARU','SELESAI','DIABAIKAN') NOT NULL DEFAULT 'BARU',
	`reviewed_by` bigint unsigned,
	`reviewed_at` timestamp,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `masukan_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `masukan` ADD CONSTRAINT `masukan_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `masukan` ADD CONSTRAINT `masukan_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `masukan_status_idx` ON `masukan` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `masukan_user_idx` ON `masukan` (`user_id`,`created_at`);