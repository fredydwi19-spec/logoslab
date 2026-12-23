// Studio Paket tahap 2: Menulis Bersama di editor paket.
// Kehadiran (siapa sedang membuka editor dan soal mana yang sedang ia tulis) dan nomor versi isi paket disimpan di
// memori server saja: data ini berumur beberapa detik, jadi tidak perlu tabel. Server dijalankan sebagai satu proses.
// Bila server dimulai ulang, versi berganti (dimulai dari waktu mulai) sehingga semua editor memuat ulang isi paket.

/** Kehadiran dianggap hilang bila tidak ada kabar selama ini (editor mengirim kabar tiap 3 detik). */
export const HADIR_MS = 10_000;

type Hadir = { id: number; name: string; fokus: number | null; sejak: number; at: number };
const hadirPaket = new Map<number, Map<number, Hadir>>();
const versiPaket = new Map<number, { versi: number; oleh: string | null }>();
const AWAL = Date.now();

function bersihkan(projectId: number, now = Date.now()) {
  const m = hadirPaket.get(projectId);
  if (!m) return;
  for (const [id, h] of m) if (now - h.at > HADIR_MS) m.delete(id);
  if (!m.size) hadirPaket.delete(projectId);
}

/** Catat bahwa pengguna sedang di editor paket (fokus = id soal yang sedang ditulis, atau null). */
export function catatHadir(projectId: number, user: { id: number; name: string }, fokus: number | null) {
  bersihkan(projectId);
  let m = hadirPaket.get(projectId);
  if (!m) hadirPaket.set(projectId, (m = new Map()));
  const now = Date.now();
  const f = Number.isInteger(fokus) && fokus! > 0 ? fokus : null;
  const lama = m.get(user.id);
  // sejak = kapan mulai memegang soal ini (dipakai bila dua orang memegang soal yang sama: yang lebih dulu menang)
  m.set(user.id, { id: user.id, name: user.name, fokus: f, sejak: lama && lama.fokus === f ? lama.sejak : now, at: now });
}

export function keluarEditor(projectId: number, userId: number) {
  hadirPaket.get(projectId)?.delete(userId);
}

/** Semua yang sedang di editor paket, termasuk diri sendiri. */
export function daftarHadir(projectId: number): { id: number; name: string; fokus: number | null; sejak: number }[] {
  bersihkan(projectId);
  return [...(hadirPaket.get(projectId)?.values() ?? [])].map(({ id, name, fokus, sejak }) => ({ id, name, fokus, sejak }));
}

/** Soal yang sedang ditulis orang lain (selain userId): id soal → nama penulis. Bila userId memegang soal yang sama lebih dulu, soal itu miliknya. */
export function soalDipegangLain(projectId: number, userId: number): Map<number, string> {
  const semua = daftarHadir(projectId);
  const saya = semua.find((h) => h.id === userId);
  const hasil = new Map<number, string>();
  for (const h of semua) {
    if (h.id === userId || !h.fokus) continue;
    if (saya?.fokus === h.fokus && saya.sejak <= h.sejak) continue;
    hasil.set(h.fokus, h.name);
  }
  return hasil;
}

export function versiIsi(projectId: number) {
  return versiPaket.get(projectId) ?? { versi: AWAL, oleh: null };
}

/** Naikkan versi setiap kali isi paket disimpan, supaya editor lain tahu harus memuat perubahan. */
export function naikkanVersi(projectId: number, oleh: string) {
  const v = Math.max(Date.now(), versiIsi(projectId).versi + 1);
  versiPaket.set(projectId, { versi: v, oleh });
  return v;
}

/** Untuk tes. */
export function _resetSuntingBersama() { hadirPaket.clear(); versiPaket.clear(); }
