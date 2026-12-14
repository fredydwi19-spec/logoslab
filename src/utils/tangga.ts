// Menara Pantau (dulu Tangga Yakub): mode main Quiz bertingkat. Di setiap lantai ada 4 pintu;
// hanya pintu jawaban benar yang menuju tangga ke lantai atas, tiga lainnya menuju jurang.

// Peluang tiap bot memilih jawaban benar (9 bot, dari yang paling pintar sampai yang sering keliru)
export const BOT_ACCURACY = [0.85, 0.78, 0.72, 0.66, 0.6, 0.55, 0.5, 0.45, 0.4] as const;

// Nama bot diambil dari tokoh Alkitab supaya terasa sesuai tema
export const BOT_NAMES = ["Daniel", "Rut", "Yusuf", "Ester", "Samuel", "Debora", "Gideon", "Miriam", "Natan"] as const;

const LETTERS = ["A", "B", "C", "D"] as const;

// Huruf pilihan tiap bot untuk satu soal (huruf tampil). Bot yang "benar" memilih jawaban benar,
// sisanya memilih salah satu jawaban salah secara acak.
export function planBots(correctLetter: string, random: () => number = Math.random): string[] {
  const wrong = LETTERS.filter(l => l !== correctLetter);
  return BOT_ACCURACY.map(accuracy => random() < accuracy ? correctLetter : wrong[Math.floor(random() * wrong.length)]!);
}

// ---------- Menara Pantau bersama ----------
export const QUESTION_SECONDS = 15;   // waktu memilih pintu
export const MAX_TOWER = 10;
export const ROOM_SIZE = 10;          // kursi di ruang bersama; yang kosong diisi bot saat mulai
export const START_LIVES = 3;
export const DOORS = LETTERS;         // empat pintu menara: A, B, C, D

// Pilihan pintu yang sah (huruf A–D)
export function isDoor(value: unknown): value is string {
  return typeof value === "string" && (DOORS as readonly string[]).includes(value);
}

// Kode ruang 5 huruf/angka tanpa huruf yang mirip (O/0, I/1, L)
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function roomCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < 5; i++) code += CODE_CHARS[Math.floor(random() * CODE_CHARS.length)];
  return code;
}
export function isRoomCode(value: unknown): value is string {
  return typeof value === "string" && /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$/.test(value);
}

export type TanggaSeat = { id: string; floor: number; lives: number; correct: number; answer?: string };

// Hasil satu ronde: yang memilih pintu benar naik satu lantai, yang salah/tidak memilih jatuh dan kehilangan satu nyawa.
// Pemain yang nyawanya sudah habis tidak berubah. Mengubah seat langsung dan mengembalikan daftar yang benar.
export function scoreRound(seats: TanggaSeat[], correctLetter: string): string[] {
  const winners: string[] = [];
  seats.forEach((s) => {
    if (s.lives <= 0) return;
    if (s.answer && s.answer === correctLetter) { s.floor++; s.correct++; winners.push(s.id); }
    else s.lives--;
  });
  return winners;
}

// Permainan selesai jika ada yang sampai puncak, semua manusia kehabisan nyawa, atau soal habis
export function gameOver(seats: (TanggaSeat & { bot: boolean })[], tower: number, questionsLeft: number): boolean {
  return seats.some((s) => s.floor >= tower) || !seats.some((s) => !s.bot && s.lives > 0) || questionsLeft <= 0;
}
