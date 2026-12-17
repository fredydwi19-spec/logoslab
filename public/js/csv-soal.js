// Impor dan template CSV soal Paket Soal (editor Quiz dan Fill the Blank). Dipakai browser dan dites di server.
// Format CSV standar: kolom dipisah koma (atau titik koma, seperti Excel berbahasa Indonesia), teks yang berisi
// koma/titik koma/tanda kutip/baris baru diapit tanda kutip ganda, dan tanda kutip di dalamnya ditulis dua kali ("").

/** Pemisah kolom: titik koma bila baris pertama (di luar kutipan) memakai titik koma dan tidak memakai koma. */
function tebakPemisah(text) {
  let kutip = false, koma = 0, titikKoma = 0;
  for (const ch of text) {
    if (ch === '"') kutip = !kutip;
    else if (!kutip && (ch === '\n' || ch === '\r')) break;
    else if (!kutip && ch === ',') koma++;
    else if (!kutip && ch === ';') titikKoma++;
  }
  return titikKoma > koma ? ';' : ',';
}

/** Membaca teks CSV menjadi baris-baris berisi kolom (string). Baris kosong dilewati. */
export function bacaCsv(text) {
  const src = String(text ?? '').replace(/^﻿/, '');
  const pemisah = tebakPemisah(src);
  const rows = [];
  let row = [], cell = '', kutip = false;
  const tutupBaris = () => { row.push(cell); if (row.some((c) => c.trim())) rows.push(row); row = []; cell = ''; };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (kutip) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') kutip = false;
      else cell += ch;
    } else if (ch === '"' && !cell.trim()) { cell = ''; kutip = true; }
    else if (ch === pemisah) { row.push(cell); cell = ''; }
    else if (ch === '\r' && src[i + 1] === '\n') { /* CRLF: ditutup oleh \n */ }
    else if (ch === '\n' || ch === '\r') tutupBaris();
    else cell += ch;
  }
  if (cell !== '' || row.length) tutupBaris();
  return rows;
}

/** Satu sel CSV: diapit tanda kutip bila perlu. */
const sel = (v) => {
  const s = String(v ?? '');
  return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
/** Menyusun CSV (koma, CRLF, diawali BOM supaya huruf terbaca benar di Excel). */
export function tulisCsv(rows) {
  return '﻿' + rows.map((r) => r.map(sel).join(',')).join('\r\n') + '\r\n';
}

const KOLOM = {
  QUIZ: ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'difficulty', 'explanation'],
  FILL_THE_BLANK: ['fullText', 'word1', 'explanation1', 'word2', 'explanation2', 'word3', 'explanation3', 'difficulty'],
};
const CONTOH = {
  QUIZ: ['Siapa yang berkata, "Lihatlah Anak domba Allah"?', 'Yohanes Pembaptis', 'Petrus', 'Andreas', 'Yakobus', 'A', 'MUDAH', 'Lihat Yohanes 1:29.'],
  FILL_THE_BLANK: ['Pada mulanya adalah Firman; Firman itu bersama-sama dengan Allah.', 'Firman', 'Lihat Yohanes 1:1.', '', '', '', '', 'MUDAH'],
};

/** Isi file template CSV untuk satu bentuk soal (baris judul kolom + satu contoh). */
export function templateCsv(gameType) {
  const kolom = KOLOM[gameType];
  return kolom ? tulisCsv([kolom, CONTOH[gameType]]) : '';
}

/**
 * Mengubah isi file CSV menjadi soal editor. Kolom dicocokkan dari judul kolom di baris pertama (huruf besar/kecil
 * diabaikan, urutan bebas); bila judul tidak dikenal, kolom dibaca menurut urutan template.
 * Mengembalikan { soal, dilewati: [{ baris, alasan }] }; baris = nomor baris data (mulai 1, tanpa judul).
 */
export function soalDariCsv(gameType, text) {
  const kolom = KOLOM[gameType];
  const hasil = { soal: [], dilewati: [] };
  if (!kolom) return hasil;
  const rows = bacaCsv(text);
  if (!rows.length) return hasil;
  const judul = rows[0].map((h) => h.trim().toLowerCase());
  const kenal = judul.includes(kolom[0].toLowerCase());
  const posisi = Object.fromEntries(kolom.map((k, i) => [k, kenal ? judul.indexOf(k.toLowerCase()) : i]));
  const ambil = (r, k) => (posisi[k] >= 0 ? String(r[posisi[k]] ?? '').trim() : '');
  rows.slice(1).forEach((r, i) => {
    const baris = i + 1;
    if (gameType === 'QUIZ') {
      const question = ambil(r, 'question');
      if (!question) return hasil.dilewati.push({ baris, alasan: 'pertanyaan kosong' });
      hasil.soal.push({
        question, optionA: ambil(r, 'optionA'), optionB: ambil(r, 'optionB'), optionC: ambil(r, 'optionC'), optionD: ambil(r, 'optionD'),
        correctAnswer: (ambil(r, 'correctAnswer') || 'A').toUpperCase(), difficulty: (ambil(r, 'difficulty') || 'MUDAH').toUpperCase(),
        explanation: ambil(r, 'explanation'), level: 1,
      });
    } else {
      const fullText = ambil(r, 'fullText');
      if (!fullText) return hasil.dilewati.push({ baris, alasan: 'kalimat kosong' });
      const answers = [1, 2, 3].map((n) => ({ word: ambil(r, 'word' + n), explanation: ambil(r, 'explanation' + n) })).filter((a) => a.word);
      hasil.soal.push({ fullText, answers, difficulty: (ambil(r, 'difficulty') || 'MUDAH').toUpperCase(), level: 1 });
    }
  });
  return hasil;
}
