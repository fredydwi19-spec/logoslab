CREATE TABLE `paket_rekan` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`diundang_oleh` bigint unsigned,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `paket_rekan_id` PRIMARY KEY(`id`),
	CONSTRAINT `paket_rekan_project_user` UNIQUE(`project_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `rancangan_cabang` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`kitab` varchar(30) NOT NULL,
	`pasal_awal` int NOT NULL,
	`pasal_akhir` int NOT NULL,
	`judul` varchar(120) NOT NULL,
	`urutan` int NOT NULL DEFAULT 0,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `rancangan_cabang_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rancangan_paket` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`status` enum('DRAF','DIAJUKAN','DISETUJUI','PERLU_DIUBAH') NOT NULL DEFAULT 'DRAF',
	`catatan` text,
	`ditinjau_oleh` bigint unsigned,
	`ditinjau_at` timestamp,
	`created_at` timestamp DEFAULT (now()),
	`updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rancangan_paket_id` PRIMARY KEY(`id`),
	CONSTRAINT `rancangan_paket_project` UNIQUE(`project_id`)
);
--> statement-breakpoint
CREATE TABLE `rancangan_slot` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`cabang_id` bigint unsigned NOT NULL,
	`tingkat` varchar(10) NOT NULL,
	`fokus` varchar(200) NOT NULL,
	`status` enum('KOSONG','DIAMBIL','DRAF_SIAP','DIMASUKKAN') NOT NULL DEFAULT 'KOSONG',
	`diambil_oleh` bigint unsigned,
	`draf_soal` text,
	`draf_jawaban` varchar(255),
	`draf_rujukan` varchar(80),
	`created_at` timestamp DEFAULT (now()),
	`updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rancangan_slot_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `paket_rekan` ADD CONSTRAINT `paket_rekan_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `paket_rekan` ADD CONSTRAINT `paket_rekan_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `paket_rekan` ADD CONSTRAINT `paket_rekan_diundang_oleh_users_id_fk` FOREIGN KEY (`diundang_oleh`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rancangan_cabang` ADD CONSTRAINT `rancangan_cabang_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rancangan_paket` ADD CONSTRAINT `rancangan_paket_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rancangan_paket` ADD CONSTRAINT `rancangan_paket_ditinjau_oleh_users_id_fk` FOREIGN KEY (`ditinjau_oleh`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rancangan_slot` ADD CONSTRAINT `rancangan_slot_cabang_id_rancangan_cabang_id_fk` FOREIGN KEY (`cabang_id`) REFERENCES `rancangan_cabang`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rancangan_slot` ADD CONSTRAINT `rancangan_slot_diambil_oleh_users_id_fk` FOREIGN KEY (`diambil_oleh`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `rancangan_cabang_project_idx` ON `rancangan_cabang` (`project_id`);--> statement-breakpoint
CREATE INDEX `rancangan_slot_cabang_idx` ON `rancangan_slot` (`cabang_id`);