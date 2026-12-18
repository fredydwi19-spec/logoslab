// Aturan obrolan singkat di Logos World dan ruang Menara Pantau (dipakai server; daftar pesan cepat juga dikirim ke halaman).
// Pesan hanya disimpan di memori server dan selalu ditampilkan sebagai teks (textContent / x-text / kanvas), bukan HTML.
import { createHmac, randomBytes } from "node:crypto";

export const CHAT_MAX_LENGTH = 120;      // huruf per pesan
export const CHAT_MIN_GAP_MS = 1200;     // jeda minimal antar pesan dari satu pemain
export const CHAT_WINDOW_MS = 15_000;    // dalam 15 detik ...
export const CHAT_WINDOW_MAX = 5;        // ... paling banyak 5 pesan
export const CHAT_HISTORY = 20;          // pesan terakhir yang dikirim ke pemain yang baru datang

// Pesan cepat: satu ketukan, berguna di HP dan saat tangan sedang memegang kendali permainan
export const CHAT_QUICK = ["Halo semua!", "Ayo mulai!", "Semangat!", "Hampir saja!", "Selamat!", "Tuhan memberkati"];

// Kata kasar yang disensor (bentuk dasar: huruf kecil, huruf ganda diringkas).
// "anjing" dan "babi" sengaja tidak dimasukkan karena dipakai dalam kisah Alkitab.
const BLOCKED_WORDS = new Set([
  "kontol", "memek", "ngentot", "entot", "ngewe", "jembut", "pepek", "puki", "pantek", "lonte", "perek",
  "bangsat", "bajingan", "brengsek", "keparat", "goblok", "goblog", "tolol", "idiot", "bego", "kampret",
  "jancok", "jancuk", "asu", "tai", "taik",
  "fuck", "fucking", "fucker", "shit", "bitch", "asshole", "bastard", "pussy", "dick",
]);

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };

// Bentuk dasar sebuah kata: "G0BL0KKK" -> "goblok"
function baseForm(word: string) {
  return word.toLowerCase().replace(/[013457@$]/g, (ch) => LEET[ch]!).replace(/(.)\1+/g, "$1");
}

export function maskBadWords(text: string) {
  return text.replace(/[\p{L}\p{N}@$]+/gu, (word) => (BLOCKED_WORDS.has(baseForm(word)) ? "*".repeat(word.length) : word));
}

// Rapikan pesan dari pemain. Hasil null = pesan kosong (tidak dikirim).
export function cleanChat(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let text = raw
    .normalize("NFKC")
    // karakter kendali dan karakter tak terlihat (termasuk pembalik arah teks) diganti spasi
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u2069\uFEFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  text = Array.from(text).slice(0, CHAT_MAX_LENGTH).join("");
  // Tautan tidak boleh dibagikan (mencegah spam dan situs palsu)
  text = text
    .replace(/(?:https?:\/\/|www\.)\S+/gi, "[tautan]")
    .replace(/\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|id|io|xyz|me|co|ly|gg|site|online|info|biz|app|link)\b(?:\/\S*)?/gi, "[tautan]");
  return maskBadWords(text);
}

// Batas kecepatan: times = waktu kirim pesan-pesan sebelumnya (diubah langsung). true = boleh kirim.
export function chatAllowed(times: number[], now: number) {
  while (times.length && now - times[0]! > CHAT_WINDOW_MS) times.shift();
  const last = times[times.length - 1];
  if (last !== undefined && now - last < CHAT_MIN_GAP_MS) return false;
  if (times.length >= CHAT_WINDOW_MAX) return false;
  times.push(now);
  return true;
}

// ---------- Laporkan & sembunyikan pemain ----------
export const REPORT_REASONS = { KASAR: "Kata kasar / tidak sopan", SPAM: "Mengganggu / spam", LAINNYA: "Lainnya" } as const;
export type ReportReason = keyof typeof REPORT_REASONS;
export const REPORT_WINDOW_MS = 10 * 60 * 1000; // dalam 10 menit ...
export const REPORT_WINDOW_MAX = 5;              // ... satu pemain paling banyak mengirim 5 laporan

export function cleanReason(value: unknown): ReportReason {
  return value === "KASAR" || value === "SPAM" ? value : "LAINNYA";
}

// Kode tetap untuk satu akun di obrolan (dipakai halaman untuk menyembunyikan pemain).
// Tidak membuka id akun asli karena dibuat dengan HMAC dari kunci rahasia server.
export function chatUserKey(userId: number, secret = process.env.JWT_SECRET || "") {
  return createHmac("sha256", secret).update("chat-user:" + userId).digest("base64url").slice(0, 12);
}

// Id acak untuk setiap pesan, supaya laporan menunjuk pesan yang disimpan server (bukan isi kiriman pelapor)
export function newMessageId() {
  return randomBytes(6).toString("base64url");
}

export function reportAllowed(times: number[], now: number) {
  while (times.length && now - times[0]! > REPORT_WINDOW_MS) times.shift();
  if (times.length >= REPORT_WINDOW_MAX) return false;
  times.push(now);
  return true;
}

// ---------- Larangan mengobrol (fungsi murni; penyimpanan di src/utils/chatMute.ts) ----------
export const MUTE_OPTIONS = [
  { days: 1, label: "1 hari" },
  { days: 7, label: "7 hari" },
  { days: 0, label: "Selamanya" },
] as const;

export type MuteState = { until: number | null }; // until: waktu berakhir (ms), null = selamanya

// Masih berlaku?
export function muteActive(mute: MuteState | null | undefined, now = Date.now()) {
  return !!mute && (mute.until === null || mute.until > now);
}

// Kalimat untuk pemain/Ketua, misalnya "sampai 15 Des 2026 pukul 18.30" atau "tanpa batas waktu"
export function muteText(mute: MuteState) {
  if (mute.until === null) return "tanpa batas waktu";
  const d = new Date(mute.until);
  return "sampai " + d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) + " pukul " +
    d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

// Hitung waktu berakhir dari pilihan hari (0 = selamanya)
export function muteUntil(days: number, now = Date.now()): number | null {
  return days > 0 ? now + days * 24 * 60 * 60 * 1000 : null;
}

// Dari dua larangan, mana yang berakhir paling lama (null = selamanya)
export function longerMute(a: MuteState, b: MuteState): MuteState {
  if (a.until === null) return a;
  if (b.until === null) return b;
  return a.until >= b.until ? a : b;
}

