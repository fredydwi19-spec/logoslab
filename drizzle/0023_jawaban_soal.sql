CREATE TABLE `jawaban_soal` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`bentuk` enum('QUIZ','FTB','TTS','WS') NOT NULL,
	`soal_id` bigint unsigned NOT NULL,
	`paket_id` bigint unsigned,
	`gedung` enum('GERBANG','MENARA','DUEL','TEMBOK','AHLI_TAURAT','GULUNGAN_RUSAK') NOT NULL,
	`benar` boolean NOT NULL,
	`detik` int,
	`kata` varchar(40),
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `jawaban_soal_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `jawaban_soal` ADD CONSTRAINT `jawaban_soal_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `jawaban_soal_bentuk_soal_idx` ON `jawaban_soal` (`bentuk`,`soal_id`);--> statement-breakpoint
CREATE INDEX `jawaban_soal_paket_idx` ON `jawaban_soal` (`paket_id`);--> statement-breakpoint
CREATE INDEX `jawaban_soal_user_idx` ON `jawaban_soal` (`user_id`,`created_at`);