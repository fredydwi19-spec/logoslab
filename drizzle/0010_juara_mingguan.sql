CREATE TABLE `weekly_champions` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`week_start` varchar(10) NOT NULL,
	`rank` int NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`xp` int NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `weekly_champions_id` PRIMARY KEY(`id`),
	CONSTRAINT `weekly_champions_week_rank` UNIQUE(`week_start`,`rank`),
	CONSTRAINT `weekly_champions_week_user` UNIQUE(`week_start`,`user_id`)
);
--> statement-breakpoint
ALTER TABLE `weekly_champions` ADD CONSTRAINT `weekly_champions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `weekly_champions_user_idx` ON `weekly_champions` (`user_id`);