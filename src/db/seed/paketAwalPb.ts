// Tahap 8: pengelompokan soal Bank lama (src/db/seed/*Pb.ts) menjadi PAKET AWAL per tema untuk ditinjau Pakar.
// Setiap baris kode di bawah berisi kode tema untuk soal ke-1, ke-2, dst. pada file seed tingkat itu (urutannya sama).
// Dipakai oleh `bun run db:paket-awal` (src/db/seed/buatPaketAwal.ts) dan dites di src/__tests__/paketAwal.test.ts.
import { quizPbMudah } from "./quizPbMudah";
import { quizPbSedang } from "./quizPbSedang";
import { quizPbSulit } from "./quizPbSulit";
import { quizPbBonus } from "./quizPbBonus";
import { ftbPbMudah, ftbPbSedang, ftbPbSulit } from "./ftbPb";
import { ttsPbMudah, ttsPbSedang, ttsPbSulit } from "./ttsPb";
import { wordSearchPbMudah, wordSearchPbSedang, wordSearchPbSulit } from "./wordSearchPb";
import { normTeks, kunciFtb } from "../../utils/paketAwal";

export type TingkatTts = "MUDAH" | "SEDANG" | "SULIT";

// Judul paket Quiz (tingkat soal campur dalam satu paket)
export const TEMA_QUIZ: Record<string, string> = {
  KT: "Mengenal Kitab-Kitab Perjanjian Baru",
  KL: "Kelahiran dan Masa Kecil Yesus",
  YB: "Yohanes Pembaptis dan Awal Pelayanan Yesus",
  MR: "Murid-Murid Yesus",
  MJ: "Mukjizat Yesus",
  PR: "Perumpamaan Yesus",
  AJ: "Pengajaran dan Pelayanan Yesus",
  TK: "Orang-Orang yang Bertemu Yesus",
  SG: "Pekan Terakhir dan Penyaliban Yesus",
  KB: "Kebangkitan dan Kenaikan Yesus",
  GM: "Jemaat Mula-Mula",
  PL: "Pertobatan dan Perjalanan Misi Paulus",
  PK: "Paulus Ditangkap dan Dibawa ke Roma",
  SP: "Surat-Surat Paulus",
  SW: "Surat Umum dan Kitab Wahyu",
  AY: "Ayat-Ayat Terkenal",
  SB: "Siapa yang Berkata?",
};

// Judul paket Fill the Blank (tingkat soal campur dalam satu paket)
export const TEMA_FTB: Record<string, string> = {
  FK: "Kelahiran Yesus dan Yohanes Pembaptis",
  FP: "Pelayanan dan Mukjizat Yesus",
  FA: "Perumpamaan dan Ajaran Yesus",
  FM: "Murid-Murid Yesus",
  FS: "Sengsara dan Kebangkitan Yesus",
  FG: "Jemaat Mula-Mula",
  FL: "Paulus dan Rekan-Rekannya",
  FU: "Surat-Surat, Wahyu, dan Ayat Terkenal",
};

// Judul paket TTS: satu teka-teki hanya punya satu tingkat, jadi tema dipisah per tingkat (paling banyak 20 soal)
export const TEMA_TTS: Record<TingkatTts, Record<string, string>> = {
  MUDAH: {
    K: "Kelahiran Yesus",
    M: "Murid dan Penulis Injil",
    P: "Pelayanan dan Ajaran Yesus",
    S: "Penyaliban dan Kebangkitan Yesus",
    G: "Gereja Mula-Mula dan Paulus",
    I: "Istilah dan Kitab Perjanjian Baru",
  },
  SEDANG: {
    A: "Seputar Kelahiran Yesus",
    B: "Murid dan Ajaran Yesus",
    C: "Mukjizat dan Tempat Pelayanan Yesus",
    D: "Pengadilan dan Penyaliban Yesus",
    E: "Jemaat di Yerusalem dan Yope",
    F: "Perjalanan Pekabaran Injil Paulus",
  },
  SULIT: {
    A: "Tokoh dan Tempat dalam Injil",
    B: "Kisah Para Rasul: Jemaat dan Misi",
    C: "Paulus Diadili dan Berlayar ke Roma",
    D: "Rekan Paulus dan Jemaat dalam Wahyu",
  },
};

// Kode tema per soal, berurutan sesuai file seed
const KODE = {
  quizMudah: `
    KT KT KT KT KL KL KL KL KL KL KL KL KL KL KL KL YB YB YB YB YB MR MR SG MR MR MR MJ MJ MJ
    MJ MJ TK TK MJ TK TK AJ AJ AJ PR PR PR PR AJ AJ SG SG SG SG SG KB KB KB KB GM GM GM KT KT
    GM GM PL PL PL PL PL SP SP AY SP SW AJ AJ AJ AJ TK TK MJ SG SG SG SG SG SG SG SG KB PL SP
    KL KL YB YB YB MJ MR MR KT KT`,
  quizSedang: `
    SP KT KT SP MJ MJ MJ MJ MJ MJ MJ MJ MJ MJ MJ MJ MJ MJ MR MR MR MR SG SG SG SG KB KB GM GM
    GM GM GM GM GM PL GM GM GM GM GM GM PL PL PL PL PL PL PK PK PL PL PL PK PK PK SP SP SP SP
    SP SW SW SW SW SW SW SW SW PR PR PR PR PR PR PR AJ MJ AJ MR MR MR MR AJ AJ SG SG SG SG SG
    SG KB KB GM GM PL PL PL PL PL`,
  quizSulit: `
    PL PL PL PL PL PK PK PK PK PK PK PK SP SP PK PK PK PK GM GM GM MR MR PL MJ MJ SG SP KL SG
    SG KL KL KL YB YB KL KL YB YB KL KL KL KL KL KL YB KL KL KL KL AJ MJ MJ MJ AJ KB KB MR MR
    MR MR SG TK TK TK TK TK AJ SG SG TK TK KL KL AJ GM KB SP SP SP SP SP SP SP SP SP SP SW SW
    SW SW SW SW SW SW SW SW SW SW`,
  quizBonus: `
    SB SB SB SB SB SB SB SB SB SB SB SB SB AY AY AY AY AY AY AY AY AY AY AY AY AY AY AY AY AY
    AY AY KT KT KT KT KT SP SP SP SP SP SP SP SP SP SP SP SP SP PK PK PK PK PK MJ PR PR AJ PR
    PR AJ AJ AJ PR AJ AJ AJ SB AJ YB AJ GM GM PL PL PL PL PL PL PL PL PL MR AJ AJ TK TK MR MR
    MR MJ MJ KB MR SW SW SW SW SW`,
  ftbMudah: `
    FK FK FK FK FS FS FP FP FP FP FK FK FK FK FK FK FK FK FK FS FS FS FS FS FS FG FL FL FG FM
    FM FU FU FA FA FA FA FA FP FP FP FS FS FS FS FA FA FA FA FK FK FK FP FU FU FU FU FU FU FA
    FS FS FA FA FP FS FS FG FP FP`,
  ftbSedang: `
    FP FP FP FP FP FM FM FS FS FS FG FG FG FG FG FG FL FL FL FL FL FL FL FL FL FL FL FU FL FL
    FU FU FU FU FU FU FA FA FA FA FA FA FA FM FM FM FP FS FS FS FS FG FG FL FL FU FU FU FU FU
    FS FS FG FP FP FP FM FM FP FG`,
  ftbSulit: `
    FP FP FS FK FK FK FK FK FK FK FK FK FK FP FP FP FS FS FG FG FL FL FL FL FL FL FL FL FL FL
    FL FL FU FU FU FU FU FU FU FU FU FU FU FU FU FU FU FU FK FK FG FM FM FS FS FU FL FL FS FL`,
  ttsMudah: `
    K K K K M M M P P P P K S K S S G G K K K S G M M K P M S S
    M I M M M K K I G P P P P P S S S S P G G G G G G G G G G P
    P P P I I I I I I I I I P P P S S S S P`,
  ttsSedang: `
    C B D D D D D D D C C D D C B B B B E E E E F F E E E F F F
    F F F F F F F F F F A A A A A A A A B B B B B C C C C C D D
    B B B B D E C B F B`,
  ttsSulit: `
    A A B B B B B B B B B B B B B D D D D B D D C C C C C C C C
    A A A A A A A A A A A A A A A A D D D D`,
};

const kode = (teks: string) => teks.trim().split(/\s+/);

function petakan<T>(items: readonly T[], kodeTema: string, judul: Record<string, string>, kunci: (x: T) => string, peta: Map<string, string>) {
  const daftar = kode(kodeTema);
  if (daftar.length !== items.length) throw new Error(`Jumlah kode tema (${daftar.length}) tidak sama dengan jumlah soal (${items.length})`);
  items.forEach((x, i) => {
    const j = judul[daftar[i]!];
    if (!j) throw new Error(`Kode tema "${daftar[i]}" tidak dikenal`);
    peta.set(kunci(x), j);
  });
}

/** Peta soal lama → judul paket awal. Kunci: Quiz = pertanyaan, FTB = kalimat tanpa kurung siku, TTS = jawaban, Word Search = tema. */
export function petaPaketAwal() {
  const quiz = new Map<string, string>();
  const q = (x: readonly string[]) => normTeks(x[0]!);
  petakan(quizPbMudah, KODE.quizMudah, TEMA_QUIZ, q, quiz);
  petakan(quizPbSedang, KODE.quizSedang, TEMA_QUIZ, q, quiz);
  petakan(quizPbSulit, KODE.quizSulit, TEMA_QUIZ, q, quiz);
  petakan(quizPbBonus, KODE.quizBonus, TEMA_QUIZ, q, quiz);

  const ftb = new Map<string, string>();
  const f = (x: readonly string[]) => kunciFtb(x[0]!);
  petakan(ftbPbMudah, KODE.ftbMudah, TEMA_FTB, f, ftb);
  petakan(ftbPbSedang, KODE.ftbSedang, TEMA_FTB, f, ftb);
  petakan(ftbPbSulit, KODE.ftbSulit, TEMA_FTB, f, ftb);

  // TTS: judul sudah memuat tingkatnya (tema per tingkat berbeda)
  const tts = new Map<string, string>();
  const t = (x: readonly string[]) => String(x[1]).toUpperCase();
  petakan(ttsPbMudah, KODE.ttsMudah, TEMA_TTS.MUDAH, t, tts);
  petakan(ttsPbSedang, KODE.ttsSedang, TEMA_TTS.SEDANG, t, tts);
  petakan(ttsPbSulit, KODE.ttsSulit, TEMA_TTS.SULIT, t, tts);

  // Word Search: satu tema lama = satu paket dengan judul yang sama
  const ws = new Map<string, string>();
  for (const w of [...wordSearchPbMudah, ...wordSearchPbSedang, ...wordSearchPbSulit]) ws.set(normTeks(w.theme), w.theme);

  return { quiz, ftb, tts, ws };
}
