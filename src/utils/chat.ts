// Aturan obrolan singkat di Kota Logos dan ruang Tangga Yakub (dipakai server; daftar pesan cepat juga dikirim ke halaman).
// Pesan hanya disimpan di memori server dan selalu ditampilkan sebagai teks (textContent / x-text / kanvas), bukan HTML.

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
