CREATE TABLE `acara_lencana` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`acara_id` bigint unsigned NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `acara_lencana_id` PRIMARY KEY(`id`),
	CONSTRAINT `acara_lencana_acara_user` UNIQUE(`acara_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `acara_mingguan` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`nama` varchar(80) NOT NULL,
	`tema` varchar(160) NOT NULL,
	`kebutuhan` varchar(500),
	`minggu` varchar(10) NOT NULL,
	`kota` varchar(20),
	`gedung` varchar(30) NOT NULL,
	`paket` text,
	`dibuat_oleh` bigint unsigned,
	`created_at` timestamp DEFAULT (now()),
	`updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `acara_mingguan_id` PRIMARY KEY(`id`),
	CONSTRAINT `acara_mingguan_minggu` UNIQUE(`minggu`)
);
--> statement-breakpoint
CREATE TABLE `acara_selesai` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`acara_id` bigint unsigned NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`paket_id` bigint unsigned NOT NULL,
	`xp` int NOT NULL DEFAULT 0,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `acara_selesai_id` PRIMARY KEY(`id`),
	CONSTRAINT `acara_selesai_acara_user_paket` UNIQUE(`acara_id`,`user_id`,`paket_id`)
);
--> statement-breakpoint
ALTER TABLE `acara_lencana` ADD CONSTRAINT `acara_lencana_acara_id_acara_mingguan_id_fk` FOREIGN KEY (`acara_id`) REFERENCES `acara_mingguan`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `acara_lencana` ADD CONSTRAINT `acara_lencana_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `acara_mingguan` ADD CONSTRAINT `acara_mingguan_dibuat_oleh_users_id_fk` FOREIGN KEY (`dibuat_oleh`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `acara_selesai` ADD CONSTRAINT `acara_selesai_acara_id_acara_mingguan_id_fk` FOREIGN KEY (`acara_id`) REFERENCES `acara_mingguan`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `acara_selesai` ADD CONSTRAINT `acara_selesai_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `acara_selesai_user_idx` ON `acara_selesai` (`user_id`);