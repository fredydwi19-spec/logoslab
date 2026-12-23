// Studio Paket tahap 1, Kanvas Rancangan: aturan murni (tanpa database) supaya mudah dites.
// Alur rancangan: DRAF → DIAJUKAN → DISETUJUI / PERLU_DIUBAH. Struktur (cabang dan slot) disusun Pembuat utama atau Ketua
// selama DRAF/PERLU_DIUBAH; Pakar atau Ketua meninjau; setelah DISETUJUI, Pembuat utama dan rekan mengambil slot dan
// menulis draf soalnya. Alur resmi paket (Draf → Pakar → Ketua → Terbit) tidak berubah.

/** 27 kitab Perjanjian Baru dan jumlah pasalnya (urutan Alkitab TB). */
export const KITAB_PB: { nama: string; pasal: number }[] = [
  { nama: "Matius", pasal: 28 }, { nama: "Markus", pasal: 16 }, { nama: "Lukas", pasal: 24 }, { nama: "Yohanes", pasal: 21 },
  { nama: "Kisah Para Rasul", pasal: 28 }, { nama: "Roma", pasal: 16 }, { nama: "1 Korintus", pasal: 16 }, { nama: "2 Korintus", pasal: 13 },
  { nama: "Galatia", pasal: 6 }, { nama: "Efesus", pasal: 6 }, { nama: "Filipi", pasal: 4 }, { nama: "Kolose", pasal: 4 },
  { nama: "1 Tesalonika", pasal: 5 }, { nama: "2 Tesalonika", pasal: 3 }, { nama: "1 Timotius", pasal: 6 }, { nama: "2 Timotius", pasal: 4 },
  { nama: "Titus", pasal: 3 }, { nama: "Filemon", pasal: 1 }, { nama: "Ibrani", pasal: 13 }, { nama: "Yakobus", pasal: 5 },
  { nama: "1 Petrus", pasal: 5 }, { nama: "2 Petrus", pasal: 3 }, { nama: "1 Yohanes", pasal: 5 }, { nama: "2 Yohanes", pasal: 1 },
  { nama: "3 Yohanes", pasal: 1 }, { nama: "Yudas", pasal: 1 }, { nama: "Wahyu", pasal: 22 },
];
const PASAL = new Map(KITAB_PB.map((k) => [k.nama, k.pasal]));

// Nama kitab terpanjang dicoba dulu ("1 Yohanes" sebelum "Yohanes"); kitab bernomor tidak boleh didahului angka lain
const POLA_RUJUKAN = new RegExp(
  "(?<![0-9A-Za-z])(" + [...KITAB_PB].sort((a, b) => b.nama.length - a.nama.length).map((k) => k.nama.replace(/ /g, "\\s+")).join("|") + ")\\s+(\\d{1,3})(?=\\s*[:,;.)\\s]|$)",
  "g",
);

/** Semua rujukan (kitab + pasal) dalam sebuah teks, mis. penjelasan soal "(Lukas 1:26-31)". Pasal di luar jangkauan diabaikan. */
export function bacaRujukan(teks: string | null | undefined): { kitab: string; pasal: number }[] {
  if (!teks) return [];
  const hasil: { kitab: string; pasal: number }[] = [];
  for (const m of teks.matchAll(POLA_RUJUKAN)) {
    const kitab = m[1]!.replace(/\s+/g, " ");
    const pasal = Number(m[2]);
    if (pasal >= 1 && pasal <= (PASAL.get(kitab) ?? 0)) hasil.push({ kitab, pasal });
  }
  return hasil;
}

/** Tingkat soal yang bisa dipilih untuk slot, mengikuti bentuk soal paket. */
export function tingkatUntuk(gameType: string | null | undefined): string[] {
  return gameType === "QUIZ" ? ["MUDAH", "SEDANG", "SULIT", "BONUS"] : ["MUDAH", "SEDANG", "SULIT"];
}

const teks = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

export type CabangInput = { kitab: string; pasalAwal: number; pasalAkhir: number; judul: string };
export function bacaCabang(body: unknown): { data: CabangInput } | { error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const kitab = teks(b.kitab), judul = teks(b.judul);
  const max = PASAL.get(kitab);
  if (!max) return { error: "Pilih kitab Perjanjian Baru." };
  const pasalAwal = Number(b.pasalAwal), pasalAkhir = Number(b.pasalAkhir ?? b.pasalAwal);
  if (!Number.isInteger(pasalAwal) || pasalAwal < 1 || pasalAwal > max) return { error: `Pasal awal harus 1 sampai ${max}.` };
  if (!Number.isInteger(pasalAkhir) || pasalAkhir < pasalAwal || pasalAkhir > max) return { error: `Pasal akhir harus ${pasalAwal} sampai ${max}.` };
  if (judul.length < 3 || judul.length > 120) return { error: "Judul bagian harus 3 sampai 120 huruf." };
  return { data: { kitab, pasalAwal, pasalAkhir, judul } };
}

export function bacaSlot(body: unknown, gameType: string | null | undefined): { data: { tingkat: string; fokus: string } } | { error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const tingkat = teks(b.tingkat).toUpperCase(), fokus = teks(b.fokus);
  if (!tingkatUntuk(gameType).includes(tingkat)) return { error: "Pilih tingkat soal." };
  if (fokus.length < 3 || fokus.length > 200) return { error: "Fokus soal harus 3 sampai 200 huruf, mis. \"tokoh: Ananias\"." };
  return { data: { tingkat, fokus } };
}

export function bacaDraf(body: unknown): { data: { drafSoal: string; drafJawaban: string | null; drafRujukan: string | null } } | { error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const drafSoal = String(b.drafSoal ?? "").trim().replace(/\r\n/g, "\n");
  const drafJawaban = teks(b.drafJawaban), drafRujukan = teks(b.drafRujukan);
  if (drafSoal.length < 5 || drafSoal.length > 2000) return { error: "Draf soal harus 5 sampai 2000 huruf." };
  if (drafJawaban.length > 255) return { error: "Jawaban paling banyak 255 huruf." };
  if (drafRujukan.length > 80) return { error: "Rujukan ayat paling banyak 80 huruf." };
  return { data: { drafSoal, drafJawaban: drafJawaban || null, drafRujukan: drafRujukan || null } };
}

export type PeranKanvas = "KETUA" | "PEMBUAT" | "PAKAR" | "REKAN" | "RELAWAN";
export type StatusRancangan = "DRAF" | "DIAJUKAN" | "DISETUJUI" | "PERLU_DIUBAH";

/**
 * Peran seseorang di kanvas sebuah paket (null = tidak boleh membuka). RELAWAN = Pembuat Soal di luar tim yang boleh
 * melihat kanvas dan mengambil slot kosong karena Ketua menekan "Butuh bantuan" (mode keroyok, tahap 42).
 */
export function peranKanvas(project: { idPembuat: number; idPakar: number | null }, user: { id: number; role: string }, rekan: ReadonlySet<number>, butuhBantuan = false): PeranKanvas | null {
  if (user.role === "KETUA_TIM") return "KETUA";
  if (project.idPembuat === user.id) return "PEMBUAT";
  if (project.idPakar === user.id) return "PAKAR";
  if (user.role === "PEMBUAT_GAME" && rekan.has(user.id)) return "REKAN";
  if (user.role === "PEMBUAT_GAME" && butuhBantuan) return "RELAWAN";
  return null;
}

/** Apa saja yang boleh dilakukan sebuah peran pada status rancangan tertentu. */
export function izinKanvas(peran: PeranKanvas | null, status: StatusRancangan, butuhBantuan = false) {
  const penyusun = peran === "KETUA" || peran === "PEMBUAT";
  const disusun = status === "DRAF" || status === "PERLU_DIUBAH";
  return {
    ubahStruktur: penyusun && disusun,
    ajukan: penyusun && disusun,
    tinjau: (peran === "PAKAR" || peran === "KETUA") && status === "DIAJUKAN",
    bukaLagi: penyusun && status === "DISETUJUI",
    ambilSlot: (peran === "PEMBUAT" || peran === "REKAN" || (peran === "RELAWAN" && butuhBantuan)) && status === "DISETUJUI",
    tandaiDimasukkan: peran === "PEMBUAT",
    undangRekan: penyusun,
    aturBantuan: peran === "KETUA" && status === "DISETUJUI",
    lihatKeahlian: penyusun,
  };
}

export const LABEL_STATUS_RANCANGAN: Record<StatusRancangan, string> = {
  DRAF: "Sedang disusun", DIAJUKAN: "Menunggu persetujuan", DISETUJUI: "Disetujui · siap ditulis", PERLU_DIUBAH: "Perlu diubah",
};
