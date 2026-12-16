// Penyusun grid otomatis untuk Word Search dan Teka-Teki Silang (TTS).
// Dipakai di browser (pratinjau di editor) dan di server (saat menyimpan), jadi hasilnya selalu sama:
// urutan acak memakai angka acak "berbenih" dari isi kata, bukan Math.random.

/** Huruf kapital A-Z saja: "Pondok Daun" -> "PONDOKDAUN". */
export const cleanAnswer = (raw) => String(raw ?? '').toUpperCase().replace(/[^A-Z]/g, '');

function seedFrom(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Angka acak berbenih (mulberry32): benih sama -> urutan angka sama
function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

// ---------------------------------------------------------------- Word Search

/** Arah kata per tingkat: Easy mendatar & menurun, Medium + terbalik, Hard + diagonal. */
export const WS_DIRECTIONS = {
  EASY: [[0, 1], [1, 0]],
  MEDIUM: [[0, 1], [1, 0], [0, -1], [-1, 0]],
  HARD: [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]],
};
/** Ukuran grid terkecil per tingkat; membesar sendiri bila kata terpanjang lebih panjang. */
export const WS_BASE_SIZE = { EASY: 10, MEDIUM: 12, HARD: 15 };
const WS_MAX_SIZE = 20;

/**
 * Menyusun grid Word Search dari daftar kata.
 * @param {string[]} rawWords kata-kata (akan dirapikan ke A-Z)
 * @param {'EASY'|'MEDIUM'|'HARD'} difficulty
 * @returns {{ gridSize: number, gridData: string[][] } | { error: string }}
 */
export function buildWordSearchGrid(rawWords, difficulty) {
  const words = rawWords.map(cleanAnswer).filter(Boolean);
  if (!words.length) return { error: 'Belum ada kata.' };
  const directions = WS_DIRECTIONS[difficulty] || WS_DIRECTIONS.EASY;
  const longest = Math.max(...words.map(w => w.length));
  const rand = randomFrom(seedFrom(difficulty + '|' + [...words].sort().join(',')));
  const ordered = [...words].sort((a, b) => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0));

  for (let size = Math.max(WS_BASE_SIZE[difficulty] || 10, longest); size <= WS_MAX_SIZE; size++) {
    for (let attempt = 0; attempt < 25; attempt++) {
      const grid = Array.from({ length: size }, () => Array(size).fill(''));
      const ok = ordered.every(word => {
        // Kumpulkan semua posisi yang muat, lalu pilih satu secara acak
        const spots = [];
        for (const [dr, dc] of directions) {
          for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
              const endR = r + dr * (word.length - 1), endC = c + dc * (word.length - 1);
              if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;
              let fits = true;
              for (let i = 0; i < word.length && fits; i++) {
                const cell = grid[r + dr * i][c + dc * i];
                if (cell && cell !== word[i]) fits = false;
              }
              if (fits) spots.push([r, c, dr, dc]);
            }
          }
        }
        if (!spots.length) return false;
        const [r, c, dr, dc] = pick(rand, spots);
        for (let i = 0; i < word.length; i++) grid[r + dr * i][c + dc * i] = word[i];
        return true;
      });
      if (!ok) continue;
      const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      for (const row of grid) for (let c = 0; c < size; c++) if (!row[c]) row[c] = ABC[Math.floor(rand() * 26)];
      return { gridSize: size, gridData: grid };
    }
  }
  return { error: 'Kata-kata tidak muat di grid. Kurangi jumlah kata atau pakai kata yang lebih pendek.' };
}

// ---------------------------------------------------------------- Teka-Teki Silang

const CW_CANVAS = 41;

/**
 * Menyusun Teka-Teki Silang dari daftar soal. Setiap jawaban harus bersilangan dengan jawaban lain.
 * @param {{ clue: string, answer: string, explanation?: string }[]} items
 * @returns {{ gridSize: number, gridData: {letter: string, isBlack: boolean, number: number|null}[][],
 *            clues: {number: number, direction: 'ACROSS'|'DOWN', clue: string, answer: string, startRow: number, startCol: number, explanation: string}[],
 *            unplaced: string[] }}
 */
export function buildCrossword(items) {
  const list = items
    .map(it => ({ clue: String(it.clue ?? '').trim(), answer: cleanAnswer(it.answer), explanation: String(it.explanation ?? '').trim() }))
    .filter(it => it.answer.length >= 2)
    // Urutkan dulu supaya hasil hanya bergantung pada isi soal, bukan urutan ketiknya
    .sort((a, b) => (a.answer < b.answer ? -1 : a.answer > b.answer ? 1 : 0));
  if (!list.length) return { gridSize: 0, gridData: [], clues: [], unplaced: [] };
  const rand = randomFrom(seedFrom(list.map(it => it.answer).join(',')));

  let best = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    // Percobaan pertama: dari yang terpanjang; berikutnya diacak sedikit supaya ada pilihan susunan lain
    // (kunci acak dibuat dulu, baru diurutkan: pembanding acak di dalam sort memberi hasil beda antar-browser)
    const keyed = list.map((item, i) => ({ item, i, key: item.answer.length + (attempt ? (rand() - 0.5) * 6 : 0) }));
    const order = keyed.sort((a, b) => b.key - a.key || a.i - b.i).map(k => k.item);
    const result = layoutCrossword(order, rand);
    const score = result.placed.length * 10000 - result.area;
    if (!best || score > best.score) best = { ...result, score };
    if (best.placed.length === list.length && attempt >= 12) break;
  }
  return finishCrossword(best, list);
}

function layoutCrossword(order, rand) {
  const N = CW_CANVAS;
  const cells = Array.from({ length: N }, () => Array.from({ length: N }, () => ({ letter: '', across: false, down: false })));
  const placed = [];
  const at = (r, c) => (r >= 0 && r < N && c >= 0 && c < N ? cells[r][c] : null);
  const empty = (r, c) => { const cell = at(r, c); return !cell || !cell.letter; };

  const put = (item, r, c, dir) => {
    const [dr, dc] = dir === 'ACROSS' ? [0, 1] : [1, 0];
    for (let i = 0; i < item.answer.length; i++) {
      const cell = cells[r + dr * i][c + dc * i];
      cell.letter = item.answer[i];
      if (dir === 'ACROSS') cell.across = true; else cell.down = true;
    }
    placed.push({ item, row: r, col: c, dir });
  };

  // Aturan TTS: kata tidak boleh menempel sejajar dengan kata lain; hanya boleh bersilangan
  const fit = (word, r, c, dir) => {
    const [dr, dc] = dir === 'ACROSS' ? [0, 1] : [1, 0];
    const endR = r + dr * (word.length - 1), endC = c + dc * (word.length - 1);
    if (!at(r, c) || !at(endR, endC)) return -1;
    if (!empty(r - dr, c - dc) || !empty(endR + dr, endC + dc)) return -1;
    let crossings = 0;
    for (let i = 0; i < word.length; i++) {
      const rr = r + dr * i, cc = c + dc * i;
      const cell = cells[rr][cc];
      if (cell.letter) {
        if (cell.letter !== word[i] || (dir === 'ACROSS' ? cell.across : cell.down)) return -1;
        crossings++;
      } else if (dir === 'ACROSS' ? (!empty(rr - 1, cc) || !empty(rr + 1, cc)) : (!empty(rr, cc - 1) || !empty(rr, cc + 1))) {
        return -1;
      }
    }
    return crossings;
  };

  const bounds = () => {
    let r0 = N, r1 = -1, c0 = N, c1 = -1;
    for (const p of placed) {
      const len = p.item.answer.length;
      r0 = Math.min(r0, p.row); c0 = Math.min(c0, p.col);
      r1 = Math.max(r1, p.dir === 'DOWN' ? p.row + len - 1 : p.row);
      c1 = Math.max(c1, p.dir === 'ACROSS' ? p.col + len - 1 : p.col);
    }
    return { r0, r1, c0, c1 };
  };

  const tryPlace = (item) => {
    const word = item.answer;
    const { r0, r1, c0, c1 } = bounds();
    let bestSpots = [], bestScore = -Infinity;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!cells[r][c].letter) continue;
        for (let i = 0; i < word.length; i++) {
          if (word[i] !== cells[r][c].letter) continue;
          for (const dir of ['ACROSS', 'DOWN']) {
            const sr = dir === 'ACROSS' ? r : r - i, sc = dir === 'ACROSS' ? c - i : c;
            const crossings = fit(word, sr, sc, dir);
            if (crossings < 1) continue;
            const er = dir === 'DOWN' ? sr + word.length - 1 : sr, ec = dir === 'ACROSS' ? sc + word.length - 1 : sc;
            const h = Math.max(r1, er) - Math.min(r0, sr) + 1, w = Math.max(c1, ec) - Math.min(c0, sc) + 1;
            // Utamakan banyak persilangan dan grid yang tetap ringkas & mendekati persegi
            const score = crossings * 40 - Math.max(h, w) * 6 - h * w * 0.2;
            if (score > bestScore + 0.001) { bestScore = score; bestSpots = [[sr, sc, dir]]; }
            else if (Math.abs(score - bestScore) <= 0.001) bestSpots.push([sr, sc, dir]);
          }
        }
      }
    }
    if (!bestSpots.length) return false;
    const [sr, sc, dir] = pick(rand, bestSpots);
    put(item, sr, sc, dir);
    return true;
  };

  const first = order[0];
  put(first, Math.floor(N / 2), Math.floor((N - first.answer.length) / 2), 'ACROSS');
  let waiting = order.slice(1);
  // Kata yang belum bisa ditempel dicoba lagi setelah kata lain masuk
  for (let round = 0; round < 3 && waiting.length; round++) waiting = waiting.filter(item => !tryPlace(item));

  const { r0, r1, c0, c1 } = bounds();
  const size = Math.max(r1 - r0 + 1, c1 - c0 + 1);
  return { placed, unplacedItems: waiting, bounds: { r0, c0 }, size, area: size * size };
}

function finishCrossword(layout, list) {
  const { placed, size, bounds: { r0, c0 } } = layout;
  const gridData = Array.from({ length: size }, () => Array.from({ length: size }, () => ({ letter: '', isBlack: true, number: null })));
  const starts = new Map();
  for (const p of placed) {
    const r = p.row - r0, c = p.col - c0;
    const [dr, dc] = p.dir === 'ACROSS' ? [0, 1] : [1, 0];
    for (let i = 0; i < p.item.answer.length; i++) {
      const cell = gridData[r + dr * i][c + dc * i];
      cell.letter = p.item.answer[i];
      cell.isBlack = false;
    }
    starts.set(r * size + c, true);
    p.r = r; p.c = c;
  }
  // Nomor dibagikan dari kiri atas ke kanan bawah, seperti TTS di koran
  let next = 1;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (starts.has(r * size + c)) gridData[r][c].number = next++;
  const clues = placed
    .map(p => ({
      number: gridData[p.r][p.c].number, direction: p.dir, clue: p.item.clue, answer: p.item.answer,
      startRow: p.r, startCol: p.c, explanation: p.item.explanation,
    }))
    .sort((a, b) => (a.direction === b.direction ? a.number - b.number : a.direction === 'ACROSS' ? -1 : 1));
  const placedAnswers = new Set(placed.map(p => p.item.answer));
  return { gridSize: size, gridData, clues, unplaced: list.filter(it => !placedAnswers.has(it.answer)).map(it => it.answer) };
}
