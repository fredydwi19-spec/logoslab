// Tes fungsi bantu: tidak butuh server maupun database.
import { describe, it, expect } from "bun:test";
import { escapeHtml, roleLabel } from "../utils/html";
import {
  toLevel, firstEditableLevel, isProjectTeam, findMissingLevel,
  publicQuizQuestion, ftbParts, publicFtbQuestion, publicCrosswordClues, publicCrosswordGrid, shuffled,
  randomOptionOrder, arrangeOptions, toOriginalLetter, toShownLetter,
} from "../utils/level";
import { planBots, BOT_ACCURACY, BOT_NAMES, roomCode, isRoomCode, scoreRound, gameOver, isDoor, QUESTION_SECONDS } from "../utils/tangga";
import { sameOrigin } from "../utils/sameOrigin";
import { contohToken, cekContohToken } from "../utils/contohSoal";
import { weekStart, appHour } from "../utils/timezone";
import { targetPercent, monthKey, monthLabel, publishedPerMonth, averageDays, TRIAL_TARGETS } from "../utils/trialTargets";
import { badgeEarned, kotaBadgeText, DISCOVERY_NAMES } from "../utils/kotaBadges";
import { lastWeek, weekLabel, weekLabelFromKey, championText } from "../utils/weeklyChampions";
import { missionDay, missionsForDay, addTalk, TALKABLE_NAMES, reminderText } from "../utils/dailyMissions";
import { placeName, VISIT_PLACES, REGIONS, TEMPLE, GETHSEMANE, PASTURE, SILOAM, PLAZA, WORLD, STAIRS, ANTONIA, HERODES, GOLGOTA, KUBUR, groundHeight, heightAt, insideWall } from "../../public/js/kota-tempat.js";
import { cleanChat, chatAllowed, maskBadWords, CHAT_MAX_LENGTH, CHAT_WINDOW_MAX, CHAT_MIN_GAP_MS, chatUserKey, cleanReason, newMessageId, reportAllowed, REPORT_WINDOW_MAX, REPORT_WINDOW_MS, muteActive, muteUntil, longerMute, muteText, MUTE_OPTIONS } from "../utils/chat";
import { allowedFileTypes, saveMateriFile, isValidMateriFileUrl } from "../utils/materiUpload";
import { lockedSeconds, recordFailure, recordSuccess, resetLoginLimiter, clientIp, MAX_FAILS_PER_ACCOUNT, MAX_FAILS_PER_IP, WINDOW_MS } from "../services/loginLimiter";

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

describe("Batas percobaan login", () => {
  const IP = "10.0.0.1";
  it("akun + IP terkunci setelah 5 kali gagal, lalu terbuka lagi setelah 15 menit", () => {
    resetLoginLimiter();
    const t0 = 1_000_000;
    for (let i = 0; i < MAX_FAILS_PER_ACCOUNT - 1; i++) recordFailure("budi", IP, t0);
    expect(lockedSeconds("budi", IP, t0)).toBe(0);
    recordFailure("budi", IP, t0);
    expect(lockedSeconds("budi", IP, t0)).toBe(15 * 60);
    expect(lockedSeconds("BUDI ", IP, t0)).toBe(15 * 60); // huruf besar/spasi dianggap sama
    expect(lockedSeconds("budi", "10.0.0.2", t0)).toBe(0); // IP lain tidak ikut terkunci
    expect(lockedSeconds("budi", IP, t0 + WINDOW_MS + 1)).toBe(0);
  });

  it("login berhasil menghapus hitungan gagal akun itu", () => {
    resetLoginLimiter();
    for (let i = 0; i < MAX_FAILS_PER_ACCOUNT - 1; i++) recordFailure("sari", IP);
    recordSuccess("sari", IP);
    recordFailure("sari", IP);
    expect(lockedSeconds("sari", IP)).toBe(0);
  });

  it("satu IP yang mencoba banyak akun terkunci setelah 20 kali gagal", () => {
    resetLoginLimiter();
    for (let i = 0; i < MAX_FAILS_PER_IP; i++) recordFailure("akun" + i, IP);
    expect(lockedSeconds("akun-baru", IP)).toBeGreaterThan(0);
    expect(lockedSeconds("akun-baru", "10.0.0.2")).toBe(0);
  });

  it("X-Forwarded-For hanya dipakai jika TRUST_PROXY=true, dan yang dipakai nilai terakhir", () => {
    const req = new Request("http://x/", { headers: { "x-forwarded-for": "1.1.1.1, 9.9.9.9" } });
    const before = process.env.TRUST_PROXY;
    delete process.env.TRUST_PROXY;
    expect(clientIp(req, "127.0.0.1")).toBe("127.0.0.1");
    process.env.TRUST_PROXY = "true";
    expect(clientIp(req, "127.0.0.1")).toBe("9.9.9.9");
    if (before === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = before;
  });
});

describe("Unggah lampiran materi (file yang ditolak tidak pernah ditulis ke disk)", () => {
  const file = (name: string, head: number[] | string, size = 64) => {
    const bytes = new Uint8Array(size);
    bytes.set(typeof head === "string" ? [...head].map(c => c.charCodeAt(0)) : head);
    return new File([bytes], name);
  };

  it("materi VIDEO hanya menerima video, materi lain hanya dokumen dan gambar", () => {
    expect(allowedFileTypes("VIDEO")).toEqual(["VIDEO"]);
    expect(allowedFileTypes("TEKS")).toEqual(["IMAGE", "PDF", "PPT"]);
  });

  it("menolak ekstensi berbahaya dan jenis yang tidak sesuai materi", async () => {
    for (const name of ["a.html", "a.js", "a.svg", "a.exe", "tanpa-ekstensi"]) {
      expect("error" in await saveMateriFile(0, file(name, "x"), ["IMAGE", "PDF", "PPT"])).toBe(true);
    }
    expect("error" in await saveMateriFile(0, file("v.mp4", [0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]), ["IMAGE", "PDF", "PPT"])).toBe(true);
  });

  it("menolak file yang isinya tidak sesuai ekstensi, file kosong, dan file terlalu besar", async () => {
    const fake = await saveMateriFile(0, file("palsu.pdf", "<html><script>"), ["PDF"]);
    expect("error" in fake && fake.error).toContain("isi file tidak sesuai");
    expect("error" in await saveMateriFile(0, new File([], "kosong.pdf"), ["PDF"])).toBe(true);
    const big = await saveMateriFile(0, file("besar.png", [0x89, 0x50, 0x4e, 0x47], 5 * 1024 * 1024 + 1), ["IMAGE"]);
    expect("error" in big && big.error).toContain("melebihi batas 5 MB");
  });

  it("alamat lampiran harus milik proyek yang sama dan berbentuk nama acak dari server", async () => {
    expect(await isValidMateriFileUrl(5, "data:application/pdf;base64,JVBERi0=", "PDF")).toBe(false);
    expect(await isValidMateriFileUrl(5, "javascript:alert(1)", "PDF")).toBe(false);
    expect(await isValidMateriFileUrl(5, "/public/uploads/materi/5/../../avatars/x.pdf", "PDF")).toBe(false);
    expect(await isValidMateriFileUrl(5, "/public/uploads/materi/6/0b6c9c52-1f7a-4d0b-9a35-5b8c3a1d2e4f.pdf", "PDF")).toBe(false);
    // Bentuk benar tetapi file tidak ada di disk
    expect(await isValidMateriFileUrl(5, "/public/uploads/materi/5/0b6c9c52-1f7a-4d0b-9a35-5b8c3a1d2e4f.pdf", "PDF")).toBe(false);
  });
});

describe("Acak urutan soal", () => {
  it("isi tetap sama, daftar asli tidak berubah, dan urutan benar-benar berganti", () => {
    const soal = Array.from({ length: 30 }, (_, i) => ({ id: i + 1 }));
    const salinan = soal.map(q => q.id);
    const hasil = shuffled(soal);
    expect(hasil.map(q => q.id).sort((a, b) => a - b)).toEqual(salinan);
    expect(soal.map(q => q.id)).toEqual(salinan);
    // 20 kali acak 30 soal: hampir mustahil semuanya sama persis dengan urutan asli
    const urutanBerbeda = Array.from({ length: 20 }, () => shuffled(soal).map(q => q.id).join(",")).filter(u => u !== salinan.join(","));
    expect(urutanBerbeda.length).toBeGreaterThan(0);
    expect(shuffled([])).toEqual([]);
  });
});

describe("Acak urutan pilihan jawaban Quiz", () => {
  const soal = { id: 7, optionA: "Betlehem", optionB: "Nazaret", optionC: "Yerusalem", optionD: "Kapernaum", correctAnswer: "B" };

  it("urutan acak selalu berisi A, B, C, D tepat sekali", () => {
    for (let i = 0; i < 50; i++) expect([...randomOptionOrder()].sort().join("")).toBe("ABCD");
  });

  it("pilihan disusun ulang dan huruf diterjemahkan bolak-balik dengan benar", () => {
    const order = "CADB"; // A tampil = C asli, B tampil = A asli, C tampil = D asli, D tampil = B asli
    const tampil = arrangeOptions(soal, order);
    expect([tampil.optionA, tampil.optionB, tampil.optionC, tampil.optionD]).toEqual(["Yerusalem", "Betlehem", "Kapernaum", "Nazaret"]);
    expect(soal.optionA).toBe("Betlehem"); // soal asli tidak berubah
    // Jawaban benar (Nazaret, B asli) tampil sebagai D
    expect(toShownLetter("B", order)).toBe("D");
    expect(toOriginalLetter("D", order)).toBe("B");
    expect(tampil[`option${toShownLetter(soal.correctAnswer, order)}` as "optionD"]).toBe("Nazaret");
  });

  it("urutan rusak atau tidak ada: huruf dan pilihan dibiarkan apa adanya", () => {
    for (const rusak of [undefined, "", "AABC", "ABCDE", 123]) {
      expect(arrangeOptions(soal, rusak)).toEqual(soal);
      expect(toOriginalLetter("C", rusak)).toBe("C");
      expect(toShownLetter("C", rusak)).toBe("C");
    }
    expect(toOriginalLetter("X", "CADB")).toBe("X");
  });
});

describe("Menara Pantau: pilihan bot", () => {
  it("9 bot dengan nama, setiap pilihan berupa huruf A–D", () => {
    expect(BOT_NAMES.length).toBe(BOT_ACCURACY.length);
    const plan = planBots("C");
    expect(plan.length).toBe(9);
    for (const l of plan) expect(["A", "B", "C", "D"]).toContain(l);
  });

  it("bot benar sesuai peluangnya, dan pilihan salah tidak pernah sama dengan jawaban benar", () => {
    expect(planBots("B", () => 0)).toEqual(Array(9).fill("B")); // angka acak 0: semua bot benar
    const allWrong = planBots("B", () => 0.99); // angka acak 0,99: semua bot salah
    expect(allWrong.every(l => l !== "B")).toBe(true);
    // Rata-rata 2.000 soal: bot paling pintar ~85% benar, bot terakhir ~40%
    const hits = Array(9).fill(0);
    for (let i = 0; i < 2000; i++) planBots("A").forEach((l, b) => { if (l === "A") hits[b]++; });
    expect(hits[0] / 2000).toBeGreaterThan(0.8);
    expect(hits[8] / 2000).toBeLessThan(0.46);
  });
});

describe("Menara Pantau bersama", () => {
  it("isDoor hanya menerima pintu A–D, dan waktu memilih 15 detik", () => {
    for (const l of ["A", "B", "C", "D"]) expect(isDoor(l)).toBe(true);
    for (const v of ["E", "a", "", "AB", 1, null, undefined]) expect(isDoor(v)).toBe(false);
    expect(QUESTION_SECONDS).toBe(15);
  });
  it("roomCode membuat kode 5 karakter yang lolos isRoomCode", () => {
    for (let i = 0; i < 100; i++) expect(isRoomCode(roomCode())).toBe(true);
    expect(isRoomCode("ABC1O")).toBe(false); // 1 dan O tidak dipakai
    expect(isRoomCode("abcde")).toBe(false);
    expect(isRoomCode("<scr")).toBe(false);
  });
  it("scoreRound: benar naik lantai, salah/kosong kehilangan nyawa, yang habis nyawa tidak berubah", () => {
    const seats = [
      { id: "a", floor: 2, lives: 3, correct: 1, answer: "B" },
      { id: "b", floor: 2, lives: 1, correct: 0, answer: "C" },
      { id: "c", floor: 0, lives: 2, correct: 0, answer: "" },
      { id: "d", floor: 1, lives: 0, correct: 0, answer: "B" },
    ];
    expect(scoreRound(seats, "B")).toEqual(["a"]);
    expect(seats.map((s) => [s.floor, s.lives, s.correct])).toEqual([[3, 3, 2], [2, 0, 0], [0, 1, 0], [1, 0, 0]]);
  });
  it("gameOver: puncak tercapai, semua manusia habis nyawa, atau soal habis", () => {
    const seat = (bot: boolean, floor: number, lives: number) => ({ id: String(Math.random()), bot, floor, lives, correct: 0 });
    expect(gameOver([seat(false, 3, 2), seat(true, 2, 1)], 10, 5)).toBe(false);
    expect(gameOver([seat(false, 3, 2), seat(true, 10, 1)], 10, 5)).toBe(true);
    expect(gameOver([seat(false, 3, 0), seat(true, 2, 3)], 10, 5)).toBe(true);
    expect(gameOver([seat(false, 3, 2)], 10, 0)).toBe(true);
  });
});

describe("sameOrigin (WebSocket)", () => {
  const req = (origin: string | null, host = "localhost:8000") =>
    new Request("http://" + host + "/ws/kota", { headers: origin ? { origin, host } : { host } });
  it("menerima halaman dari situs sendiri dan menolak situs lain atau tanpa Origin", () => {
    expect(sameOrigin(req("http://localhost:8000"))).toBe(true);
    expect(sameOrigin(req("https://jahat.example"))).toBe(false);
    expect(sameOrigin(req(null))).toBe(false);
    expect(sameOrigin(req("bukan url"))).toBe(false);
  });
});

describe("obrolan (cleanChat, chatAllowed)", () => {
  it("merapikan spasi, membuang karakter tak terlihat, dan menolak pesan kosong", () => {
    expect(cleanChat("  halo   semua \n ")).toBe("halo semua");
    expect(cleanChat("a\u202Eb\u200Bc")).toBe("a b c");
    expect(cleanChat("   ")).toBeNull();
    expect(cleanChat(123)).toBeNull();
  });
  it("memotong pesan yang terlalu panjang", () => {
    expect(cleanChat("x".repeat(500))!.length).toBe(CHAT_MAX_LENGTH);
  });
  it("mengganti tautan", () => {
    expect(cleanChat("cek https://contoh.com/hadiah ya")).toBe("cek [tautan] ya");
    expect(cleanChat("buka www.situs.net")).toBe("buka [tautan]");
    expect(cleanChat("daftar di hadiah-gratis.xyz/login")).toBe("daftar di [tautan]");
    expect(cleanChat("Yoh. 3.16 indah")).toBe("Yoh. 3.16 indah");
  });
  it("menyensor kata kasar termasuk variasi huruf, tapi tidak kata Alkitab", () => {
    expect(maskBadWords("dasar G0BL0KKK kamu")).toBe("dasar ******** kamu");
    expect(cleanChat("tolol")).toBe("*****");
    expect(cleanChat("anak yang hilang menjaga babi")).toBe("anak yang hilang menjaga babi");
    expect(cleanChat("masuk ke pantai")).toBe("masuk ke pantai");
  });
  it("menahan pesan yang terlalu cepat atau terlalu banyak", () => {
    const times: number[] = [];
    expect(chatAllowed(times, 0)).toBe(true);
    expect(chatAllowed(times, CHAT_MIN_GAP_MS - 1)).toBe(false);
    let t = 0;
    for (let i = 1; i < CHAT_WINDOW_MAX; i++) { t += CHAT_MIN_GAP_MS; expect(chatAllowed(times, t)).toBe(true); }
    expect(chatAllowed(times, t + CHAT_MIN_GAP_MS)).toBe(false);
    expect(chatAllowed(times, 20_000)).toBe(true);
  });
});

describe("laporkan & sembunyikan pemain obrolan", () => {
  it("kode pemain tetap untuk akun yang sama, berbeda antar akun, dan tidak memuat id asli", () => {
    const a = chatUserKey(17, "rahasia"), b = chatUserKey(17, "rahasia"), c = chatUserKey(72, "rahasia");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(12);
    expect(chatUserKey(17, "kunci-lain")).not.toBe(a);
  });
  it("alasan laporan yang tidak dikenal menjadi LAINNYA", () => {
    expect(cleanReason("KASAR")).toBe("KASAR");
    expect(cleanReason("SPAM")).toBe("SPAM");
    expect(cleanReason("<script>")).toBe("LAINNYA");
    expect(cleanReason(undefined)).toBe("LAINNYA");
  });
  it("id pesan acak dan pendek", () => {
    const ids = new Set(Array.from({ length: 200 }, () => newMessageId()));
    expect(ids.size).toBe(200);
    expect([...ids][0]).toMatch(/^[A-Za-z0-9_-]{8}$/);
  });
  it("batas laporan per 10 menit", () => {
    const times: number[] = [];
    for (let i = 0; i < REPORT_WINDOW_MAX; i++) expect(reportAllowed(times, 1000 + i)).toBe(true);
    expect(reportAllowed(times, 2000)).toBe(false);
    expect(reportAllowed(times, 1000 + REPORT_WINDOW_MS + 10)).toBe(true);
  });
});

describe("larangan mengobrol", () => {
  const DAY = 24 * 60 * 60 * 1000;
  it("menghitung waktu berakhir; 0 hari = selamanya", () => {
    expect(muteUntil(1, 1000)).toBe(1000 + DAY);
    expect(muteUntil(7, 0)).toBe(7 * DAY);
    expect(muteUntil(0, 1000)).toBeNull();
    expect(MUTE_OPTIONS.map((o) => o.days)).toEqual([1, 7, 0]);
  });
  it("larangan berlaku sampai waktunya lewat; selamanya selalu berlaku", () => {
    expect(muteActive({ until: 5000 }, 4999)).toBe(true);
    expect(muteActive({ until: 5000 }, 5000)).toBe(false);
    expect(muteActive({ until: null }, 9e15)).toBe(true);
    expect(muteActive(null)).toBe(false);
  });
  it("memilih larangan yang paling lama", () => {
    expect(longerMute({ until: 10 }, { until: 20 })).toEqual({ until: 20 });
    expect(longerMute({ until: null }, { until: 20 })).toEqual({ until: null });
    expect(longerMute({ until: 30 }, { until: null })).toEqual({ until: null });
  });
  it("kalimat waktu larangan", () => {
    expect(muteText({ until: null })).toBe("tanpa batas waktu");
    expect(muteText({ until: Date.UTC(2026, 11, 15, 10, 30) })).toStartWith("sampai 15 Des 2026 pukul ");
  });
});

describe("misi harian Logos World", () => {
  it("misi sama untuk hari yang sama dan berisi tiga jenis", () => {
    const a = missionsForDay("2026-12-14");
    expect(a).toEqual(missionsForDay("2026-12-14"));
    expect(a.map((m) => m.key)).toEqual(["BICARA", "KUNJUNGI", "KEGIATAN"]);
    expect([2, 3]).toContain(a[0]!.target);
  });
  it("misi berganti antarhari dan tempat tujuan selalu dikenal", () => {
    const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
    const places = new Set(days.map((d) => missionsForDay(d)[1]!.place));
    expect(places.size).toBeGreaterThan(2);
    places.forEach((p) => expect(VISIT_PLACES.map((v) => v.name)).toContain(p!));
  });
  it("tanpa materi terbit, misi baca dan misi jurnal diganti main di gedung Kota", () => {
    for (let i = 1; i <= 31; i++) {
      const day = `2026-12-${String(i).padStart(2, "0")}`;
      expect(missionsForDay(day, false)[2]!.activity).toBe("LEVEL");
    }
  });
  it("tanggal misi memakai zona aplikasi (WITA)", () => {
    expect(missionDay(new Date(Date.UTC(2026, 11, 14, 15, 59)))).toBe("2026-12-14");
    expect(missionDay(new Date(Date.UTC(2026, 11, 14, 16, 0)))).toBe("2026-12-15");
  });
  it("bicara: hanya warga sah, masing-masing sekali", () => {
    const name = [...TALKABLE_NAMES][0]!;
    expect(addTalk([], name)).toEqual([name]);
    expect(addTalk([name], name)).toBeNull();
    expect(addTalk([], "Orang Palsu")).toBeNull();
    expect(addTalk([], 123)).toBeNull();
  });
  it("semua tempat misi bisa dicapai lewat placeName", () => {
    REGIONS.forEach((r) => expect(placeName(r.x, r.z).name).toBe(r.name));
    expect(placeName(TEMPLE.x, TEMPLE.z).name).toBe("Bait Allah");
    expect(placeName(GETHSEMANE.x, GETHSEMANE.z).name).toBe("Bukit Zaitun");
    expect(placeName(PASTURE.x, PASTURE.z).name).toBe("Padang Gembala");
    expect(placeName(SILOAM.x, SILOAM.z).name).toBe("Kota Daud");
    expect(placeName(PLAZA.x, PLAZA.z).name).toBe("Pasar Kota");
    // Semua tempat misi ada di dalam batas dunia (server menolak posisi di luar WORLD)
    [...REGIONS, TEMPLE, GETHSEMANE, PASTURE, SILOAM].forEach((p) => expect(Math.hypot(p.x, p.z)).toBeLessThan(WORLD));
  });
  it("bangunan sejarah: Antonia dan Istana Herodes di dalam tembok, Golgota dan kubur di luar", () => {
    const mid = (r: { x0: number; x1: number; z0: number; z1: number }) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2] as const;
    expect(placeName(...mid(ANTONIA)).name).toBe("Benteng Antonia");
    expect(placeName(...mid(HERODES)).name).toBe("Istana Herodes");
    expect(placeName(GOLGOTA.x, GOLGOTA.z).name).toBe("Golgota");
    expect(placeName(KUBUR.x, KUBUR.z).name).toBe("Kubur di Taman");
    expect(insideWall(...mid(ANTONIA))).toBe(true);
    expect(insideWall(...mid(HERODES))).toBe(true);
    expect(insideWall(GOLGOTA.x, GOLGOTA.z)).toBe(false); // disalibkan di luar kota (Ibrani 13:12)
    expect(insideWall(KUBUR.x, KUBUR.z)).toBe(false);
    expect(ANTONIA.x1).toBeLessThan(TEMPLE.x - TEMPLE.w / 2 + 12); // di sudut barat laut Bait Allah
    expect(ANTONIA.z1).toBeLessThanOrEqual(TEMPLE.z - TEMPLE.d / 2);
  });
  it("peta kota: bukit dan lembah sesuai Yerusalem zaman Yesus", () => {
    const atas = REGIONS.find((r) => r.name === "Kota Atas")!;
    expect(groundHeight(atas.x, atas.z)).toBeGreaterThan(TEMPLE.h);                 // Kota Atas lebih tinggi dari pelataran
    expect(groundHeight(PLAZA.x, PLAZA.z)).toBeLessThan(TEMPLE.h);                   // pasar di dasar Lembah Tiropeon
    expect(groundHeight(SILOAM.x, SILOAM.z)).toBeLessThan(groundHeight(PLAZA.x, PLAZA.z)); // Siloam titik rendah
    expect(groundHeight(112, -40)).toBeLessThan(0);                                  // Lembah Kidron
    expect(groundHeight(196, -30)).toBeGreaterThan(TEMPLE.h + 10);                   // Bukit Zaitun paling tinggi
    expect(groundHeight(196, -30)).toBeGreaterThan(groundHeight(atas.x, atas.z));    // ... lebih tinggi dari Kota Atas
    // Taman Getsemani: teras landai di kaki Bukit Zaitun (kemiringan di dalam taman di bawah 20 derajat)
    for (let x = GETHSEMANE.x - 10; x <= GETHSEMANE.x + 10; x += 1) for (let z = GETHSEMANE.z - 10; z <= GETHSEMANE.z + 10; z += 1) {
      const slope = Math.hypot(groundHeight(x + 0.5, z) - groundHeight(x - 0.5, z), groundHeight(x, z + 0.5) - groundHeight(x, z - 0.5));
      expect(slope).toBeLessThan(Math.tan((20 * Math.PI) / 180));
    }
    expect(heightAt(TEMPLE.x, TEMPLE.z)).toBe(TEMPLE.h);                             // berdiri di atas pelataran
    expect(insideWall(PLAZA.x, PLAZA.z)).toBe(true);
    expect(insideWall(GETHSEMANE.x, GETHSEMANE.z)).toBe(false);
    // Tangga: ujung atas setinggi pelataran, ujung bawah setinggi tanah
    STAIRS.forEach((st) => {
      const ux = (st.x2 - st.x1), uz = (st.z2 - st.z1), len = Math.hypot(ux, uz);
      expect(heightAt(st.x1 + ux / len * 0.5, st.z1 + uz / len * 0.5)).toBeGreaterThan(TEMPLE.h - 1);
      expect(Math.abs(heightAt(st.x2 - ux / len * 0.3, st.z2 - uz / len * 0.3) - groundHeight(st.x2, st.z2))).toBeLessThan(1.5);
    });
  });
});

describe("awal minggu (leaderboard mingguan)", () => {
  it("Senin pukul 00.00 WITA", () => {
    // Senin 14 Des 2026 pukul 11.00 WITA -> Senin 14 Des 00.00 WITA = 13 Des 16.00 UTC
    expect(weekStart(new Date(Date.UTC(2026, 11, 14, 3))).toISOString()).toBe("2026-12-13T16:00:00.000Z");
    // Minggu 20 Des 23.59 WITA masih minggu yang sama
    expect(weekStart(new Date(Date.UTC(2026, 11, 20, 15, 59))).toISOString()).toBe("2026-12-13T16:00:00.000Z");
    // Senin 21 Des 00.00 WITA = minggu baru
    expect(weekStart(new Date(Date.UTC(2026, 11, 20, 16, 0))).toISOString()).toBe("2026-12-20T16:00:00.000Z");
    // Minggu dini hari UTC tapi sudah Senin di WITA
    expect(weekStart(new Date(Date.UTC(2026, 11, 13, 17))).toISOString()).toBe("2026-12-13T16:00:00.000Z");
  });
});

describe("pengingat misi harian", () => {
  it("teks pengingat menghitung XP tersisa termasuk bonus", () => {
    expect(reminderText(0)).toBeNull();
    expect(reminderText(1)).toContain("Masih ada 1 misi hari ini");
    expect(reminderText(1)).toContain("+90 XP");
    expect(reminderText(3)).toContain("+150 XP");
  });
  it("jam memakai zona aplikasi (WITA)", () => {
    expect(appHour(new Date(Date.UTC(2026, 11, 14, 8, 0)))).toBe(16);
    expect(appHour(new Date(Date.UTC(2026, 11, 14, 16, 30)))).toBe(0);
  });
});

describe("juara mingguan", () => {
  it("minggu lalu dilihat dari Senin pagi WITA", () => {
    const w = lastWeek(new Date(Date.UTC(2026, 11, 21, 1))); // Senin 21 Des 09.00 WITA
    expect(w.key).toBe("2026-12-14");
    expect(w.start.toISOString()).toBe("2026-12-13T16:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-12-20T16:00:00.000Z");
    expect(w.label).toBe("14–20 Des 2026");
  });
  it("nama minggu lintas bulan dan tahun", () => {
    expect(weekLabelFromKey("2026-11-30")).toBe("30 Nov – 6 Des 2026");
    expect(weekLabelFromKey("2026-12-28")).toBe("28 Des 2026 – 3 Jan 2027");
    expect(weekLabel(lastWeek(new Date(Date.UTC(2026, 11, 21, 1))).start)).toBe(weekLabelFromKey("2026-12-14"));
  });
  it("teks ucapan juara", () => {
    expect(championText(1, "14–20 Des 2026", 700)).toContain("Juara 1 minggu lalu (14–20 Des 2026) dengan +700 XP");
  });
});

describe("lencana Logos World", () => {
  it("17 warga dan 7 tempat", () => {
    expect(DISCOVERY_NAMES.WARGA.size).toBe(17);
    expect(DISCOVERY_NAMES.TEMPAT.size).toBe(7);
  });
  it("lencana hanya bila semua nama sah tercatat", () => {
    const places = [...DISCOVERY_NAMES.TEMPAT];
    expect(badgeEarned("TEMPAT", places.slice(0, 6))).toBe(false);
    expect(badgeEarned("TEMPAT", [...places.slice(0, 6), "Jalan Kota"])).toBe(false);
    expect(badgeEarned("TEMPAT", [...places.slice(0, 6), places[0]!])).toBe(false);
    expect(badgeEarned("TEMPAT", places)).toBe(true);
    expect(badgeEarned("WARGA", [...DISCOVERY_NAMES.WARGA])).toBe(true);
  });
  it("teks notifikasi", () => {
    expect(kotaBadgeText("PEZIARAH")).toContain('lencana "Peziarah"');
  });
});

describe("target uji coba", () => {
  it("persen kemajuan dibatasi 0-100", () => {
    expect(targetPercent(3, 10)).toBe(30);
    expect(targetPercent(150, 100)).toBe(100);
    expect(targetPercent(0, 30)).toBe(0);
    expect(targetPercent(5, 0)).toBe(0);
    expect(TRIAL_TARGETS).toMatchObject({ published: 10, players: 100, weeklyActive: 30 });
  });
  it("bulan dihitung menurut WITA", () => {
    // 31 Des 2026 pukul 20.00 UTC = 1 Jan 2027 pukul 04.00 WITA
    expect(monthKey(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01");
    expect(monthLabel("2027-02")).toBe("Feb 2027");
  });
  it("terbit per bulan: 6 bulan terakhir termasuk lintas tahun, bulan kosong bernilai 0", () => {
    const now = new Date("2027-02-10T03:00:00Z");
    const rows = publishedPerMonth([new Date("2027-02-01T02:00:00Z"), new Date("2026-12-05T02:00:00Z"), new Date("2026-12-20T02:00:00Z"), new Date("2026-01-01T02:00:00Z")], now);
    expect(rows.map((r) => r.key)).toEqual(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(rows.map((r) => r.count)).toEqual([0, 0, 0, 2, 0, 1]);
  });
  it("rata-rata hari dari dibuat sampai terbit", () => {
    expect(averageDays([])).toBeNull();
    expect(averageDays([
      { createdAt: new Date("2026-12-01T00:00:00Z"), publishedAt: new Date("2026-12-04T00:00:00Z") },
      { createdAt: new Date("2026-12-01T00:00:00Z"), publishedAt: new Date("2026-12-11T12:00:00Z") }
    ])).toBe(6.8);
  });
});

describe("roleLabel", () => {
  it("menampilkan PEMBUAT_GAME sebagai Pembuat Soal, peran lain tanpa garis bawah", () => {
    expect(roleLabel("PEMBUAT_GAME")).toBe("PEMBUAT SOAL");
    expect(roleLabel("PEMBUAT_MATERI")).toBe("PEMBUAT MATERI");
    expect(roleLabel("KETUA_TIM")).toBe("KETUA TIM");
    expect(roleLabel(undefined)).toBe("MEMBER");
    expect(roleLabel("USER")).toBe("PEMAIN");
  });
});

describe("contohToken (contoh soal halaman depan)", () => {
  it("hanya cocok untuk soal yang sama", () => {
    const token = contohToken(5);
    expect(token).toHaveLength(32);
    expect(cekContohToken(5, token)).toBe(true);
    expect(cekContohToken(6, token)).toBe(false);
  });
  it("menolak tanda yang rusak atau bukan teks", () => {
    expect(cekContohToken(5, "abc")).toBe(false);
    expect(cekContohToken(5, null)).toBe(false);
    expect(cekContohToken(0, contohToken(0))).toBe(false);
  });
});

// ---------- Kota sekitar Yerusalem (public/js/kota-desa.js) ----------
import { DESA_LIST, DESA_KEYS, YERUSALEM_EXITS, routeOf, travelTime, desaPlaceName, desaSpawn, yerusalemSpawn, isDesaKey } from "../../public/js/kota-desa.js";
describe("kota sekitar Yerusalem", () => {
  const ends = (k: string) => (k === "yerusalem" ? YERUSALEM_EXITS.map((e) => e.to) : DESA_LIST[k as keyof typeof DESA_LIST].exits.map((e) => e.to));
  it("setiap jalan bisa dilalui pulang-pergi dan jaraknya tercatat", () => {
    expect(DESA_KEYS.length).toBe(5);
    for (const k of ["yerusalem", ...DESA_KEYS]) {
      for (const to of ends(k)) {
        expect(to === "yerusalem" || isDesaKey(to)).toBe(true);
        // ada jalan kembali (kecuali jalan pintas Yerikho -> Yerusalem; pulangnya lewat Betania)
        if (!(k === "yerikho" && to === "yerusalem")) expect(ends(to)).toContain(k);
        expect(routeOf(k, to).km).toBeGreaterThan(0);
        expect(routeOf(k, to).via.length).toBeGreaterThan(0);
      }
    }
    // setiap kota bisa dicapai dari Yerusalem (langsung atau lewat kota lain)
    const seen = new Set(["yerusalem"]); const queue = ["yerusalem"];
    while (queue.length) for (const to of ends(queue.shift()!)) if (!seen.has(to)) { seen.add(to); queue.push(to); }
    DESA_KEYS.forEach((k) => expect(seen.has(k)).toBe(true));
  });
  it("tempat kisah, warga, jalan keluar, dan titik tiba ada di dalam batas peta", () => {
    for (const k of DESA_KEYS) {
      const d = DESA_LIST[k];
      const inside = (x: number, z: number) => expect(Math.hypot(x, z)).toBeLessThan(d.world - 2);
      d.kisah.forEach((p) => { inside(p.x, p.z); expect(desaPlaceName(d, p.x, p.z).name).toBe(p.title); expect(p.text.length).toBeGreaterThan(0); expect(p.ref).toMatch(/\d/); });
      d.people.forEach((p) => inside(p.x, p.z));
      d.exits.forEach((e) => { inside(e.x, e.z); const [x, z] = desaSpawn(d, e.to); inside(x, z); });
      expect(d.village(d.plaza.x, d.plaza.z)).toBe(true);
      expect(desaPlaceName(d, d.plaza.x, d.plaza.z).name).toBe(d.name);
      expect(Number.isFinite(d.ground(0, 0))).toBe(true);
    }
    YERUSALEM_EXITS.forEach((e) => { expect(Math.hypot(e.x, e.z)).toBeLessThan(WORLD - 2); expect(yerusalemSpawn(e.to)).not.toBeNull(); });
    expect(yerusalemSpawn("yerikho")).not.toBeNull(); // dari Yerikho tiba lewat jalan Betania
    expect(yerusalemSpawn(null)).toBeNull();
  });
  it("suasana kampung (tungku, pengirikan, kandang) ada di peta dan tidak menimpa tempat kisah atau gedung", () => {
    for (const k of DESA_KEYS) {
      const d = DESA_LIST[k];
      expect(d.life.courtyards).toBeGreaterThan(0);
      // pemeras zaitun tidak wajib: Yerikho di lembah rendah adalah kota kurma dan balsam
      for (const jenis of ["tungku", "pengirikan", "kandang"]) expect(d.life.items.some((i) => i[0] === jenis)).toBe(true);
      for (const [, x, z] of d.life.items) {
        expect(Math.hypot(x, z)).toBeLessThan(d.world - 10);
        for (const t of d.kisah) expect(Math.hypot(x - t.x, z - t.z)).toBeGreaterThan(t.r);
        for (const g of [d.games.belajar, d.games.diskusi]) expect(Math.hypot(x - g.x, z - g.z)).toBeGreaterThan(8);
      }
      for (const [x, z] of d.life.fences) expect(Math.hypot(x, z)).toBeLessThan(d.world - 2); // bagian pagar di luar batas peta otomatis tidak dibangun
    }
    // Yerikho kota besar: istana Herodes dan reruntuhan Yerikho lama; Betlehem: Herodium di cakrawala
    expect(DESA_LIST.yerikho.kisah.map((t) => t.key)).toEqual(expect.arrayContaining(["istanaHerodes", "yerikhoLama"]));
    expect(DESA_LIST.yerikho.life.balsam).toBeDefined();
    expect(DESA_LIST.yerikho.life.cukai).toBeDefined();
    const h = DESA_LIST.betlehem.life.herodium!;
    expect(Math.hypot(h.x, h.z)).toBeGreaterThan(DESA_LIST.betlehem.world);
  });
  it("waktu tempuh: keledai lebih cepat dari jalan kaki", () => {
    expect(travelTime(3, "kaki")).toBe("40 menit");
    expect(travelTime(22, "kaki")).toBe("4 jam 55 menit");
    expect(travelTime(1, "keledai")).toBe("10 menit");
  });
});

import { belajarXp, belajarBintang, BELAJAR_SOAL } from "../utils/rumahBelajar";
import { SOAL_KOTA_SEKITAR } from "../db/seed/soalKotaSekitar";
import { checkAndBuildCrossword } from "../utils/crosswordRules";
describe("gedung permainan kota sekitar Yerusalem", () => {
  it("XP Rumah Belajar: 2 per benar, +10 sempurna, hanya sekali sehari", () => {
    expect(belajarXp(10, 10, false)).toBe(30);
    expect(belajarXp(4, 10, false)).toBe(8);
    expect(belajarXp(0, 10, false)).toBe(0);
    expect(belajarXp(10, 10, true)).toBe(0);
    expect(belajarXp(12, 10, false)).toBe(30); // tidak bisa lebih dari jumlah soal
    expect(belajarBintang(10, 10)).toBe(3);
    expect(belajarBintang(8, 10)).toBe(2);
    expect(belajarBintang(5, 10)).toBe(1);
    expect(belajarBintang(4, 10)).toBe(0);
  });
  it("setiap kota punya Rumah Belajar dan lingkaran diskusi yang tidak menimpa tempat lain", () => {
    for (const k of DESA_KEYS) {
      const d = DESA_LIST[k];
      const spots = [d.games.belajar, d.games.diskusi];
      expect(Math.hypot(spots[0]!.x - spots[1]!.x, spots[0]!.z - spots[1]!.z)).toBeGreaterThan(20);
      for (const g of spots) {
        expect(Math.hypot(g.x - d.plaza.x, g.z - d.plaza.z)).toBeGreaterThan(d.plaza.r + 8);
        for (const t of d.kisah) expect(Math.hypot(g.x - t.x, g.z - t.z)).toBeGreaterThan(t.r + 8);
        for (const e of d.exits) expect(Math.hypot(g.x - e.x, g.z - e.z)).toBeGreaterThan(20);
      }
      const people = d.games.diskusi.people;
      expect(people.length).toBe(5);
      expect(people.filter((p) => p.head).length).toBe(1);
      expect(people[0]!.head).toBe(true);
      people.slice(1).forEach((p) => expect(p.ask?.length).toBeGreaterThan(0));
    }
  });
  it("soal setiap kota lengkap dan TTS-nya bisa disilangkan", () => {
    for (const k of DESA_KEYS) {
      const isi = SOAL_KOTA_SEKITAR[k];
      expect(isi.quiz.length).toBeGreaterThanOrEqual(BELAJAR_SOAL);
      for (const q of isi.quiz) {
        const opsi = [q.a, q.b, q.c, q.d];
        expect(new Set(opsi).size).toBe(4);
        expect(["A", "B", "C", "D"]).toContain(q.benar);
        expect(q.penjelasan).toMatch(/\d+:\d+/); // ada rujukan ayat
      }
      const layout = checkAndBuildCrossword(isi.tts.map((t) => ({ clue: t.petunjuk, answer: t.jawaban, explanation: t.penjelasan })));
      expect(layout.ok).toBe(true);
      isi.tts.forEach((t) => expect(t.petunjuk).toMatch(/\d+:\d+/));
    }
  });
});

import { bacaTempat, gedungPaket, namaTempat, gedungUntuk, paketDiGedung, GEDUNG_LIST } from "../utils/tempatPaket";
describe("tempat Paket Soal (kota dan gedung)", () => {
  it("membaca pilihan kota dan gedung", () => {
    expect(bacaTempat("", "QUIZ")).toEqual({ kota: null, gedung: null });
    expect(bacaTempat(null, "FILL_THE_BLANK")).toEqual({ kota: null, gedung: null });
    expect(bacaTempat("Betania", "QUIZ")).toEqual({ kota: "betania", gedung: null });
    expect(bacaTempat("emaus", "CROSSWORD", "diskusi-warga")).toEqual({ kota: "emaus", gedung: "diskusi-warga" });
    expect(bacaTempat("", "QUIZ", "menara-pantau")).toEqual({ kota: null, gedung: "menara-pantau" });
    expect("error" in bacaTempat("betania", "WORD_SEARCH")).toBe(true);
    expect("error" in bacaTempat("betania", "FILL_THE_BLANK")).toBe(true);
    expect("error" in bacaTempat("roma", "QUIZ")).toBe(true);
    // gedung harus cocok dengan kota dan bentuk soal
    expect("error" in bacaTempat("", "QUIZ", "tembok-nehemia")).toBe(true);
    expect("error" in bacaTempat("betania", "QUIZ", "penjaga-gerbang")).toBe(true);
    expect("error" in bacaTempat("", "QUIZ", "rumah-belajar")).toBe(true);
    expect("error" in bacaTempat("", "QUIZ", "gedung-lain")).toBe(true);
  });
  it("daftar gedung mengikuti kota dan bentuk soal", () => {
    expect(gedungUntuk(null, "QUIZ").map((g) => g.key)).toEqual(["penjaga-gerbang", "menara-pantau", "arena-duel"]);
    expect(gedungUntuk("betlehem", "QUIZ").map((g) => g.key)).toEqual(["rumah-belajar"]);
    expect(gedungUntuk("betlehem", "WORD_SEARCH")).toEqual([]);
    expect(new Set(GEDUNG_LIST.map((g) => g.key)).size).toBe(GEDUNG_LIST.length);
    // paket tanpa gedung = semua gedung bentuk itu di kotanya
    expect(paketDiGedung({ kota: null, gedung: null }, null, "arena-duel")).toBe(true);
    expect(paketDiGedung({ kota: null, gedung: "menara-pantau" }, null, "arena-duel")).toBe(false);
    expect(paketDiGedung({ kota: "emaus", gedung: null }, null, "arena-duel")).toBe(false);
  });
  it("menyebut gedung tempat paket dimainkan", () => {
    expect(gedungPaket("QUIZ", null)).toBe("Penjaga Gerbang, Menara Pantau, dan Arena Duel di Kota Yerusalem");
    expect(gedungPaket("QUIZ", null, "arena-duel")).toBe("Arena Duel di Kota Yerusalem");
    expect(gedungPaket("CROSSWORD", "yerikho")).toBe("Diskusi Warga di Kota Yerikho");
    expect(namaTempat("betlehem")).toBe("Betlehem");
    expect(namaTempat(null)).toBe("Yerusalem");
  });
});

import { bagianHari, cuacaPada, cuacaBerikut, CUACA, WAKTU } from "../../public/js/kota-cuaca.js";
describe("langit Logos World (waktu dan cuaca otomatis)", () => {
  it("bagian hari mengikuti jam", () => {
    expect(bagianHari(4.5)).toBe("subuh");
    expect(bagianHari(7)).toBe("pagi");
    expect(bagianHari(12)).toBe("siang");
    expect(bagianHari(17)).toBe("sore");
    expect(bagianHari(21)).toBe("malam");
    expect(bagianHari(2)).toBe("malam");
    WAKTU.forEach((w) => expect(bagianHari(w.hour)).toBe(w.key));
  });
  it("cuaca mengikuti aturan: terik hanya siang, berubah bertahap, sama untuk semua pemain", () => {
    const BLOK = 20 * 60000, HARI = 86400000;
    const bolehLanjut: Record<string, string[]> = {
      cerah: ["cerah", "berawan", "terik"], terik: ["terik", "cerah"], berawan: ["berawan", "cerah", "hujan"],
      hujan: ["hujan", "berawan", "badai"], badai: ["badai", "hujan"],
    };
    const seen = new Map<string, number>();
    const awal = Date.UTC(2026, 0, 1); // Januari (musim hujan)
    let sebelum: string | null = null; // bersambung antarhari (juga melewati tengah malam)
    for (let hari = 0; hari < 60; hari++) {
      for (let b = 0; b < 72; b++) {
        const ms = awal + hari * HARI + b * BLOK + 5 * 60000;
        const c = cuacaPada(ms);
        seen.set(c, (seen.get(c) ?? 0) + 1);
        const jam = (b * BLOK) / 3600000;
        if (c === "terik") expect(bagianHari(jam)).toBe("siang");
        if (sebelum) expect(bolehLanjut[sebelum]).toContain(c);
        sebelum = c;
      }
      // dalam satu blok 20 menit cuacanya sama
      expect(cuacaPada(awal + hari * HARI + 30 * 60000)).toBe(cuacaPada(awal + hari * HARI + 39 * 60000));
    }
    CUACA.forEach((c) => expect(seen.get(c.key) ?? 0).toBeGreaterThan(0));
    expect((seen.get("badai") ?? 0) / (60 * 72)).toBeLessThan(0.1); // badai jarang
    // musim kemarau (Juli): hampir tidak pernah hujan
    let hujanKemarau = 0;
    const juli = Date.UTC(2026, 6, 1);
    for (let i = 0; i < 30 * 72; i++) if (["hujan", "badai"].includes(cuacaPada(juli + i * BLOK))) hujanKemarau++;
    expect(hujanKemarau / (30 * 72)).toBeLessThan(0.03);
    // terik tidak mungkin di luar siang, cerah tidak langsung menjadi hujan
    for (let r = 0; r < 1; r += 0.05) {
      expect(cuacaBerikut("cerah", r, 21, 1)).not.toBe("terik");
      expect(["hujan", "badai"]).not.toContain(cuacaBerikut("cerah", r, 12, 1));
      expect(cuacaBerikut("terik", r, 16, 1)).toBe("cerah");
    }
  });
});
