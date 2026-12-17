// Paket awal (tahap 8): Paket Soal yang berisi soal Bank lama (tabel paket_soal_lama).
// Saat paket awal terbit, isi paket dicocokkan dengan soal lama asalnya supaya soal yang sama tidak masuk Bank dua kali.

export const normTeks = (s: string) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
/** Kalimat Fill the Blank tanpa kurung siku, sebagai kunci pencocokan (Bank memakai [kata], editor tidak) */
export const kunciFtb = (s: string) => normTeks(String(s ?? "").replace(/[\[\]]/g, ""));

export type HasilCocok<T> = {
  perbarui: { id: number; nilai: T }[]; // soal lama yang masih ada di paket: diganti isinya di tempat (id tetap)
  tambah: T[];                          // soal baru dari paket (tidak ada pasangannya di soal lama)
  hapus: number[];                      // soal lama yang dikeluarkan dari paket: keluar dari Bank
};

/**
 * Mencocokkan isi paket dengan soal lama asalnya lewat kunci (mis. teks pertanyaan atau jawaban TTS).
 * Setiap soal lama dipakai paling banyak sekali; urutan isi paket dipertahankan.
 */
export function cocokkanSoalLama<T>(baru: T[], lama: { id: number; kunci: string }[], kunci: (x: T) => string): HasilCocok<T> {
  const sisa = new Map<string, number[]>();
  for (const l of lama) sisa.set(l.kunci, [...(sisa.get(l.kunci) ?? []), l.id]);
  const hasil: HasilCocok<T> = { perbarui: [], tambah: [], hapus: [] };
  for (const nilai of baru) {
    const id = sisa.get(kunci(nilai))?.shift();
    if (id === undefined) hasil.tambah.push(nilai);
    else hasil.perbarui.push({ id, nilai });
  }
  for (const ids of sisa.values()) hasil.hapus.push(...ids);
  return hasil;
}
