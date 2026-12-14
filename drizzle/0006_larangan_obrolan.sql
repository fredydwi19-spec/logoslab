CREATE TABLE `chat_mutes` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`muted_by` bigint unsigned,
	`report_id` bigint unsigned,
	`until` timestamp,
	`lifted_at` timestamp,
	`lifted_by` bigint unsigned,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `chat_mutes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `chat_mutes` ADD CONSTRAINT `chat_mutes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chat_mutes` ADD CONSTRAINT `chat_mutes_muted_by_users_id_fk` FOREIGN KEY (`muted_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chat_mutes` ADD CONSTRAINT `chat_mutes_report_id_chat_reports_id_fk` FOREIGN KEY (`report_id`) REFERENCES `chat_reports`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chat_mutes` ADD CONSTRAINT `chat_mutes_lifted_by_users_id_fk` FOREIGN KEY (`lifted_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `chat_mutes_user_idx` ON `chat_mutes` (`user_id`);