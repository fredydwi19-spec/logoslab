CREATE TABLE `chat_reports` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`reporter_id` bigint unsigned NOT NULL,
	`reported_user_id` bigint unsigned NOT NULL,
	`place` varchar(60) NOT NULL,
	`message` varchar(200) NOT NULL,
	`context` text,
	`reason` enum('KASAR','SPAM','LAINNYA') NOT NULL,
	`status` enum('BARU','SELESAI','DIABAIKAN') NOT NULL DEFAULT 'BARU',
	`reviewed_by` bigint unsigned,
	`reviewed_at` timestamp,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `chat_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `chat_reports` ADD CONSTRAINT `chat_reports_reporter_id_users_id_fk` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chat_reports` ADD CONSTRAINT `chat_reports_reported_user_id_users_id_fk` FOREIGN KEY (`reported_user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chat_reports` ADD CONSTRAINT `chat_reports_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `chat_reports_status_idx` ON `chat_reports` (`status`,`created_at`);