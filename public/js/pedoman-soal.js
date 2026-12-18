// Pedoman dan pengecekan soal Paket Soal per bentuk soal. Dipakai bersama oleh editor (browser) dan server
// (saat Pembuat Soal mengirim paket ke Pakar), supaya aturannya selalu sama.
// - galat (errors): harus diperbaiki sebelum paket bisa dikirim.
// - saran (tips): tidak menghalangi pengiriman; Pakar yang menilai.

// Batas yang menjaga soal tetap enak dimainkan di gedung Logos World
export const PEDOMAN_BATAS = {
  QUIZ: { question: 200, option: 80 },          // Penjaga Gerbang memakai batas waktu: soal dan pilihan harus ringkas
  FILL_THE_BLANK: { text: 200, maxBlanks: 3 },  // Tembok Nehemia: kalimat pendek, 1-3 kata rumpang
  CROSSWORD: { clue: 120, minLetters: 3, maxLetters: 12, minItems: 3, maxItems: 20 }, // Lingkaran Ahli Taurat
  WORD_SEARCH: { minLetters: 3, maxLetters: 12, minItems: 8, maxItems: 12 },          // Gulungan Rusak
};

// Teks pedoman yang ditampilkan di editor
export const PEDOMAN = {
  QUIZ: [
    'Pertanyaan ringkas (paling panjang 200 huruf), karena di Penjaga Gerbang ada batas waktu menjawab.',
    'Empat pilihan jawaban terisi, tidak ada yang kembar, masing-masing paling panjang 80 huruf.',
    'Hanya satu jawaban yang benar; pilihan lain masuk akal tetapi jelas salah menurut Alkitab.',
    'Penjelasan wajib diisi dan sebaiknya menyebut rujukan ayat, mis. "Lihat Matius 3:13-17."',
    'Tingkat menentukan gerbang ujian di Penjaga Gerbang: Mudah = Gerbang Domba, Sedang = Gerbang Lembah, Sulit = Gerbang Air, Bonus (paling sulit) = Gerbang Timur.',
    'Paket bisa dimainkan per tema (Latihan tema, Menara Pantau, Arena Duel) bila berisi minimal 3 soal; satu ronde penuh memakai 10 soal.',
  ],
  FILL_THE_BLANK: [
    'Satu kalimat pendek (paling panjang 200 huruf), sebaiknya kutipan atau ringkasan ayat.',
    'Kata rumpang 1-3 kata. Setiap kata rumpang satu kata saja, huruf saja, dan muncul utuh di kalimat.',
    'Pakai ejaan Alkitab Terjemahan Baru supaya jawaban pemain bisa dicocokkan persis.',
    'Setiap kata rumpang wajib punya penjelasan, sebaiknya dengan rujukan ayat.',
    'Tingkat menentukan ronde di Tembok Nehemia dan jumlah batu per jawaban benar: Mudah 1, Sedang 2, Sulit 3.',
    'Paket bisa dimainkan per tema bila berisi minimal 3 soal; satu ronde penuh memakai 10 soal.',
  ],
  CROSSWORD: [
    'Satu paket berisi 3-20 soal baru.',
    'Jawaban satu kata, huruf saja, 3-12 huruf, tidak ada jawaban yang kembar.',
    'Petunjuk ringkas (paling panjang 120 huruf); para ahli Taurat di Lingkaran Ahli Taurat membacakannya.',
    'Penjelasan wajib diisi (tampil di Kamus Kata pemain) dan sebaiknya menyebut rujukan ayat.',
    'Satu paket = satu teka-teki dengan satu tingkat. Di Lingkaran Ahli Taurat paket dimainkan sebagai satu diskusi per tema; kata rahasia diambil dari Bank Soal.',
  ],
  WORD_SEARCH: [
    'Satu paket = satu tema (judul paket), berisi 8-12 kata.',
    'Kata huruf saja, 3-12 huruf, tidak ada yang kembar.',
    'Penjelasan setiap kata wajib diisi; di Gulungan Rusak penjelasan ini menjadi baris gulungan yang dipulihkan.',
    'Penjelasan sebaiknya menyebut rujukan ayat, mis. "Efesus 6:14".',
    'Deskripsi paket (diisi Ketua) tampil sebagai keterangan tema di Gulungan Rusak.',
  ],
};

// Rujukan ayat: nama kitab (boleh diawali angka 1-3, boleh beberapa kata) lalu pasal:ayat, mis. "1 Korintus 13:4"
const AYAT = /(^|[^A-Za-z])([1-3]\s?)?[A-Z][a-z]+(\s[A-Za-z][a-z]+)*\s\d+\s?:\s?\d+/;
export const hasAyat = (text) => AYAT.test(String(text ?? ''));

const str = (v) => String(v ?? '').trim();
const lettersOnly = (v) => /^[A-Za-z]+$/.test(v);

// Kata rumpang harus muncul utuh di kalimat (bukan bagian kata lain); kurung siku [..] boleh dipakai
function containsWord(text, word) {
  const t = text.toLowerCase().replace(/[\[\]]/g, ''), w = word.toLowerCase();
  let i = t.indexOf(w);
  while (i !== -1) {
    const before = t[i - 1], after = t[i + w.length];
    if (!(before && /[a-z]/.test(before)) && !(after && /[a-z]/.test(after))) return true;
    i = t.indexOf(w, i + 1);
  }
  return false;
}

// Gedung memakai paket per tema bila berisi minimal 3 soal (PAKET_MIN); satu ronde penuh = 10 soal
export const PAKET_MIN_SOAL = 3;
export const RONDE_PENUH = 10;
function jumlahSoalTip(n, tip) {
  if (n > 0 && n < PAKET_MIN_SOAL) tip(0, `Paket baru berisi ${n} soal. Di gedung Kota, paket per tema baru bisa dimainkan bila berisi minimal ${PAKET_MIN_SOAL} soal.`);
  else if (n >= PAKET_MIN_SOAL && n < RONDE_PENUH) tip(0, `Paket berisi ${n} soal. Satu ronde penuh di gedung memakai ${RONDE_PENUH} soal, jadi ronde per tema paket ini lebih pendek.`);
}

/**
 * Memeriksa isi satu paket.
 * items: QUIZ {question, optionA-D, correctAnswer, explanation}; FILL_THE_BLANK {fullText, answers:[{word, explanation}]};
 * CROSSWORD {clue, answer, explanation}; WORD_SEARCH {word, explanation}.
 * Mengembalikan { errors: [{ no, text }], tips: [{ no, text }] }; no = nomor soal/kata (mulai 1), 0 = seluruh paket.
 */
export function checkPaket(gameType, items) {
  const errors = [], tips = [];
  const err = (no, text) => errors.push({ no, text });
  const tip = (no, text) => tips.push({ no, text });
  const list = Array.isArray(items) ? items : [];
  const B = PEDOMAN_BATAS[gameType];
  if (!B) return { errors: [{ no: 0, text: 'Bentuk soal tidak dikenal.' }], tips };

  if (gameType === 'QUIZ' || gameType === 'FILL_THE_BLANK') jumlahSoalTip(list.length, tip);

  if (gameType === 'QUIZ') {
    if (!list.length) err(0, 'Paket belum berisi soal.');
    list.forEach((q, i) => {
      const no = i + 1, question = str(q?.question), opts = ['A', 'B', 'C', 'D'].map((k) => str(q?.['option' + k]));
      if (!question) err(no, 'Pertanyaan belum diisi.');
      else if (question.length > B.question) err(no, `Pertanyaan terlalu panjang (${question.length} huruf, paling banyak ${B.question}).`);
      if (opts.some((o) => !o)) err(no, 'Keempat pilihan jawaban harus diisi.');
      else {
        if (new Set(opts.map((o) => o.toLowerCase())).size < 4) err(no, 'Ada pilihan jawaban yang kembar.');
        if (opts.some((o) => o.length > B.option)) err(no, `Pilihan jawaban paling panjang ${B.option} huruf.`);
      }
      if (!['A', 'B', 'C', 'D'].includes(str(q?.correctAnswer).toUpperCase())) err(no, 'Pilih jawaban yang benar (A-D).');
      const ex = str(q?.explanation);
      if (!ex) err(no, 'Penjelasan belum diisi.');
      else if (!hasAyat(ex)) tip(no, 'Penjelasan belum menyebut rujukan ayat.');
    });
  }

  if (gameType === 'FILL_THE_BLANK') {
    if (!list.length) err(0, 'Paket belum berisi soal.');
    list.forEach((q, i) => {
      const no = i + 1, text = str(q?.fullText), answers = Array.isArray(q?.answers) ? q.answers : [];
      if (!text) { err(no, 'Kalimat belum diisi.'); return; }
      if (text.length > B.text) err(no, `Kalimat terlalu panjang (${text.length} huruf, paling banyak ${B.text}).`);
      if (!answers.length) err(no, 'Belum ada kata rumpang. Sorot kata lalu tekan tombol rumpang.');
      if (answers.length > B.maxBlanks) err(no, `Kata rumpang paling banyak ${B.maxBlanks}.`);
      answers.forEach((a) => {
        const word = str(a?.word);
        if (!word) { err(no, 'Ada kata rumpang yang kosong.'); return; }
        if (/\s/.test(word)) err(no, `Kata rumpang "${word}" harus satu kata.`);
        else if (/[0-9]/.test(word)) err(no, `Kata rumpang "${word}" tidak boleh berisi angka.`);
        else if (!containsWord(text, word)) err(no, `Kata rumpang "${word}" tidak muncul utuh di kalimat.`);
        const ex = str(a?.explanation);
        if (!ex) err(no, `Kata rumpang "${word}" belum punya penjelasan.`);
        else if (!hasAyat(ex)) tip(no, `Penjelasan "${word}" belum menyebut rujukan ayat.`);
      });
    });
  }

  if (gameType === 'CROSSWORD') {
    const filled = list.filter((it) => str(it?.clue) || str(it?.answer) || str(it?.explanation));
    if (filled.length < B.minItems || filled.length > B.maxItems) err(0, `Paket TTS harus berisi ${B.minItems}-${B.maxItems} soal (sekarang ${filled.length}).`);
    const seen = new Set();
    filled.forEach((it, i) => {
      const no = i + 1, clue = str(it?.clue), answer = str(it?.answer).replace(/\s+/g, '').toUpperCase();
      const at = (text) => (answer ? text.replace(/\.$/, ` (${answer}).`) : text); // sebut jawabannya supaya mudah dicari
      if (!clue) err(no, at('Petunjuk belum diisi.'));
      else if (clue.length > B.clue) err(no, at(`Petunjuk terlalu panjang (${clue.length} huruf, paling banyak ${B.clue}).`));
      if (!lettersOnly(answer)) err(no, 'Jawaban harus satu kata, huruf saja.');
      else if (answer.length < B.minLetters || answer.length > B.maxLetters) err(no, `Jawaban harus ${B.minLetters}-${B.maxLetters} huruf.`);
      else if (seen.has(answer)) err(no, `Jawaban ${answer} ditulis dua kali.`);
      seen.add(answer);
      const ex = str(it?.explanation);
      if (!ex) err(no, at('Penjelasan belum diisi.'));
      else if (!hasAyat(ex)) tip(no, at('Penjelasan belum menyebut rujukan ayat.'));
    });
  }

  if (gameType === 'WORD_SEARCH') {
    const filled = list.filter((w) => str(w?.word) || str(w?.explanation));
    if (filled.length < B.minItems || filled.length > B.maxItems) err(0, `Paket Word Search harus berisi ${B.minItems}-${B.maxItems} kata (sekarang ${filled.length}).`);
    const seen = new Set();
    filled.forEach((w, i) => {
      const no = i + 1, word = str(w?.word).replace(/\s+/g, '').toUpperCase();
      if (!lettersOnly(word)) err(no, 'Kata harus huruf saja.');
      else if (word.length < B.minLetters || word.length > B.maxLetters) err(no, `Kata harus ${B.minLetters}-${B.maxLetters} huruf.`);
      else if (seen.has(word)) err(no, `Kata ${word} ditulis dua kali.`);
      seen.add(word);
      const ex = str(w?.explanation);
      const at = (text) => (word ? text.replace(/\.$/, ` (${word}).`) : text);
      if (!ex) err(no, at('Penjelasan belum diisi.'));
      else if (!hasAyat(ex)) tip(no, at('Penjelasan belum menyebut rujukan ayat.'));
    });
  }

  return { errors, tips };
}

// Ringkasan satu baris per masalah, mis. "Soal 3: Penjelasan belum diisi."
export function describeIssue(gameType, issue) {
  if (!issue.no) return issue.text;
  return (gameType === 'WORD_SEARCH' ? 'Kata ' : 'Soal ') + issue.no + ': ' + issue.text;
}
