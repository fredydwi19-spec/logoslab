CREATE TABLE `kamus_kata` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`word` varchar(40) NOT NULL,
	`explanation` text,
	`source` enum('TTS','WORD_SEARCH') NOT NULL,
	`source_title` varchar(255) NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `kamus_kata_id` PRIMARY KEY(`id`),
	CONSTRAINT `kamus_kata_user_word` UNIQUE(`user_id`,`word`)
);
--> statement-breakpoint
CREATE TABLE `kota_game_results` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`game` enum('GULUNGAN','LANTAI') NOT NULL,
	`title` varchar(255) NOT NULL,
	`difficulty` varchar(10) NOT NULL,
	`score` int NOT NULL,
	`max_score` int NOT NULL,
	`stars` int NOT NULL,
	`words_found` int NOT NULL,
	`words_total` int NOT NULL,
	`secret_word` varchar(40),
	`secret_solved` boolean NOT NULL DEFAULT false,
	`xp` int NOT NULL DEFAULT 0,
	`bonus_xp` int NOT NULL DEFAULT 0,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `kota_game_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `kamus_kata` ADD CONSTRAINT `kamus_kata_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `kota_game_results` ADD CONSTRAINT `kota_game_results_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `kota_game_results_user_idx` ON `kota_game_results` (`user_id`,`created_at`);