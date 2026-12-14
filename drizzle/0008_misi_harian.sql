CREATE TABLE `daily_missions` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`day` varchar(10) NOT NULL,
	`mission_key` varchar(20) NOT NULL,
	`progress` int NOT NULL DEFAULT 0,
	`target` int NOT NULL DEFAULT 1,
	`seen` text,
	`xp` int NOT NULL DEFAULT 0,
	`completed_at` timestamp,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `daily_missions_id` PRIMARY KEY(`id`),
	CONSTRAINT `daily_missions_user_day_key` UNIQUE(`user_id`,`day`,`mission_key`)
);
--> statement-breakpoint
ALTER TABLE `daily_missions` ADD CONSTRAINT `daily_missions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;