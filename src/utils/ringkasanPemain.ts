// Bantuan kotak pribadi pemain di halaman depan (tanpa database, supaya mudah dites).

// Gedung Kota yang hasil permainannya tersimpan. `ke` = jenis pintu di /public/js/kota-logos.js; tautan /kota?ke=<ke>
// mengantar pemain ke pintu gedung itu. Nama harus sama dengan GEDUNG_KOTA (src/utils/gedungKota.ts).
export const GEDUNG_TERCATAT = {
  GERBANG: "Penjaga Gerbang",
  TEMBOK: "Tembok Nehemia",
  ALIM: "Lingkaran Ahli Taurat",
  LANTAI: "Gulungan Rusak",
  DUEL: "Arena Duel",
} as const;
export type KunciGedung = keyof typeof GEDUNG_TERCATAT;
export const KUNCI_GEDUNG = Object.keys(GEDUNG_TERCATAT) as KunciGedung[];

export type GedungTerakhir = { ke: KunciGedung; nama: string; waktu: Date };

// Gedung yang paling akhir dimainkan dari waktu terakhir tiap gedung (null = belum pernah).
export function pilihGedungTerakhir(waktu: Partial<Record<KunciGedung, Date | null | undefined>>): GedungTerakhir | null {
  let hasil: GedungTerakhir | null = null;
  for (const ke of KUNCI_GEDUNG) {
    const w = waktu[ke];
    if (w && (!hasil || w.getTime() > hasil.waktu.getTime())) hasil = { ke, nama: GEDUNG_TERCATAT[ke], waktu: w };
  }
  return hasil;
}

// "baru saja", "5 menit lalu", "3 jam lalu", "kemarin", "4 hari lalu", "2 minggu lalu", "3 bulan lalu"
export function waktuLalu(waktu: Date, sekarang = new Date()): string {
  const menit = Math.floor((sekarang.getTime() - waktu.getTime()) / 60000);
  if (menit < 1) return "baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari === 1) return "kemarin";
  if (hari < 14) return `${hari} hari lalu`;
  if (hari < 60) return `${Math.floor(hari / 7)} minggu lalu`;
  return `${Math.floor(hari / 30)} bulan lalu`;
}
