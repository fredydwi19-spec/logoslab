// Studio Paket tahap 4, Penugasan Cerdas: aturan murni (tanpa database) supaya mudah dites.
// 1. Keahlian dari data: siapa yang soalnya paling sering lolos Pakar dengan sedikit revisi untuk kelompok kitab tertentu.
// 2. Jadwal mundur: dari tenggat paket dihitung batas tiap tahap (rancangan, penulisan, tinjauan Pakar, tinjauan Ketua).
// 3. Mode keroyok ("Butuh bantuan") memakai izin di src/utils/kanvas.ts.
import { bacaRujukan } from "./kanvas";

// ---------- Kelompok kitab ----------
export type KelompokKitab = "INJIL" | "KISAH" | "PAULUS" | "UMUM" | "WAHYU";
export const KELOMPOK_KITAB: { kunci: KelompokKitab; nama: string; kitab: string[] }[] = [
  { kunci: "INJIL", nama: "Injil", kitab: ["Matius", "Markus", "Lukas", "Yohanes"] },
  { kunci: "KISAH", nama: "Kisah Para Rasul", kitab: ["Kisah Para Rasul"] },
  {
    kunci: "PAULUS", nama: "Surat Paulus", kitab: ["Roma", "1 Korintus", "2 Korintus", "Galatia", "Efesus", "Filipi", "Kolose",
      "1 Tesalonika", "2 Tesalonika", "1 Timotius", "2 Timotius", "Titus", "Filemon"],
  },
  { kunci: "UMUM", nama: "Surat umum", kitab: ["Ibrani", "Yakobus", "1 Petrus", "2 Petrus", "1 Yohanes", "2 Yohanes", "3 Yohanes", "Yudas"] },
  { kunci: "WAHYU", nama: "Wahyu", kitab: ["Wahyu"] },
];
const KELOMPOK = new Map(KELOMPOK_KITAB.flatMap((k) => k.kitab.map((nama) => [nama, k.kunci] as const)));
export const namaKelompok = (k: KelompokKitab) => KELOMPOK_KITAB.find((x) => x.kunci === k)!.nama;

export function kelompokKitab(kitab: string): KelompokKitab | null {
  return KELOMPOK.get(kitab) ?? null;
}

/** Kelompok kitab yang disebut dalam teks soal (rujukan ayat di penjelasan); satu kelompok dihitung sekali. */
export function kelompokDalamTeks(teks: string | null | undefined): Set<KelompokKitab> {
  const hasil = new Set<KelompokKitab>();
  for (const r of bacaRujukan(teks)) { const k = kelompokKitab(r.kitab); if (k) hasil.add(k); }
  return hasil;
}

// ---------- Keahlian dari data ----------
/** Paket yang sudah lolos Pakar (ditinjau Ketua atau terbit): soalnya dihitung sebagai bukti keahlian penulisnya. */
export const STATUS_LOLOS = ["ACCEPTED_PAKAR", "REVIEW_KETUA", "PUBLISHED"] as const;
/** Paket yang sedang dikerjakan Pembuat utamanya (dihitung sebagai beban). */
export const STATUS_AKTIF = ["DRAFT", "REVISI_PAKAR", "REVISI_KETUA"] as const;

export type DataPaketKeahlian = { penulis: number; revisi: number; teksSoal: string[] };
export type Keahlian = { soal: number; paket: number; revisi: number };
export type CatatanKeahlian = Map<number, Map<KelompokKitab, Keahlian>>;

/**
 * Rekap per penulis dan kelompok kitab: jumlah soal (yang lolos Pakar), jumlah paket yang memuat kelompok itu,
 * dan total revisi paket-paket tersebut. Satu soal dihitung sekali per kelompok yang dirujuknya.
 */
export function rekapKeahlian(paket: DataPaketKeahlian[]): CatatanKeahlian {
  const hasil: CatatanKeahlian = new Map();
  for (const p of paket) {
    const perKelompok = new Map<KelompokKitab, number>();
    for (const t of p.teksSoal) for (const k of kelompokDalamTeks(t)) perKelompok.set(k, (perKelompok.get(k) ?? 0) + 1);
    if (!perKelompok.size) continue;
    const milik = hasil.get(p.penulis) ?? new Map<KelompokKitab, Keahlian>();
    for (const [k, soal] of perKelompok) {
      const ada = milik.get(k) ?? { soal: 0, paket: 0, revisi: 0 };
      milik.set(k, { soal: ada.soal + soal, paket: ada.paket + 1, revisi: ada.revisi + p.revisi });
    }
    hasil.set(p.penulis, milik);
  }
  return hasil;
}

/** Skor keahlian: banyak soal yang lolos, dikurangi oleh rata-rata revisi per paket (soal yang jarang direvisi lebih kuat). */
export function skorKeahlian(k: Keahlian | undefined): number {
  if (!k || !k.soal) return 0;
  const rataRevisi = k.paket ? k.revisi / k.paket : 0;
  return Math.round((k.soal / (1 + rataRevisi)) * 10) / 10;
}

export type Calon = { id: number; name: string; beban: number };
export type Saran = {
  id: number; name: string; skor: number; soal: number; rataRevisi: number | null; beban: number; alasan: string;
};

/**
 * Saran penulis untuk satu kelompok kitab: yang skornya tertinggi lebih dulu; bila sama, yang bebannya lebih ringan.
 * Bila belum ada yang punya data di kelompok ini, yang paling luang disarankan (alasan menyebut "belum ada data").
 */
export function saranPenulis(kelompok: KelompokKitab, calon: Calon[], catatan: CatatanKeahlian, maks = 3): Saran[] {
  const nama = namaKelompok(kelompok);
  const semua = calon.map((c) => {
    const k = catatan.get(c.id)?.get(kelompok);
    const skor = skorKeahlian(k);
    const rataRevisi = k && k.paket ? Math.round((k.revisi / k.paket) * 10) / 10 : null;
    const beban = c.beban === 0 ? "sedang luang" : `${c.beban} tugas aktif`;
    const alasan = skor > 0
      ? `${k!.soal} soal ${nama} lolos Pakar · rata-rata ${String(rataRevisi).replace(".", ",")} revisi per paket · ${beban}`
      : `Belum ada soal ${nama} yang lolos · ${beban}`;
    return { id: c.id, name: c.name, skor, soal: k?.soal ?? 0, rataRevisi, beban: c.beban, alasan };
  });
  semua.sort((a, b) => b.skor - a.skor || a.beban - b.beban || a.name.localeCompare(b.name, "id"));
  const berdata = semua.filter((s) => s.skor > 0);
  return (berdata.length ? berdata : semua).slice(0, maks);
}

// ---------- Jadwal mundur ----------
export type TahapJadwal = "RANCANGAN" | "PENULISAN" | "PAKAR" | "KETUA";
/** Batas tiap tahap sebagai bagian dari rentang mulai → tenggat (tahap terakhir = tenggat). */
export const BAGIAN_TAHAP: Record<TahapJadwal, number> = { RANCANGAN: 0.2, PENULISAN: 0.6, PAKAR: 0.85, KETUA: 1 };
export const LABEL_TAHAP: Record<TahapJadwal, string> = {
  RANCANGAN: "Rancangan disetujui", PENULISAN: "Soal ditulis & dikirim ke Pakar", PAKAR: "Tinjauan Pakar selesai", KETUA: "Tinjauan Ketua & terbit",
};

/** Tahap yang sedang berjalan menurut status paket (null = sudah terbit / tidak dijadwalkan). */
export function tahapSekarang(status: string, statusRancangan: string | null, pakaiKanvas: boolean): TahapJadwal | null {
  switch (status) {
    case "DRAFT": return pakaiKanvas && statusRancangan !== "DISETUJUI" ? "RANCANGAN" : "PENULISAN";
    case "REVISI_PAKAR": case "REVISI_KETUA": return "PENULISAN";
    case "REVIEW_PAKAR": return "PAKAR";
    case "ACCEPTED_PAKAR": case "REVIEW_KETUA": return "KETUA";
    default: return null;
  }
}

export type LangkahJadwal = {
  tahap: TahapJadwal; label: string; batas: Date; keadaan: "SELESAI" | "SEKARANG" | "NANTI"; terlambat: boolean;
};

/**
 * Jadwal mundur dari tenggat: batas tiap tahap = mulai + bagian × (tenggat − mulai). Tahap rancangan hanya ada bila paket
 * memakai Kanvas Rancangan. Tahap sebelum tahap sekarang dianggap selesai; terlambat = tahap sekarang melewati batasnya.
 */
export function jadwalMundur(a: {
  mulai: Date; tenggat: Date; status: string; statusRancangan: string | null; pakaiKanvas: boolean; now?: Date;
}): LangkahJadwal[] {
  const now = a.now ?? new Date();
  const rentang = Math.max(0, a.tenggat.getTime() - a.mulai.getTime());
  const urutan: TahapJadwal[] = a.pakaiKanvas ? ["RANCANGAN", "PENULISAN", "PAKAR", "KETUA"] : ["PENULISAN", "PAKAR", "KETUA"];
  const kini = tahapSekarang(a.status, a.statusRancangan, a.pakaiKanvas);
  const iKini = kini ? urutan.indexOf(kini) : urutan.length;
  return urutan.map((tahap, i) => {
    const batas = new Date(a.mulai.getTime() + Math.round(rentang * BAGIAN_TAHAP[tahap]));
    const keadaan = i < iKini ? "SELESAI" : i === iKini ? "SEKARANG" : "NANTI";
    return { tahap, label: LABEL_TAHAP[tahap], batas, keadaan, terlambat: keadaan === "SEKARANG" && now.getTime() > batas.getTime() };
  });
}

/** Siapa yang memegang tahap sekarang (untuk pengingat). Ketua = semua Ketua Tim. */
export function penanggungTahap(
  tahap: TahapJadwal,
  p: { idPembuat: number; idPakar: number | null; rekan: number[]; statusRancangan: string | null },
): { orang: number[]; ketua: boolean } {
  switch (tahap) {
    case "RANCANGAN":
      if (p.statusRancangan === "DIAJUKAN") return p.idPakar ? { orang: [p.idPakar], ketua: false } : { orang: [], ketua: true };
      return { orang: [p.idPembuat], ketua: false };
    case "PENULISAN": return { orang: [p.idPembuat, ...p.rekan], ketua: false };
    case "PAKAR": return p.idPakar ? { orang: [p.idPakar], ketua: false } : { orang: [], ketua: true };
    case "KETUA": return { orang: [], ketua: true };
  }
}
