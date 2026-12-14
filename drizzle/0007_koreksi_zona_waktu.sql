-- Koreksi zona waktu (sekali jalan). Mulai versi ini aplikasi memakai sambungan database UTC.
-- Kolom yang dulu diisi aplikasi dengan new Date() tersimpan bergeser sebesar selisih zona waktu server MySQL
-- (misalnya +08:00 = 480 menit). Kolom itu digeser kembali. Selisih dihitung otomatis dari sambungan migrasi
-- (zona waktu bawaan server): server yang sudah UTC tidak berubah apa pun (selisih 0).
-- Kolom yang diisi MySQL sendiri (DEFAULT now(), ON UPDATE, NOW()) sudah benar dan tidak diubah.
-- chat_mutes.created_at dan chat_reports.created_at tidak digeser: isinya campuran dan tidak dipakai untuk perhitungan.
UPDATE `projects` SET `deadline` = `deadline` + INTERVAL TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), NOW()) MINUTE, `updated_at` = `updated_at` WHERE `deadline` IS NOT NULL;--> statement-breakpoint
UPDATE `verification_tokens` SET `expires_at` = `expires_at` + INTERVAL TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), NOW()) MINUTE;--> statement-breakpoint
UPDATE `chat_reports` SET `reviewed_at` = `reviewed_at` + INTERVAL TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), NOW()) MINUTE WHERE `reviewed_at` IS NOT NULL;--> statement-breakpoint
UPDATE `chat_mutes` SET `until` = `until` + INTERVAL TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), NOW()) MINUTE WHERE `until` IS NOT NULL;--> statement-breakpoint
UPDATE `chat_mutes` SET `lifted_at` = `lifted_at` + INTERVAL TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), NOW()) MINUTE WHERE `lifted_at` IS NOT NULL;
