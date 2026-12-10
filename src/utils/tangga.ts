// Tangga Yakub: mode main Quiz bertingkat. Fungsi bantu untuk bot lawan.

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
