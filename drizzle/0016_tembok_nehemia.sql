CREATE TABLE `tembok_rounds` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`level` enum('MUDAH','SEDANG','SULIT') NOT NULL,
	`correct` int NOT NULL,
	`total` int NOT NULL,
	`stones` int NOT NULL,
	`xp` int NOT NULL DEFAULT 0,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `tembok_rounds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `tembok_rounds` ADD CONSTRAINT `tembok_rounds_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `tembok_rounds_user_idx` ON `tembok_rounds` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `tembok_rounds_time_idx` ON `tembok_rounds` (`created_at`);