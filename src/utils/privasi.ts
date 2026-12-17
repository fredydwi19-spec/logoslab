// Aturan privasi & data pribadi (UU No. 27 Tahun 2022; tahap 13, 18 Des 2026).
// Dipakai halaman Kebijakan Privasi, unduh data pemain, dan hapus akun pemain.
import { APP_TIME_ZONE } from "./timezone";

// Kalimat yang wajib diketik pemain untuk menghapus akunnya (mencegah salah klik)
export const KONFIRMASI_HAPUS = "HAPUS AKUN";

// Tabel yang berisi data seorang pemain: [nama tabel, kolom pemilik]. Nama tabel di sini tetap (bukan dari input pengguna).
// Dipakai untuk unduh data (kecuali yang ditandai rahasia) dan hapus akun.
export const DATA_PEMAIN: { tabel: string; kolom: string; unduh: boolean }[] = [
  { tabel: "user_journals", kolom: "user_id", unduh: true },
  { tabel: "xp_logs", kolom: "user_id", unduh: true },
  { tabel: "daily_missions", kolom: "user_id", unduh: true },
  { tabel: "kota_game_results", kolom: "user_id", unduh: true },
  { tabel: "gerbang_attempts", kolom: "user_id", unduh: true },
  { tabel: "tembok_rounds", kolom: "user_id", unduh: true },
  { tabel: "jawaban_soal", kolom: "user_id", unduh: true },
  { tabel: "level_attempts", kolom: "user_id", unduh: true },
  { tabel: "user_scores", kolom: "user_id", unduh: true },
  { tabel: "quiz_duels", kolom: "challenger_id", unduh: true },
  { tabel: "quiz_duels", kolom: "opponent_id", unduh: true },
  { tabel: "kamus_kata", kolom: "user_id", unduh: true },
  { tabel: "kota_badges", kolom: "user_id", unduh: true },
  { tabel: "kota_discoveries", kolom: "user_id", unduh: true },
  { tabel: "achievements", kolom: "user_id", unduh: true },
  { tabel: "weekly_champions", kolom: "user_id", unduh: true },
  { tabel: "materi_read_progress", kolom: "user_id", unduh: true },
  { tabel: "masukan", kolom: "user_id", unduh: true },
  { tabel: "notifications", kolom: "user_id", unduh: true },
  { tabel: "chat_reports", kolom: "reporter_id", unduh: true },
  { tabel: "chat_mutes", kolom: "user_id", unduh: true },
  // Tabel lama (mungkin tidak ada di semua database; dilewati bila tidak ada)
  { tabel: "game_play_logs", kolom: "user_id", unduh: true },
  { tabel: "student_learning_logs", kolom: "user_id", unduh: true },
  { tabel: "user_badges", kolom: "user_id", unduh: true },
  { tabel: "user_game_history", kolom: "user_id", unduh: true },
  { tabel: "user_material_history", kolom: "user_id", unduh: true },
  // Tidak ikut diunduh: laporan tentang pemain ini (berisi data pelapor) dan token verifikasi (rahasia)
  { tabel: "chat_reports", kolom: "reported_user_id", unduh: false },
  { tabel: "verification_tokens", kolom: "user_id", unduh: false },
  { tabel: "password_reset_tokens", kolom: "user_id", unduh: false },
];

// Kolom yang hanya terisi untuk akun tim (karya dan tinjauan). Akun yang punya data di sini tidak bisa dihapus sendiri,
// karena paket soal, materi, dan riwayat review tim harus tetap utuh; hapus lewat Ketua Tim.
export const DATA_TIM: { tabel: string; kolom: string }[] = [
  { tabel: "projects", kolom: "id_pembuat" },
  { tabel: "projects", kolom: "id_pakar" },
  { tabel: "reviews_history", kolom: "reviewer_id" },
  { tabel: "project_chats", kolom: "sender_id" },
  { tabel: "bank_soal_quiz", kolom: "created_by" },
  { tabel: "bank_soal_quiz", kolom: "reviewed_by" },
  { tabel: "bank_soal_ftb", kolom: "created_by" },
  { tabel: "bank_soal_ftb", kolom: "reviewed_by" },
  { tabel: "bank_soal_tts", kolom: "created_by" },
  { tabel: "bank_soal_tts", kolom: "reviewed_by" },
  { tabel: "bank_soal_word_search", kolom: "created_by" },
  { tabel: "bank_soal_word_search", kolom: "reviewed_by" },
  { tabel: "masukan", kolom: "reviewed_by" },
  { tabel: "chat_mutes", kolom: "muted_by" },
  { tabel: "chat_mutes", kolom: "lifted_by" },
  { tabel: "chat_reports", kolom: "reviewed_by" },
];

// Kolom akun yang boleh ikut diunduh (tanpa password, id Google, dan kolom internal)
export const KOLOM_PROFIL_UNDUH = ["id", "name", "username", "email", "role", "isVerified", "avatarUrl", "profilePicture", "totalXp", "currentStreak", "lastActiveAt", "createdAt", "privacyAcceptedAt"] as const;

export type HasilPeriksaHapus = { ok: true } | { ok: false; error: string };

// Periksa isian formulir hapus akun. Password wajib bila akun punya password (akun Google tidak punya).
export function periksaPermintaanHapus(body: unknown, punyaPassword: boolean): HasilPeriksaHapus {
  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const konfirmasi = typeof data.konfirmasi === "string" ? data.konfirmasi.trim().toUpperCase() : "";
  if (konfirmasi !== KONFIRMASI_HAPUS) return { ok: false, error: `Ketik ${KONFIRMASI_HAPUS} untuk mengonfirmasi.` };
  if (punyaPassword && (typeof data.password !== "string" || data.password.length === 0)) {
    return { ok: false, error: "Masukkan password akunmu." };
  }
  return { ok: true };
}

// Nama file unduhan memakai tanggal di zona aplikasi (bawaan WITA), misalnya "data-logoslab-2026-12-18.json"
export function namaFileUnduhan(tanggal: Date): string {
  return `data-logoslab-${tanggal.toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE })}.json`;
}
