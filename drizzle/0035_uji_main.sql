CREATE TABLE `uji_main_catatan` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`sesi_id` bigint unsigned NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`soal_id` int NOT NULL,
	`catatan` varchar(300) NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `uji_main_catatan_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `uji_main_jawaban` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`sesi_id` bigint unsigned NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`soal_id` int NOT NULL,
	`pilihan` varchar(1) NOT NULL,
	`benar` boolean NOT NULL,
	`waktu_ms` int,
	CONSTRAINT `uji_main_jawaban_id` PRIMARY KEY(`id`),
	CONSTRAINT `uji_main_jawaban_unik` UNIQUE(`sesi_id`,`user_id`,`soal_id`)
);
--> statement-breakpoint
CREATE TABLE `uji_main_sesi` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`dibuat_oleh` bigint unsigned,
	`kode_ruang` varchar(8) NOT NULL,
	`soal_json` text NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	`selesai_at` timestamp,
	CONSTRAINT `uji_main_sesi_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `uji_main_catatan` ADD CONSTRAINT `uji_main_catatan_sesi_id_uji_main_sesi_id_fk` FOREIGN KEY (`sesi_id`) REFERENCES `uji_main_sesi`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `uji_main_catatan` ADD CONSTRAINT `uji_main_catatan_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `uji_main_jawaban` ADD CONSTRAINT `uji_main_jawaban_sesi_id_uji_main_sesi_id_fk` FOREIGN KEY (`sesi_id`) REFERENCES `uji_main_sesi`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `uji_main_jawaban` ADD CONSTRAINT `uji_main_jawaban_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `uji_main_sesi` ADD CONSTRAINT `uji_main_sesi_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `uji_main_sesi` ADD CONSTRAINT `uji_main_sesi_dibuat_oleh_users_id_fk` FOREIGN KEY (`dibuat_oleh`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `uji_main_catatan_sesi_idx` ON `uji_main_catatan` (`sesi_id`);--> statement-breakpoint
CREATE INDEX `uji_main_sesi_project_idx` ON `uji_main_sesi` (`project_id`);