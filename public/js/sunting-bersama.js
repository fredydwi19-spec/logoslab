// Studio Paket tahap 2 (Menulis Bersama): logika penggabungan di editor paket.
// Dipakai editor di browser (PembuatGameDashboard) dan dites oleh bun (src/__tests__/suntingBersama.test.ts).
// Prinsip: setiap soal punya nomor (id) dari server; editor hanya mengirim soal yang berubah. Perubahan orang lain
// dimasukkan ke editor kecuali soal yang sedang kamu ubah dan belum tersimpan (milikmu tidak pernah ditimpa).

const ISIAN = {
  QUIZ: ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'difficulty', 'explanation'],
  FILL_THE_BLANK: ['fullText', 'answers', 'difficulty'],
};

/** Isi soal saja (tanpa nomor, level, skor) untuk dibandingkan dan dikirim. */
export function isiSoal(gameType, q) {
  const hasil = {};
  for (const k of ISIAN[gameType] || []) hasil[k] = q[k] === undefined ? (k === 'answers' ? [] : '') : q[k];
  return hasil;
}

/** Jejak isi soal: teks pembanding untuk tahu apakah soal berubah. */
export function jejak(gameType, q) {
  return JSON.stringify(isiSoal(gameType, q));
}

/** Penanda sementara untuk soal baru yang belum punya nomor dari server. */
export function tmpBaru() {
  return 'baru-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

/** Apakah soal ini berubah (atau baru) dibanding yang terakhir tersimpan. */
export function soalBerubah(gameType, q, tersinkron) {
  if (!q.id) return true;
  return tersinkron[q.id] !== jejak(gameType, q);
}

/** Yang perlu dikirim ke server: soal baru/berubah dan nomor soal yang dihapus. */
export function hitungPerubahan(gameType, lokal, tersinkron, terhapus) {
  const ubah = [];
  for (const q of lokal) {
    if (!q.id && !q._tmp) q._tmp = tmpBaru();
    if (soalBerubah(gameType, q, tersinkron)) ubah.push({ ...(q.id ? { id: q.id } : { tmp: q._tmp }), ...isiSoal(gameType, q) });
  }
  return { ubah, hapus: [...terhapus] };
}

/** Catat nomor dari server untuk soal baru (idBaru: penanda → nomor). Soal yang ditambahkan ulang memakai penanda "id-<lama>". */
export function pasangNomor(lokal, idBaru) {
  for (const q of lokal) {
    const kunci = q.id ? 'id-' + q.id : q._tmp;
    if (kunci && idBaru[kunci]) { q.id = idBaru[kunci]; delete q._tmp; }
  }
}

/**
 * Gabungkan daftar soal terbaru dari server ke editor.
 * - soal yang tidak kamu ubah: diganti versi server (isi diperbarui di objek yang sama),
 * - soal yang sedang kamu ubah (belum tersimpan): tetap milikmu,
 * - soal baru dari orang lain: ditambahkan; soal yang dihapus orang lain: dibuang bila tidak sedang kamu ubah,
 * - soal barumu yang belum tersimpan: tetap di akhir.
 * Mengembalikan { soal, tersinkron } baru.
 */
export function gabungSoal(gameType, lokal, server, tersinkron, terhapus) {
  const lokalPerId = new Map(lokal.filter((q) => q.id).map((q) => [q.id, q]));
  const hasil = [];
  const tersinkronBaru = {};
  const adaDiServer = new Set();
  for (const s of server) {
    adaDiServer.add(s.id);
    tersinkronBaru[s.id] = jejak(gameType, s);
    if (terhapus.has(s.id)) continue; // kamu baru menghapusnya, belum terkirim
    const q = lokalPerId.get(s.id);
    if (!q) { hasil.push({ ...s }); continue; }
    if (!soalBerubah(gameType, q, tersinkron)) Object.assign(q, s);
    hasil.push(q);
  }
  for (const q of lokal) {
    if (q.id && !adaDiServer.has(q.id) && soalBerubah(gameType, q, tersinkron)) hasil.push(q); // dihapus orang lain saat kamu mengubahnya
    else if (!q.id) hasil.push(q);
  }
  return { soal: hasil, tersinkron: tersinkronBaru };
}

/** TTS / Word Search: gabungkan daftar orang lain dengan daftarmu. Kunci = jawaban/kata; isianmu menang. */
export function gabungDaftar(punyaLain, punyaSendiri, kunci) {
  const sendiri = new Set(punyaSendiri.map((x) => String(kunci(x) || '').toUpperCase()).filter(Boolean));
  return [...punyaSendiri, ...punyaLain.filter((x) => kunci(x) && !sendiri.has(String(kunci(x)).toUpperCase()))];
}
