CREATE TABLE `xp_logs` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`amount` int NOT NULL,
	`source` enum('GAME','JURNAL','DUEL','MISI','AWAL') NOT NULL,
	`label` varchar(255) NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `xp_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `xp_logs` ADD CONSTRAINT `xp_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `xp_logs_user_idx` ON `xp_logs` (`user_id`,`created_at`);--> statement-breakpoint
-- Isi awal riwayat (hanya menambah baris ke tabel baru, data lama tidak diubah):
-- 1) XP misi harian yang sudah tercatat di daily_missions
INSERT INTO `xp_logs` (`user_id`, `amount`, `source`, `label`, `created_at`)
SELECT `user_id`, `xp`, 'MISI', IF(`mission_key` = 'BONUS', 'Bonus semua misi harian', 'Misi harian Kota Logos'), `completed_at`
FROM `daily_missions` WHERE `xp` > 0 AND `completed_at` IS NOT NULL;--> statement-breakpoint
-- 2) Sisa XP setiap pemain (dari sebelum riwayat dicatat) menjadi satu baris AWAL, supaya jumlah riwayat = total XP
INSERT INTO `xp_logs` (`user_id`, `amount`, `source`, `label`)
SELECT u.`id`, u.`total_xp` - COALESCE(m.`xp`, 0), 'AWAL', 'XP sebelum riwayat dicatat'
FROM `users` u LEFT JOIN (SELECT `user_id`, SUM(`xp`) AS `xp` FROM `daily_missions` GROUP BY `user_id`) m ON m.`user_id` = u.`id`
WHERE u.`total_xp` - COALESCE(m.`xp`, 0) > 0;
