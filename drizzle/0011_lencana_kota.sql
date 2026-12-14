CREATE TABLE `kota_badges` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`badge` enum('SAHABAT_WARGA','PEZIARAH') NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `kota_badges_id` PRIMARY KEY(`id`),
	CONSTRAINT `kota_badges_user_badge` UNIQUE(`user_id`,`badge`)
);
--> statement-breakpoint
CREATE TABLE `kota_discoveries` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`kind` enum('WARGA','TEMPAT') NOT NULL,
	`name` varchar(50) NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `kota_discoveries_id` PRIMARY KEY(`id`),
	CONSTRAINT `kota_discoveries_user_kind_name` UNIQUE(`user_id`,`kind`,`name`)
);
--> statement-breakpoint
ALTER TABLE `kota_badges` ADD CONSTRAINT `kota_badges_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `kota_discoveries` ADD CONSTRAINT `kota_discoveries_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;