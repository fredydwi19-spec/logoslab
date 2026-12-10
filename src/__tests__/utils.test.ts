// Tes fungsi bantu: tidak butuh server maupun database.
import { describe, it, expect } from "bun:test";
import { escapeHtml } from "../utils/html";
import {
  toLevel, firstEditableLevel, isProjectTeam, findMissingLevel,
  publicQuizQuestion, ftbParts, publicFtbQuestion, publicCrosswordClues, publicCrosswordGrid,
} from "../utils/level";
import { toAdventureScene, validateAdventure, publicAdventureScene } from "../utils/adventure";

describe("escapeHtml", () => {
  it("mengubah karakter HTML menjadi teks biasa", () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe("&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;");
  });
  it("null dan undefined menjadi teks kosong", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});

describe("Level", () => {
  it("toLevel: selain angka bulat ≥ 1 dianggap Level 1", () => {
    expect(toLevel(3)).toBe(3);
    expect(toLevel("2")).toBe(2);
    expect(toLevel(0)).toBe(1);
    expect(toLevel(-1)).toBe(1);
    expect(toLevel(1.5)).toBe(1);
    expect(toLevel("abc")).toBe(1);
  });

  it("findMissingLevel: menemukan level yang kosong", () => {
    expect(findMissingLevel([1, 2, 3])).toBeNull();
    expect(findMissingLevel([1, 3])).toBe(2);
    expect(findMissingLevel([2])).toBe(1);
    expect(findMissingLevel([])).toBeNull();
  });

  it("firstEditableLevel: level terbit dikunci", () => {
    expect(firstEditableLevel({ status: "DRAFT", levelReviewStatus: null, publishedLevelCount: 0 })).toBe(1);
    expect(firstEditableLevel({ status: "REVISI_PAKAR", levelReviewStatus: null, publishedLevelCount: 0 })).toBe(1);
    expect(firstEditableLevel({ status: "REVIEW_PAKAR", levelReviewStatus: null, publishedLevelCount: 0 })).toBeNull();
    expect(firstEditableLevel({ status: "PUBLISHED", levelReviewStatus: null, publishedLevelCount: 2 })).toBeNull();
    expect(firstEditableLevel({ status: "PUBLISHED", levelReviewStatus: "DRAFT", publishedLevelCount: 2 })).toBe(3);
    expect(firstEditableLevel({ status: "PUBLISHED", levelReviewStatus: "REVIEW_KETUA", publishedLevelCount: 2 })).toBeNull();
  });

  it("isProjectTeam: hanya Ketua, Pembuat, dan Pakar yang ditugaskan", () => {
    const project = { idPembuat: 2, idPakar: 14 };
    expect(isProjectTeam({ id: 6, role: "KETUA_TIM" }, project)).toBe(true);
    expect(isProjectTeam({ id: 2, role: "PEMBUAT_GAME" }, project)).toBe(true);
    expect(isProjectTeam({ id: 14, role: "PAKAR" }, project)).toBe(true);
    expect(isProjectTeam({ id: 3, role: "PEMBUAT_GAME" }, project)).toBe(false);
    expect(isProjectTeam({ id: 15, role: "PAKAR" }, project)).toBe(false);
    expect(isProjectTeam({ id: 1, role: "USER" }, project)).toBe(false);
    expect(isProjectTeam(null, project)).toBe(false);
  });
});

describe("Kunci jawaban tidak dikirim ke pemain", () => {
  it("Quiz: tanpa correctAnswer dan explanation", () => {
    const q = publicQuizQuestion({ id: 1, question: "Siapa?", optionA: "A", correctAnswer: "A", explanation: "Karena..." });
    expect(q).toEqual({ id: 1, question: "Siapa?", optionA: "A" });
  });

  it("Fill the Blank: teks dipecah, kata jawaban tidak ikut terkirim", () => {
    const q = publicFtbQuestion({ id: 5, fullText: "Yesus lahir di Betlehem.", answers: JSON.stringify([{ word: "Betlehem" }]) });
    expect(q.parts).toEqual([{ text: "Yesus lahir di " }, { blank: 0 }, { text: "." }]);
    expect(q.blankCount).toBe(1);
    expect(JSON.stringify(q)).not.toContain("Betlehem");
  });

  it("ftbParts: mengutamakan kata utuh dan [kata]", () => {
    expect(ftbParts("Musa dan Musafir", [{ word: "Musa" }])).toEqual([{ blank: 0 }, { text: " dan Musafir" }]);
    expect(ftbParts("Musafir bertemu [Musa]", [{ word: "Musa" }])).toEqual([{ text: "Musafir bertemu " }, { blank: 0 }]);
    // Kata tidak ada di teks: kotak diletakkan di akhir
    expect(ftbParts("Teks", [{ word: "hilang" }])).toEqual([{ text: "Teks" }, { blank: 0 }]);
  });

  it("TTS: tanpa huruf jawaban, hanya panjangnya", () => {
    expect(publicCrosswordClues([{ answer: "DAUD", explanation: "Raja", clue: "Raja Israel" } as any]))
      .toEqual([{ clue: "Raja Israel", length: 4 } as any]);
    expect(publicCrosswordGrid([[{ letter: "D", number: 1 } as any, { letter: "A" }]])).toEqual([[{ number: 1 } as any, {}]]);
  });
});

describe("Adventure", () => {
  const scene = (raw: any) => toAdventureScene({ title: "Judul", content: "Isi", ...raw });
  const validStory = () => [
    scene({ sceneKey: "S1", sceneType: "STORY", isStart: true, choices: [{ text: "Tolong", next: "S2" }, { text: "Abaikan", next: "S3" }] }),
    scene({ sceneKey: "S2", sceneType: "ENDING", endingScore: 100, verse: "Luk 10:37", reflection: "Apa yang kamu pelajari?" }),
    scene({ sceneKey: "S3", sceneType: "ENDING", endingScore: 40, verse: "Yak 2:17", reflection: "Apa yang kamu pelajari?" }),
  ];

  it("cerita yang lengkap lolos pemeriksa", () => {
    expect(validateAdventure(validStory(), 70)).toEqual([]);
  });

  it("menolak cerita kosong", () => {
    expect(validateAdventure([], 70)).toEqual(["Belum ada scene."]);
  });

  it("menolak jika tidak ada ending yang cukup untuk lulus", () => {
    const errors = validateAdventure(validStory(), 100.5);
    expect(errors.some(e => e.includes("nilai minimal lulus"))).toBe(true);
  });

  it("menolak pilihan yang menuju scene tidak ada", () => {
    const scenes = validStory();
    scenes[0]!.choices[1]!.next = "S9";
    expect(validateAdventure(scenes, 70).some(e => e.includes("S9"))).toBe(true);
  });

  it("menolak scene yang tidak bisa dicapai dari awal", () => {
    const scenes = [...validStory(), scene({ sceneKey: "S4", sceneType: "ENDING", endingScore: 80, verse: "v", reflection: "r" })];
    expect(validateAdventure(scenes, 70).some(e => e.includes("S4") && e.includes("tidak bisa dicapai"))).toBe(true);
  });

  it("menolak putaran yang tidak pernah sampai ke Akhir", () => {
    const scenes = [
      scene({ sceneKey: "S1", sceneType: "STORY", isStart: true, choices: [{ text: "a", next: "S2" }, { text: "b", next: "S3" }] }),
      scene({ sceneKey: "S2", sceneType: "STORY", choices: [{ text: "a", next: "S1" }, { text: "b", next: "S1" }] }),
      scene({ sceneKey: "S3", sceneType: "ENDING", endingScore: 100, verse: "v", reflection: "r" }),
    ];
    expect(validateAdventure(scenes, 70)).toEqual([]);
    scenes[0]!.choices[1]!.next = "S2";
    expect(validateAdventure(scenes, 70).some(e => e.includes("berputar terus"))).toBe(true);
  });

  it("scene untuk pemain tanpa tujuan pilihan dan tanpa kunci", () => {
    const story = publicAdventureScene(validStory()[0]!);
    expect(story).toEqual({ sceneKey: "S1", sceneType: "STORY", title: "Judul", content: "Isi", choices: ["Tolong", "Abaikan"] });
    const challenge = publicAdventureScene(scene({ sceneKey: "T1", sceneType: "CHALLENGE", question: "?", optionA: "a", optionB: "b", optionC: "c", optionD: "d", correctAnswer: "b", nextCorrect: "S2", nextWrong: "S3", explanation: "x" }));
    expect(JSON.stringify(challenge)).not.toMatch(/correctAnswer|nextCorrect|nextWrong|explanation/);
  });
});
