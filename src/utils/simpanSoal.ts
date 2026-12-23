// Penyimpanan soal Quiz / Fill the Blank dari editor: isian yang tidak dikenal ditolak sebelum soal lama dihapus.
// Tingkat Quiz: Mudah/Sedang/Sulit/Bonus (gerbang Domba/Lembah/Air/Timur); FTB: Mudah/Sedang/Sulit (batu 1/2/3 di Tembok Nehemia).
export const SKOR_TINGKAT: Record<string, number> = { MUDAH: 10, SEDANG: 20, SULIT: 50, BONUS: 30 };
export const MAX_SOAL_PAKET = 200;
export function soalSimpanError(gameType: string | null, list: any[]): string | null {
  if (list.length > MAX_SOAL_PAKET) return `Satu paket paling banyak ${MAX_SOAL_PAKET} soal.`;
  const tingkatBoleh = gameType === "QUIZ" ? ["MUDAH", "SEDANG", "SULIT", "BONUS"] : ["MUDAH", "SEDANG", "SULIT"];
  for (const [i, q] of list.entries()) {
    const no = `Soal ${i + 1}`;
    if (!q || typeof q !== "object") return `${no}: data tidak valid.`;
    const tingkat = String(q.difficulty ?? "").trim().toUpperCase();
    if (!tingkatBoleh.includes(tingkat)) return `${no}: tingkat "${String(q.difficulty ?? "")}" tidak dikenal. Pilih ${tingkatBoleh.map(t => t[0] + t.slice(1).toLowerCase()).join(", ")}.`;
    if (gameType === "QUIZ") {
      if (!["A", "B", "C", "D"].includes(String(q.correctAnswer ?? "").trim().toUpperCase())) return `${no}: jawaban benar harus A, B, C, atau D.`;
      for (const k of ["optionA", "optionB", "optionC", "optionD"]) {
        if (String(q[k] ?? "").trim().length > 255) return `${no}: pilihan jawaban terlalu panjang (paling banyak 255 huruf).`;
      }
    }
    if (gameType === "FILL_THE_BLANK" && q.answers !== undefined && !Array.isArray(q.answers)) return `${no}: daftar kata rumpang tidak valid.`;
  }
  return null;
}
