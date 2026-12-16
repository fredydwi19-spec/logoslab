CREATE TABLE `gerbang_attempts` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`gate` enum('DOMBA','LEMBAH','AIR','TIMUR') NOT NULL,
	`correct` int NOT NULL DEFAULT 0,
	`total` int NOT NULL,
	`passed` boolean NOT NULL DEFAULT false,
	`xp` int NOT NULL DEFAULT 0,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `gerbang_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `gerbang_attempts` ADD CONSTRAINT `gerbang_attempts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `gerbang_attempts_user_idx` ON `gerbang_attempts` (`user_id`,`gate`,`created_at`);