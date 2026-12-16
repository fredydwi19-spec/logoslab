// Mengisi Bank Soal Quiz (400 soal), Fill the Blank (200 soal), TTS (200 soal), dan Word Search (21 tema)
// dengan soal pengetahuan isi Alkitab Perjanjian Baru.
//
// Cara pakai (dari folder proyek):
//   bun run db:isi-bank-soal              → hanya menambah soal yang belum ada (soal lama tetap)
//   bun run db:isi-bank-soal --ganti      → HAPUS semua soal Quiz, FTB, TTS, dan Word Search di bank, lalu isi dengan soal baru
//   bun run db:isi-bank-soal --ganti-tts  → HAPUS soal TTS saja lalu isi ulang; bank lain hanya ditambah yang belum ada
//   bun run db:isi-bank-soal --cek        → hanya memeriksa data soal, tidak menyentuh database
import { quizPbMudah } from "./quizPbMudah";
import { quizPbSedang } from "./quizPbSedang";
import { quizPbSulit } from "./quizPbSulit";
import { quizPbBonus } from "./quizPbBonus";
import { ftbPbMudah, ftbPbSedang, ftbPbSulit } from "./ftbPb";
import { ttsPbMudah, ttsPbSedang, ttsPbSulit } from "./ttsPb";
import { wordSearchPbMudah, wordSearchPbSedang, wordSearchPbSulit } from "./wordSearchPb";
import { checkWordSearchTheme, type WordSearchWord } from "../../utils/wordSearchBank";

/** [pertanyaan, jawaban benar, pengecoh 1, pengecoh 2, pengecoh 3, pembahasan] */
export type QuizSeed = readonly [string, string, string, string, string, string];
/** [teks dengan [kata] rumpang, pembahasan kata ke-1, pembahasan kata ke-2, ...] */
export type FtbSeed = readonly [string, ...string[]];
/** [petunjuk, JAWABAN satu kata huruf A-Z, rujukan ayat] */
export type TtsSeed = readonly [string, string, string];
/** Satu tema Word Search: kata ditulis [KATA, penjelasan + ayat] */
export type WordSearchSeed = { theme: string; description: string; words: (readonly [string, string])[] };

type QuizLevel = "MUDAH" | "SEDANG" | "SULIT" | "BONUS";
type FtbLevel = "MUDAH" | "SEDANG" | "SULIT";

const quizGroups: { level: QuizLevel; items: QuizSeed[]; target: number }[] = [
  { level: "MUDAH", items: quizPbMudah, target: 100 },
  { level: "SEDANG", items: quizPbSedang, target: 100 },
  { level: "SULIT", items: quizPbSulit, target: 100 },
  { level: "BONUS", items: quizPbBonus, target: 100 },
];
const ftbGroups: { level: FtbLevel; items: FtbSeed[]; target: number }[] = [
  { level: "MUDAH", items: ftbPbMudah, target: 70 },
  { level: "SEDANG", items: ftbPbSedang, target: 70 },
  { level: "SULIT", items: ftbPbSulit, target: 60 },
];
const ttsGroups: { level: FtbLevel; items: TtsSeed[]; target: number }[] = [
  { level: "MUDAH", items: ttsPbMudah, target: 80 },
  { level: "SEDANG", items: ttsPbSedang, target: 70 },
  { level: "SULIT", items: ttsPbSulit, target: 50 },
];
const wsGroups: { level: FtbLevel; items: WordSearchSeed[]; target: number }[] = [
  { level: "MUDAH", items: wordSearchPbMudah, target: 7 },
  { level: "SEDANG", items: wordSearchPbSedang, target: 8 },
  { level: "SULIT", items: wordSearchPbSulit, target: 6 },
];

const LETTERS = ["A", "B", "C", "D"] as const;
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

// ---------- Pemeriksaan data ----------
const problems: string[] = [];

const seenQuiz = new Set<string>();
for (const g of quizGroups) {
  if (g.items.length !== g.target) problems.push(`Quiz ${g.level}: ${g.items.length} soal (seharusnya ${g.target})`);
  g.items.forEach((q, i) => {
    const where = `Quiz ${g.level} #${i + 1}`;
    if (q.length !== 6 || q.some(x => typeof x !== "string" || !x.trim())) problems.push(`${where}: ada kolom kosong`);
    const key = norm(q[0]);
    if (seenQuiz.has(key)) problems.push(`${where}: pertanyaan kembar "${q[0]}"`);
    seenQuiz.add(key);
    const options = q.slice(1, 5);
    if (new Set(options.map(norm)).size !== 4) problems.push(`${where}: pilihan jawaban ada yang sama`);
    options.forEach(o => { if (o.length > 255) problems.push(`${where}: pilihan lebih dari 255 huruf`); });
  });
}

const seenFtb = new Set<string>();
for (const g of ftbGroups) {
  if (g.items.length !== g.target) problems.push(`FTB ${g.level}: ${g.items.length} soal (seharusnya ${g.target})`);
  g.items.forEach((f, i) => {
    const where = `FTB ${g.level} #${i + 1}`;
    const [text, ...explanations] = f;
    const words = [...text.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]!);
    if (!words.length) problems.push(`${where}: tidak ada [kata] rumpang`);
    if (words.length !== explanations.length) problems.push(`${where}: ${words.length} kata rumpang tetapi ${explanations.length} pembahasan`);
    words.forEach(w => { if (!/^[A-Za-zÀ-ÿ'-]+$/.test(w)) problems.push(`${where}: jawaban "${w}" harus satu kata tanpa angka`); });
    if (new Set(words.map(norm)).size !== words.length) problems.push(`${where}: kata rumpang kembar`);
    const key = norm(text);
    if (seenFtb.has(key)) problems.push(`${where}: soal kembar`);
    seenFtb.add(key);
  });
}

// Jawaban TTS harus bisa masuk kotak: huruf A-Z saja, 3-12 huruf, dan tidak ada jawaban kembar di seluruh bank.
const seenTtsClue = new Set<string>();
const seenTtsAnswer = new Set<string>();
for (const g of ttsGroups) {
  if (g.items.length !== g.target) problems.push(`TTS ${g.level}: ${g.items.length} soal (seharusnya ${g.target})`);
  g.items.forEach(([clue, answer, verse], i) => {
    const where = `TTS ${g.level} #${i + 1}`;
    if (!clue.trim() || !verse.trim()) problems.push(`${where}: ada kolom kosong`);
    if (!/^[A-Z]{3,12}$/.test(answer)) problems.push(`${where}: jawaban "${answer}" harus 3-12 huruf kapital A-Z`);
    if (clue.toUpperCase().includes(answer)) problems.push(`${where}: petunjuk memuat jawabannya sendiri (${answer})`);
    if (seenTtsAnswer.has(answer)) problems.push(`${where}: jawaban kembar ${answer}`);
    seenTtsAnswer.add(answer);
    const key = norm(clue);
    if (seenTtsClue.has(key)) problems.push(`${where}: petunjuk kembar`);
    seenTtsClue.add(key);
  });
}

// Word Search: aturan yang sama dengan form di dashboard (8-12 kata, 3-12 huruf, ada penjelasan, tidak kembar).
const seenTheme = new Set<string>();
const wsRows: { theme: string; description: string; difficulty: FtbLevel; words: string; createdBy: null }[] = [];
for (const g of wsGroups) {
  if (g.items.length !== g.target) problems.push(`Word Search ${g.level}: ${g.items.length} tema (seharusnya ${g.target})`);
  g.items.forEach((t, i) => {
    const where = `Word Search ${g.level} #${i + 1} (${t.theme})`;
    const check = checkWordSearchTheme(t.theme, t.words.map(([word, explanation]) => ({ word, explanation })));
    if (!check.ok) return problems.push(`${where}: ${check.error}`);
    if (check.words.some((w: WordSearchWord, k) => w.word !== t.words[k]![0])) problems.push(`${where}: kata harus ditulis kapital tanpa spasi`);
    const key = norm(t.theme);
    if (seenTheme.has(key)) problems.push(`${where}: tema kembar`);
    seenTheme.add(key);
    wsRows.push({ theme: t.theme, description: t.description, difficulty: g.level, words: JSON.stringify(check.words), createdBy: null });
  });
}

if (problems.length) {
  console.error("❌ Data soal belum benar:\n  - " + problems.join("\n  - "));
  process.exit(1);
}
console.log("✅ Data soal lolos pemeriksaan: Quiz 100/100/100/100, FTB 70/70/60, TTS 80/70/50, Word Search 7/8/6 tema.");

// Huruf jawaban benar dibagi rata (A, B, C, D bergiliran) lalu urutan pengecoh diputar,
// supaya hasilnya selalu sama setiap kali skrip dijalankan.
function buildQuizRows(level: QuizLevel, items: QuizSeed[]) {
  return items.map((q, i) => {
    const [question, correct, w1, w2, w3, explanation] = q;
    const correctIndex = (i * 3 + level.length) % 4;
    const wrong = [w1, w2, w3];
    const rot = i % 3;
    const shuffledWrong = [...wrong.slice(rot), ...wrong.slice(0, rot)];
    const options: string[] = [];
    for (let k = 0, w = 0; k < 4; k++) options.push(k === correctIndex ? correct : shuffledWrong[w++]!);
    return {
      question, optionA: options[0]!, optionB: options[1]!, optionC: options[2]!, optionD: options[3]!,
      correctAnswer: LETTERS[correctIndex]!, difficulty: level, explanation, createdBy: null,
    };
  });
}

function buildFtbRows(level: FtbLevel, items: FtbSeed[]) {
  return items.map(([fullText, ...explanations]) => {
    const words = [...fullText.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]!);
    const answers = words.map((word, k) => ({ word, explanation: explanations[k]! }));
    return { fullText, answers: JSON.stringify(answers), difficulty: level, createdBy: null };
  });
}

function buildTtsRows(level: FtbLevel, items: TtsSeed[]) {
  return items.map(([clue, answer, verse]) => ({
    clue, answer, difficulty: level, explanation: `Lihat ${verse}.`, createdBy: null,
  }));
}

if (process.argv.includes("--cek")) process.exit(0);

// ---------- Menulis ke database ----------
const { db, pool } = await import("../db");
const { bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch } = await import("../schema");

const replaceAll = process.argv.includes("--ganti");
const replaceTts = replaceAll || process.argv.includes("--ganti-tts");
const quizRows = quizGroups.flatMap(g => buildQuizRows(g.level, g.items));
const ftbRows = ftbGroups.flatMap(g => buildFtbRows(g.level, g.items));
const ttsRows = ttsGroups.flatMap(g => buildTtsRows(g.level, g.items));

try {
  const result = await db.transaction(async (tx) => {
    if (replaceAll) {
      await tx.delete(bankSoalQuiz);
      await tx.delete(bankSoalFtb);
      await tx.delete(bankSoalWordSearch);
    }
    if (replaceTts) await tx.delete(bankSoalTts);
    const existingQuiz = new Set((await tx.select({ q: bankSoalQuiz.question }).from(bankSoalQuiz)).map(r => norm(r.q)));
    const existingFtb = new Set((await tx.select({ t: bankSoalFtb.fullText }).from(bankSoalFtb)).map(r => norm(r.t)));
    const newQuiz = quizRows.filter(r => !existingQuiz.has(norm(r.question)));
    const newFtb = ftbRows.filter(r => !existingFtb.has(norm(r.fullText)));
    if (newQuiz.length) await tx.insert(bankSoalQuiz).values(newQuiz);
    if (newFtb.length) await tx.insert(bankSoalFtb).values(newFtb);
    const existingTts = new Set((await tx.select({ a: bankSoalTts.answer }).from(bankSoalTts)).map(r => r.a.toUpperCase()));
    const newTts = ttsRows.filter(r => !existingTts.has(r.answer));
    if (newTts.length) await tx.insert(bankSoalTts).values(newTts);
    const existingWs = new Set((await tx.select({ t: bankSoalWordSearch.theme }).from(bankSoalWordSearch)).map(r => norm(r.t)));
    const newWs = wsRows.filter(r => !existingWs.has(norm(r.theme)));
    if (newWs.length) await tx.insert(bankSoalWordSearch).values(newWs);
    return { quiz: newQuiz.length, ftb: newFtb.length, tts: newTts.length, ws: newWs.length };
  });
  const removed = replaceAll ? "🗑️  Soal Quiz, FTB, TTS & Word Search lama dihapus. " : replaceTts ? "🗑️  Soal TTS lama dihapus. " : "";
  console.log(`${removed}✅ Ditambahkan ${result.quiz} soal Quiz, ${result.ftb} soal Fill the Blank, ${result.tts} soal TTS, dan ${result.ws} tema Word Search.`);
} catch (error) {
  console.error("❌ Gagal mengisi bank soal (tidak ada yang berubah):", (error as Error).message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
