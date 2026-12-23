CREATE TABLE `pengingat_jadwal` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`project_id` bigint unsigned NOT NULL,
	`tahap` varchar(12) NOT NULL,
	`putaran` int NOT NULL DEFAULT 0,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `pengingat_jadwal_id` PRIMARY KEY(`id`),
	CONSTRAINT `pengingat_jadwal_paket_tahap` UNIQUE(`project_id`,`tahap`,`putaran`)
);
--> statement-breakpoint
ALTER TABLE `rancangan_paket` ADD `butuh_bantuan` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `rancangan_paket` ADD `bantuan_oleh` bigint unsigned;--> statement-breakpoint
ALTER TABLE `rancangan_paket` ADD `bantuan_sejak` timestamp;--> statement-breakpoint
ALTER TABLE `pengingat_jadwal` ADD CONSTRAINT `pengingat_jadwal_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rancangan_paket` ADD CONSTRAINT `rancangan_paket_bantuan_oleh_users_id_fk` FOREIGN KEY (`bantuan_oleh`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;