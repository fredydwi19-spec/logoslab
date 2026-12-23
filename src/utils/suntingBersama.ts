// Studio Paket tahap 2 (Menulis Bersama): aturan murni untuk menyimpan soal per butir, bukan seluruh daftar sekaligus.
// Dengan begitu dua orang yang menulis soal berbeda pada saat yang sama tidak saling menimpa.
import { MAX_SOAL_PAKET, SKOR_TINGKAT } from "./simpanSoal";

export type PeranSunting = "PEMBUAT" | "REKAN";

/** Siapa yang boleh menulis isi paket di editor: Pembuat utama dan rekan paket (Pembuat Soal yang diundang). */
export function peranSunting(project: { idPembuat: number }, user: { id: number; role: string }, adalahRekan: boolean): PeranSunting | null {
  if (project.idPembuat === user.id) return "PEMBUAT";
  if (user.role === "PEMBUAT_GAME" && adalahRekan) return "REKAN";
  return null;
}

export type UbahSoal = { id: number | null; tmp: string | null; data: Record<string, unknown> };

/** Membaca isi permintaan simpan: { ubah: [{ id?, tmp?, ...isian }], hapus: [id] }. */
export function bacaSinkron(body: unknown): { ubah: UbahSoal[]; hapus: number[] } | { error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const ubahMentah = b.ubah ?? [], hapusMentah = b.hapus ?? [];
  if (!Array.isArray(ubahMentah) || !Array.isArray(hapusMentah)) return { error: "Data simpan tidak valid." };
  if (ubahMentah.length > MAX_SOAL_PAKET || hapusMentah.length > MAX_SOAL_PAKET) return { error: `Satu paket paling banyak ${MAX_SOAL_PAKET} soal.` };
  const ubah: UbahSoal[] = [];
  for (const q of ubahMentah) {
    if (!q || typeof q !== "object" || Array.isArray(q)) return { error: "Data soal tidak valid." };
    const { id, tmp, ...data } = q as Record<string, unknown>;
    const idAngka = Number(id);
    const tmpTeks = typeof tmp === "string" && /^[a-z0-9-]{1,40}$/i.test(tmp) ? tmp : null;
    if (id != null && !(Number.isInteger(idAngka) && idAngka > 0)) return { error: "Nomor soal tidak valid." };
    if (id == null && !tmpTeks) return { error: "Soal baru belum punya penanda." };
    ubah.push({ id: id == null ? null : idAngka, tmp: tmpTeks, data });
  }
  const hapus = [...new Set(hapusMentah.map(Number))];
  if (hapus.some((h) => !Number.isInteger(h) || h <= 0)) return { error: "Nomor soal yang dihapus tidak valid." };
  return { ubah, hapus };
}

/** Isian baris question_bank dari data editor (sama dengan simpan lama di src/routes/projects.ts). */
export function barisQuiz(q: Record<string, any>) {
  const tingkat = String(q.difficulty).trim().toUpperCase();
  return {
    question: String(q.question ?? "").trim(),
    optionA: String(q.optionA ?? "").trim(),
    optionB: String(q.optionB ?? "").trim(),
    optionC: String(q.optionC ?? "").trim(),
    optionD: String(q.optionD ?? "").trim(),
    correctAnswer: String(q.correctAnswer).trim().toUpperCase() as "A" | "B" | "C" | "D",
    difficulty: tingkat as "MUDAH" | "SEDANG" | "SULIT" | "BONUS",
    score: SKOR_TINGKAT[tingkat]!,
    explanation: String(q.explanation ?? ""),
  };
}

/** Isian baris game_fill_the_blank dari data editor. */
export function barisFtb(q: Record<string, any>) {
  const tingkat = String(q.difficulty).trim().toUpperCase();
  return {
    fullText: String(q.fullText ?? ""),
    answers: JSON.stringify(q.answers ?? []),
    difficulty: tingkat as "MUDAH" | "SEDANG" | "SULIT",
    score: SKOR_TINGKAT[tingkat]!,
  };
}

/**
 * Rencana penyimpanan: mana yang diperbarui, mana yang ditambah, mana yang dihapus, dan mana yang ditolak
 * karena sedang ditulis orang lain. Soal yang sudah dihapus orang lain tetapi masih diubah di sini ditambahkan
 * kembali sebagai soal baru, supaya tulisan tidak hilang.
 */
export function rencanaSinkron(
  ada: { id: number; level: number }[],
  minLevel: number,
  masukan: { ubah: UbahSoal[]; hapus: number[] },
  dipegangLain: ReadonlyMap<number, string>,
) {
  const level = new Map(ada.map((r) => [r.id, r.level]));
  const bolehUbah = (id: number) => (level.get(id) ?? 0) >= minLevel && !dipegangLain.has(id);
  const ditolak: number[] = [];
  const perbarui: UbahSoal[] = [], tambah: UbahSoal[] = [];
  for (const u of masukan.ubah) {
    if (u.id == null || !level.has(u.id)) { tambah.push(u); continue; }
    if (bolehUbah(u.id)) perbarui.push(u); else ditolak.push(u.id);
  }
  const hapus: number[] = [];
  for (const id of masukan.hapus) {
    if (!level.has(id)) continue; // sudah tidak ada
    if (bolehUbah(id)) hapus.push(id); else ditolak.push(id);
  }
  const total = ada.length - hapus.length + tambah.length;
  return { perbarui, tambah, hapus, ditolak, total };
}

/** Penanda versi daftar TTS / Word Search yang tersimpan (berubah setiap isinya berubah). */
export function versiDaftar(isi: string | null | undefined): string {
  return isi ? Bun.hash(isi).toString(36) : "kosong";
}

