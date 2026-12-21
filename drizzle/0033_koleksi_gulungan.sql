CREATE TABLE `koleksi_potongan` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`kunci` varchar(30) NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `koleksi_potongan_id` PRIMARY KEY(`id`),
	CONSTRAINT `koleksi_potongan_user_kunci` UNIQUE(`user_id`,`kunci`)
);
--> statement-breakpoint
ALTER TABLE `koleksi_potongan` ADD CONSTRAINT `koleksi_potongan_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;