CREATE TABLE `paket_soal_lama` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`paket_id` bigint unsigned NOT NULL,
	`soal_id` bigint unsigned NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `paket_soal_lama_id` PRIMARY KEY(`id`),
	CONSTRAINT `paket_soal_lama_unq` UNIQUE(`paket_id`,`soal_id`)
);
--> statement-breakpoint
ALTER TABLE `paket_soal_lama` ADD CONSTRAINT `paket_soal_lama_paket_id_projects_id_fk` FOREIGN KEY (`paket_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;