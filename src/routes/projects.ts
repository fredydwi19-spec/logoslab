import { Elysia, t } from "elysia";
import { db } from "../db/db";
import { projects, questionBank, reviewsHistory, notifications, users, userScores, gameFillTheBlank, gameWordSearch, gameCrossword, materiContents, materialSections, materialGlossary, achievements, materiReadProgress, userJournals, gamePlayLogs, materialAccessLogs, projectChats } from "../db/schema";
import { eq, and, desc, inArray, gte } from "drizzle-orm";
import { jwt } from "@elysiajs/jwt";
import { toLevel, findMissingLevel, firstEditableLevel, isProjectTeam, publicQuizQuestion, publicFtbQuestion, publicCrosswordClues } from "../utils/level";
import { checkPaket, describeIssue } from "../../public/js/pedoman-soal.js";
import { soalSimpanError, SKOR_TINGKAT } from "../utils/simpanSoal";
import { adalahRekan, rekanPaket } from "../services/kanvasService";
import { copyPaketToBank, removePaketFromBank } from "../utils/paketBank";
import { clearPaketKota } from "../utils/paketKota";
import { bacaTempat, gedungPaket } from "../utils/tempatPaket";
import { saveMateriFile, allowedFileTypes, isValidMateriFileUrl, removeUnusedMateriFiles, removeMateriFolder } from "../utils/materiUpload";

// Nilai minimal lulus level: angka bulat 1–100. Kosong = pakai nilai bawaan. Tidak valid = null.
// Isi materi (lampiran, section, glosarium) hanya boleh dibaca tim proyek, atau siapa pun jika materi sudah terbit.
async function materiReadDenied(projectId: number, user: any): Promise<Response | null> {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project || project.type !== "MATERI") return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });
  if (project.status !== "PUBLISHED" && !isProjectTeam(user, project)) {
    return new Response(JSON.stringify({ error: "Akses Ditolak" }), { status: 403 });
  }
  return null;
}

const GAME_TYPES = ["QUIZ", "FILL_THE_BLANK", "WORD_SEARCH", "CROSSWORD"];
const MATERI_TYPES = ["TEKS", "VIDEO", "MANUAL"];
// Akun sistem Logos AI berperan PAKAR untuk menulis di Diskusi Proyek, tetapi tidak bisa mereview proyek
const SYSTEM_USERNAMES = ["logos_ai"];


// Cek isian proyek dari Ketua: judul, jenis, Pembuat sesuai bidang, dan Pakar wajib. Mengembalikan pesan error atau null.
async function validateProjectInput(input: { title: unknown; type: unknown; gameType: unknown; materiType: unknown; idPembuat: unknown; idPakar: unknown }): Promise<string | null> {
  const title = String(input.title ?? "").trim();
  if (!title) return "Judul proyek wajib diisi.";
  if (title.length > 255) return "Judul proyek maksimal 255 karakter.";
  if (input.type !== "GAME" && input.type !== "MATERI") return "Jenis proyek harus GAME atau MATERI.";
  if (input.type === "GAME" && !GAME_TYPES.includes(String(input.gameType))) return "Pilih jenis game.";
  if (input.type === "MATERI" && !MATERI_TYPES.includes(String(input.materiType))) return "Pilih jenis materi.";

  const findUser = async (id: unknown) => {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) return null;
    const [u] = await db.select({ role: users.role, username: users.username }).from(users).where(eq(users.id, n));
    return u ?? null;
  };
  const pembuatRole = input.type === "GAME" ? "PEMBUAT_GAME" : "PEMBUAT_MATERI";
  const pembuat = await findUser(input.idPembuat);
  if (!pembuat || pembuat.role !== pembuatRole) return `Pilih ${input.type === "GAME" ? "Pembuat Soal" : "Pembuat Materi"} sebagai PIC.`;
  const pakar = await findUser(input.idPakar);
  if (!pakar || pakar.role !== "PAKAR" || SYSTEM_USERNAMES.includes(pakar.username ?? "")) return "Pilih Pakar untuk proyek ini.";
  return null;
}

// Lampiran materi: file diunggah lewat POST /api/projects/:id/materi-upload (disimpan di public/uploads/materi/<id>/),
// lalu daftar lampiran disimpan lewat POST /api/projects/:id/materi-content. Tautan sematan hanya https://
// agar tautan berbahaya (misalnya javascript:) tidak bisa dijalankan di browser Pakar/Ketua/pemain.
const MAX_MATERI_CONTENTS = 50;
const MATERI_EDITABLE = ["DRAFT", "REVISI_PAKAR", "REVISI_KETUA"];

async function materiContentError(projectId: number, item: any, index: number): Promise<string | null> {
  const label = `Konten ke-${index + 1}`;
  const contentType = String(item?.contentType ?? "");
  const fileUrl = String(item?.fileUrl ?? "");
  if (contentType === "EMBED_URL") {
    try {
      if (new URL(fileUrl).protocol === "https:") return null;
    } catch {}
    return `${label}: tautan sematan harus diawali https://`;
  }
  if (await isValidMateriFileUrl(projectId, fileUrl, contentType)) return null;
  return `${label}: file tidak ditemukan atau jenisnya tidak sesuai. Unggah ulang file tersebut.`;
}

// Teks notifikasi penugasan sesuai jenis proyek (proyek GAME = Paket Soal)
const projectKind = (type: string) => (type === "MATERI" ? "proyek materi" : "Paket Soal");

function parsePassPercentage(value: unknown, fallback: number): number | null {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
}

// Masalah wajib (galat) Pedoman Soal pada isi paket. Paket lama yang sudah terbit hanya diperiksa pada level barunya.
async function getPedomanErrors(projectId: number, gameType: string, afterLevel = 0) {
  const parse = (raw: string) => { try { return JSON.parse(raw); } catch { return []; } };
  if (gameType === "QUIZ" || gameType === "FILL_THE_BLANK") {
    const rows = gameType === "QUIZ"
      ? await db.select().from(questionBank).where(eq(questionBank.projectId, projectId)).orderBy(questionBank.level, questionBank.id)
      : (await db.select().from(gameFillTheBlank).where(eq(gameFillTheBlank.projectId, projectId)).orderBy(gameFillTheBlank.level, gameFillTheBlank.id))
          .map(r => ({ ...r, answers: parse(r.answers) }));
    return checkPaket(gameType, rows.filter(r => r.level > afterLevel)).errors;
  }
  if (gameType === "WORD_SEARCH" || gameType === "CROSSWORD") {
    const rows = gameType === "WORD_SEARCH"
      ? await db.select({ level: gameWordSearch.level, items: gameWordSearch.words }).from(gameWordSearch).where(eq(gameWordSearch.projectId, projectId))
      : await db.select({ level: gameCrossword.level, items: gameCrossword.clues }).from(gameCrossword).where(eq(gameCrossword.projectId, projectId));
    return rows.filter(r => r.level > afterLevel).flatMap(r => checkPaket(gameType, parse(r.items)).errors);
  }
  return [];
}

// Level tertinggi yang berisi konten game (minimal 1)
async function getHighestContentLevel(projectId: number, gameType: string | null): Promise<number> {
  const table = gameType === "QUIZ" ? questionBank
    : gameType === "FILL_THE_BLANK" ? gameFillTheBlank
    : gameType === "WORD_SEARCH" ? gameWordSearch
    : gameType === "CROSSWORD" ? gameCrossword
    : null;
  if (!table) return 1;
  const rows: { level: number }[] = await db.select({ level: table.level }).from(table as any).where(eq(table.projectId, projectId));
  return Math.max(1, ...rows.map(r => r.level));
}

export const projectRoutes = new Elysia({ prefix: "/api/projects" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .onBeforeHandle(async ({ jwt, cookie, request }) => {
    const url = new URL(request.url);
    const path = url.pathname;
    
    // Allow public access to gameplay routes
    if (request.method === "GET" && path.match(/^\/api\/projects\/\d+$/)) return;
    if (request.method === "POST" && path.match(/^\/api\/projects\/\d+\/submit$/)) return;

    const auth = cookie.auth;
    if (!auth?.value) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }
    const payload = await jwt.verify(auth.value as string);
    if (!payload) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }
  })
  .derive(async ({ jwt, cookie }) => {
    const auth = cookie.auth;
    const payload = auth?.value ? await jwt.verify(auth.value as string) : null;
    return { user: payload as any };
  })
  // Create Project (Ketua Tim)
  .post("/", async ({ body, user }) => {
    if (user.role !== "KETUA_TIM") {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const { title, description, instructions, gameType, type, materiType, deadline, idPembuat, idPakar } = body as any;
    const projectType = type || "GAME";

    const invalid = await validateProjectInput({ title, type: projectType, gameType, materiType, idPembuat, idPakar });
    if (invalid) {
      return new Response(JSON.stringify({ error: invalid }), { status: 400 });
    }

    const passPercentage = parsePassPercentage((body as any).passPercentage, 70);
    if (passPercentage === null) {
      return new Response(JSON.stringify({ error: "Nilai minimal lulus harus berupa angka bulat 1–100" }), { status: 400 });
    }
    // Tempat paket dipakai: kota (Yerusalem = null, atau satu kota sekitar untuk Quiz/TTS) dan gedung (null = semua gedung bentuk soal itu)
    const tempat = projectType === "GAME" ? bacaTempat((body as any).kota, gameType, (body as any).gedung) : { kota: null, gedung: null };
    if ("error" in tempat) return new Response(JSON.stringify({ error: tempat.error }), { status: 400 });

    const [result] = await db.insert(projects).values({
      title: String(title).trim(),
      description,
      instructions,
      gameType: projectType === "GAME" ? gameType : null,
      type: projectType,
      materiType: projectType === "MATERI" ? materiType : null,
      deadline: deadline ? new Date(deadline) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      idPembuat: Number(idPembuat),
      idPakar: Number(idPakar),
      passPercentage,
      kota: tempat.kota,
      gedung: tempat.gedung,
      status: "DRAFT"
    });

    // Notifikasi penugasan untuk Pembuat dan Pakar
    await db.insert(notifications).values([
      { userId: Number(idPembuat), message: `Anda mendapat penugasan ${projectKind(projectType)} baru: ${String(title).trim()}`, projectId: result.insertId },
      { userId: Number(idPakar), message: `Anda ditunjuk sebagai Pakar untuk ${projectKind(projectType)}: ${String(title).trim()}`, projectId: result.insertId },
    ]);

    return { success: true, projectId: result.insertId };
  })
  // Get Projects by Role
  .get("/", async ({ user }) => {
    let projectList: any[] = [];
    if (user.role === "PEMBUAT_GAME" || user.role === "PEMBUAT_MATERI") {
      projectList = await db.select().from(projects).where(eq(projects.idPembuat, user.id));
    } else if (user.role === "PAKAR") {
      projectList = await db.select().from(projects).where(eq(projects.idPakar, user.id));
    } else if (user.role === "KETUA_TIM") {
      projectList = await db.select().from(projects);
    } else if (user.role === "USER") {
      projectList = await db.select().from(projects).where(eq(projects.status, "PUBLISHED"));
    }
    return { success: true, data: projectList };
  })
  // Get Project Details
  .get("/:id", async ({ params: { id }, user }) => {
    const [projectWithPics] = await db.select({
      id: projects.id,
      title: projects.title,
      description: projects.description,
      instructions: projects.instructions,
      gameType: projects.gameType,
      type: projects.type,
      materiType: projects.materiType,
      status: projects.status,
      deadline: projects.deadline,
      idPembuat: projects.idPembuat,
      idPakar: projects.idPakar,
      category: projects.category,
      passPercentage: projects.passPercentage,
      publishedLevelCount: projects.publishedLevelCount,
      levelReviewStatus: projects.levelReviewStatus,
      kota: projects.kota,
      gedung: projects.gedung,
      pembuatName: users.name,
    })
    .from(projects)
    .leftJoin(users, eq(projects.idPembuat, users.id))
    .where(eq(projects.id, Number(id)));

    if (!projectWithPics) {
      return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });
    }

    // Get Pakar Name separately or with another join
    const [pakarData] = await db.select({ name: users.name })
      .from(users)
      .where(eq(users.id, projectWithPics.idPakar || 0));

    const project = { 
      ...projectWithPics, 
      pembuatName: projectWithPics.pembuatName || "Belum Ditentukan",
      pakarName: pakarData?.name || "Belum Ditentukan"
    };

    if (!project) {
      return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });
    }

    // Selain anggota tim proyek, hanya game terbit yang boleh dibuka, dan hanya level yang sudah terbit
    // Rekan paket (Studio Paket tahap 2) ikut dihitung anggota tim: boleh membuka dan menulis di editor
    const sebagaiRekan = !!user && user.role === "PEMBUAT_GAME" && user.id !== project.idPembuat && await adalahRekan(project.id, Number(user.id));
    const isTeam = isProjectTeam(user, project) || sebagaiRekan;
    if (!isTeam && project.status !== "PUBLISHED") {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    let questions: any[] = [];
    if (project.gameType === "QUIZ") {
      questions = await db.select().from(questionBank).where(eq(questionBank.projectId, Number(id))).orderBy(questionBank.level, questionBank.id);
    } else if (project.gameType === "FILL_THE_BLANK") {
      const qData = await db.select().from(gameFillTheBlank).where(eq(gameFillTheBlank.projectId, Number(id))).orderBy(gameFillTheBlank.level, gameFillTheBlank.id);
      questions = qData.map(q => ({
        ...q,
        answers: JSON.parse(q.answers)
      }));
    } else if (project.gameType === "WORD_SEARCH") {
      const [wsData] = await db.select().from(gameWordSearch).where(eq(gameWordSearch.projectId, Number(id))).orderBy(gameWordSearch.level);
      if (wsData && wsData.words) {
        try {
          questions = JSON.parse(wsData.words);
        } catch (e) {
          questions = [];
        }
      }
    } else if (project.gameType === "CROSSWORD") {
      const [cwData] = await db.select().from(gameCrossword).where(eq(gameCrossword.projectId, Number(id))).orderBy(gameCrossword.level);
      if (cwData && cwData.clues) {
        try {
          questions = JSON.parse(cwData.clues);
        } catch (e) {
          questions = [];
        }
      }
    }

    if (!isTeam && (project.gameType === "QUIZ" || project.gameType === "FILL_THE_BLANK")) {
      questions = questions.filter(q => q.level <= project.publishedLevelCount);
    }
    // Pemain tidak menerima kunci jawaban; jawaban dicek lewat /api/projects/:id/levels/:level/answer
    if (!isTeam) {
      if (project.gameType === "QUIZ") questions = questions.map(publicQuizQuestion);
      else if (project.gameType === "FILL_THE_BLANK") questions = questions.map(publicFtbQuestion);
      else if (project.gameType === "CROSSWORD") questions = publicCrosswordClues(questions);
    }

    let materiContentsData: any[] = [];
    let materialSectionsData: any[] = [];
    let materialGlossaryData: any[] = [];
    if (project.type === "MATERI") {
      if (project.materiType === "MANUAL") {
        materialSectionsData = await db.select().from(materialSections).where(eq(materialSections.projectId, Number(id))).orderBy(materialSections.sortOrder);
        materialGlossaryData = await db.select().from(materialGlossary).where(eq(materialGlossary.projectId, Number(id)));
      } else {
        materiContentsData = await db.select().from(materiContents).where(eq(materiContents.projectId, Number(id))).orderBy(materiContents.sortOrder);
      }
    }

    const history = await db.select({
      id: reviewsHistory.id,
      feedback: reviewsHistory.feedback,
      statusGiven: reviewsHistory.statusGiven,
      createdAt: reviewsHistory.createdAt,
      reviewerName: users.name,
      reviewerRole: users.role
    })
    .from(reviewsHistory)
    .leftJoin(users, eq(reviewsHistory.reviewerId, users.id))
    .where(eq(reviewsHistory.projectId, Number(id)))
    .orderBy(desc(reviewsHistory.createdAt));

    // Menulis Bersama: peran di editor dan daftar rekan (hanya untuk tim)
    const kolaborasi = isTeam && project.type === "GAME"
      ? { peranSunting: project.idPembuat === Number(user?.id) ? "PEMBUAT" : sebagaiRekan ? "REKAN" : null, rekan: await rekanPaket(project.id) }
      : {};
    return { success: true, data: { ...project, ...kolaborasi, questions, materiContents: materiContentsData, materialSections: materialSectionsData, materialGlossary: materialGlossaryData, history } };
  })
  // Update Status / Review
  .post("/:id/review", async ({ params: { id }, body, user }) => {
    const { statusGiven, feedback } = body as any;
    const projectId = Number(id);

    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });

    // Game terbit yang sedang menambah level: alur review berjalan di levelReviewStatus, status proyek tetap PUBLISHED
    const isNewLevelReview = project.status === "PUBLISHED";
    const currentStatus = isNewLevelReview ? project.levelReviewStatus : project.status;
    if (!currentStatus) {
      return new Response(JSON.stringify({ error: "Tidak ada level baru yang sedang dikerjakan pada game ini." }), { status: 400 });
    }
    const subject = isNewLevelReview ? `level baru proyek "${project.title}"` : `proyek "${project.title}"`;

    let newStatus: string = currentStatus;
    let targetUserId = project.idPembuat;
    let notificationMsg = "";

    // Pakar dan Ketua hanya boleh memberi keputusan ACCEPT atau REVISI; revisi wajib disertai catatan
    if (user.role === "PAKAR" || user.role === "KETUA_TIM") {
      if (statusGiven !== "ACCEPT" && statusGiven !== "REVISI") {
        return new Response(JSON.stringify({ error: "Keputusan review harus ACCEPT atau REVISI." }), { status: 400 });
      }
      if (statusGiven === "REVISI" && !String(feedback ?? "").trim()) {
        return new Response(JSON.stringify({ error: "Tuliskan catatan revisi untuk Pembuat." }), { status: 400 });
      }
    }

    if (user.role === "PAKAR") {
      // Hanya Pakar yang ditugaskan di proyek ini
      if (project.idPakar !== user.id) {
        return new Response(JSON.stringify({ error: "Anda bukan Pakar yang ditugaskan untuk proyek ini." }), { status: 403 });
      }
      if (!["REVIEW_PAKAR", "REVISI_PAKAR"].includes(currentStatus)) {
        return new Response(JSON.stringify({ error: "Proyek tidak dalam antrean review Pakar" }), { status: 400 });
      }

      if (statusGiven === "ACCEPT") {
        newStatus = "ACCEPTED_PAKAR";
        targetUserId = 0; // Notify Ketua Tim (fetched below)
        notificationMsg = `Pakar telah menyetujui ${subject}. Silakan lakukan review akhir.`;
      } else if (statusGiven === "REVISI") {
        newStatus = "REVISI_PAKAR";
        targetUserId = project.idPembuat;
        notificationMsg = `Pakar membutuhkan revisi pada ${subject}. Mohon cek feedback dari Pakar.`;
      }

      // If ACCEPT, notify Ketua Tim
      if (statusGiven === "ACCEPT") {
        const [ketuaTim] = await db.select().from(users).where(eq(users.role, "KETUA_TIM")).limit(1);
        targetUserId = ketuaTim?.id || 0;
      }
    } else if (user.role === "KETUA_TIM") {
      if (!["ACCEPTED_PAKAR", "REVIEW_KETUA", "REVISI_KETUA"].includes(currentStatus)) {
        return new Response(JSON.stringify({ error: "Proyek belum disetujui Pakar atau tidak dalam antrean Ketua" }), { status: 400 });
      }

      if (statusGiven === "ACCEPT") {
        newStatus = "PUBLISHED";
        targetUserId = project.idPembuat;
        notificationMsg = project.type === "GAME"
          ? `Selamat! Paket Soal "${project.title}" telah terbit. Soalnya sudah masuk Bank Soal dan dimainkan di gedung Logos World.`
          : `Selamat! Materi "${project.title}" telah di-publish oleh Ketua Tim.`;
      } else if (statusGiven === "REVISI") {
        newStatus = "REVISI_KETUA";
        targetUserId = project.idPembuat;
        notificationMsg = `Ketua Tim membutuhkan revisi pada ${subject}. Mohon cek feedback.`;
      }
    } else if (user.role === "PEMBUAT_GAME" || user.role === "PEMBUAT_MATERI") {
      // Hanya Pembuat yang ditugaskan di proyek ini
      if (project.idPembuat !== user.id) {
        return new Response(JSON.stringify({ error: "Anda bukan Pembuat yang ditugaskan untuk proyek ini." }), { status: 403 });
      }
      if (!["DRAFT", "REVISI_PAKAR", "REVISI_KETUA"].includes(currentStatus)) {
        return new Response(JSON.stringify({ error: "Hanya proyek Draft atau Revisi yang bisa dikirim" }), { status: 400 });
      }
      // Tanpa Pakar, proyek akan tertahan di antrean review selamanya
      if (!project.idPakar) {
        return new Response(JSON.stringify({ error: "Proyek ini belum punya Pakar. Minta Ketua Tim memilih Pakar lebih dulu." }), { status: 400 });
      }

      // Materi: wajib ada isi. MANUAL = minimal satu sub-bab berisi teks; TEKS/VIDEO = minimal satu file/tautan
      if (project.type === "MATERI") {
        if (project.materiType === "MANUAL") {
          const sections = await db.select({ content: materialSections.content }).from(materialSections).where(eq(materialSections.projectId, projectId));
          if (!sections.some(s => (s.content ?? "").trim())) {
            return new Response(JSON.stringify({ error: "Materi belum berisi sub-bab. Tulis minimal satu sub-bab sebelum dikirim." }), { status: 400 });
          }
        } else {
          const [file] = await db.select({ id: materiContents.id }).from(materiContents).where(eq(materiContents.projectId, projectId)).limit(1);
          if (!file) {
            return new Response(JSON.stringify({ error: "Materi belum berisi file atau tautan. Unggah minimal satu konten sebelum dikirim." }), { status: 400 });
          }
        }
      }

      // Quiz & Fill the Blank: setiap level 1..N wajib berisi minimal satu soal
      if (project.gameType === "QUIZ" || project.gameType === "FILL_THE_BLANK") {
        const table = project.gameType === "QUIZ" ? questionBank : gameFillTheBlank;
        const rows = await db.select({ level: table.level }).from(table).where(eq(table.projectId, projectId));
        if (rows.length === 0) {
          return new Response(JSON.stringify({ error: "Paket belum berisi soal. Tulis minimal 1 soal sebelum dikirim." }), { status: 400 });
        }
        const missingLevel = findMissingLevel(rows.map(r => r.level));
        if (missingLevel !== null) {
          return new Response(JSON.stringify({ error: `Level ${missingLevel} belum berisi soal.` }), { status: 400 });
        }
      }

      // Word Search & TTS: setiap level 1..N wajib punya grid berisi minimal satu kata/clue
      if (project.gameType === "WORD_SEARCH" || project.gameType === "CROSSWORD") {
        const isWordSearch = project.gameType === "WORD_SEARCH";
        const itemName = isWordSearch ? "kata" : "clue";
        const rows = isWordSearch
          ? (await db.select({ level: gameWordSearch.level, items: gameWordSearch.words }).from(gameWordSearch).where(eq(gameWordSearch.projectId, projectId)))
          : (await db.select({ level: gameCrossword.level, items: gameCrossword.clues }).from(gameCrossword).where(eq(gameCrossword.projectId, projectId)));
        const filledLevels = rows.filter(r => {
          try { return JSON.parse(r.items).length > 0; } catch { return false; }
        }).map(r => r.level);
        if (filledLevels.length === 0) {
          return new Response(JSON.stringify({ error: `Minimal harus ada 1 ${itemName} yang disimpan sebelum dikirim.` }), { status: 400 });
        }
        const highestLevel = Math.max(...rows.map(r => r.level));
        for (let level = 1; level <= highestLevel; level++) {
          if (!filledLevels.includes(level)) {
            return new Response(JSON.stringify({ error: `Level ${level} belum berisi ${itemName}.` }), { status: 400 });
          }
        }
      }

      // Pedoman Soal: isi paket wajib memenuhi pedoman bentuk soalnya (aturan yang sama dengan editor)
      if (project.gameType) {
        const issues = await getPedomanErrors(projectId, project.gameType, isNewLevelReview ? project.publishedLevelCount : 0);
        if (issues.length) {
          const list = issues.slice(0, 5).map(e => describeIssue(project.gameType!, e)).join(" ");
          return new Response(JSON.stringify({ error: `Paket belum sesuai Pedoman Soal. ${list}${issues.length > 5 ? ` Dan ${issues.length - 5} masalah lain.` : ""}` }), { status: 400 });
        }
      }

      // Level baru wajib benar-benar ada di atas level yang sudah terbit
      if (isNewLevelReview) {
        const highestLevel = await getHighestContentLevel(projectId, project.gameType);
        if (highestLevel <= project.publishedLevelCount) {
          return new Response(JSON.stringify({ error: `Belum ada level baru. Tambahkan minimal satu level di atas Level ${project.publishedLevelCount}.` }), { status: 400 });
        }
      }

      // Selalu ke Pakar dulu, termasuk hasil revisi dari Ketua: isi yang berubah setelah disetujui Pakar
      // harus diperiksa Pakar lagi sebelum terbit
      newStatus = "REVIEW_PAKAR";
      targetUserId = project.idPakar ?? 0;
      notificationMsg = currentStatus === "REVISI_KETUA"
        ? `Pembuat telah menyelesaikan revisi dari Ketua Tim pada ${subject}. Silakan periksa ulang sebelum diteruskan ke Ketua.`
        : `${isNewLevelReview ? "Level baru proyek" : "Proyek"} "${project.title}" siap untuk di-review oleh Pakar.`;
    } else {
      return new Response(JSON.stringify({ error: "Akses Ditolak" }), { status: 403 });
    }

    if (newStatus !== currentStatus) {
      if (newStatus === "PUBLISHED") {
        // Terbit: semua level yang ada saat ini menjadi bisa dimainkan
        const publishedLevelCount = project.type === "GAME" ? await getHighestContentLevel(projectId, project.gameType) : 0;
        // Paket Soal: isinya disalin ke Bank Soal (dengan penyusun dan peninjau) dalam satu transaksi dengan status terbit
        await db.transaction(async (tx) => {
          await tx.update(projects).set({ status: "PUBLISHED", levelReviewStatus: null, publishedLevelCount }).where(eq(projects.id, projectId));
          if (project.type === "GAME") await copyPaketToBank(tx, project);
        });
        clearPaketKota();
      } else if (isNewLevelReview) {
        await db.update(projects).set({ levelReviewStatus: newStatus as any }).where(eq(projects.id, projectId));
      } else {
        await db.update(projects).set({ status: newStatus as any }).where(eq(projects.id, projectId));
      }
    }
    
    if (targetUserId) {
      await db.insert(notifications).values({
        userId: targetUserId,
        message: notificationMsg,
        projectId
      });
    }

    await db.insert(reviewsHistory).values({
      projectId,
      reviewerId: user.id,
      feedback: feedback || "",
      statusGiven: statusGiven || "SUBMITTED"
    });

    return { success: true, message: "Status updated and review recorded" };
  })
  // Save Question
  .post("/:id/questions", async ({ params: { id }, body, user }) => {
    const projectId = Number(id);
    const questions = body as any[]; // Daftar soal dari editor (simpan otomatis)
    if (!Array.isArray(questions)) return new Response(JSON.stringify({ error: "Data soal harus berupa daftar." }), { status: 400 });

    // Check project status
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });
    // Paket Soal tidak memakai level: semua soal disimpan sebagai Level 1. Paket yang terbit/sedang direview tidak bisa diubah.
    const minLevel = firstEditableLevel(project);
    if (minLevel === null) {
      return new Response(JSON.stringify({ error: "Project is read-only" }), { status: 403 });
    }
    // Hanya Pembuat yang ditugaskan di proyek ini yang boleh menyimpan soal
    if (project.idPembuat !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }
    const editableQuestions = questions.map(q => ({ ...q, level: 1 })).filter(q => toLevel(q.level) >= minLevel);

    // Periksa dulu semua isian; jika ada yang tidak dikenal, soal lama tetap utuh
    const invalid = soalSimpanError(project.gameType, editableQuestions);
    if (invalid) return new Response(JSON.stringify({ error: invalid }), { status: 400 });

    // Hapus lalu simpan ulang dalam satu transaksi: kalau penyimpanan gagal, soal lama tidak ikut hilang
    if (project.gameType === "QUIZ") {
      await db.transaction(async (tx) => {
        await tx.delete(questionBank).where(and(eq(questionBank.projectId, projectId), gte(questionBank.level, minLevel)));
        if (editableQuestions.length > 0) {
          await tx.insert(questionBank).values(editableQuestions.map(q => ({
            projectId,
            question: String(q.question ?? "").trim(),
            optionA: String(q.optionA ?? "").trim(),
            optionB: String(q.optionB ?? "").trim(),
            optionC: String(q.optionC ?? "").trim(),
            optionD: String(q.optionD ?? "").trim(),
            correctAnswer: String(q.correctAnswer).trim().toUpperCase() as "A" | "B" | "C" | "D",
            difficulty: String(q.difficulty).trim().toUpperCase() as "MUDAH" | "SEDANG" | "SULIT" | "BONUS",
            score: SKOR_TINGKAT[String(q.difficulty).trim().toUpperCase()]!,
            explanation: String(q.explanation ?? ""),
            level: toLevel(q.level)
          })));
        }
      });
    } else if (project.gameType === "FILL_THE_BLANK") {
      await db.transaction(async (tx) => {
        await tx.delete(gameFillTheBlank).where(and(eq(gameFillTheBlank.projectId, projectId), gte(gameFillTheBlank.level, minLevel)));
        if (editableQuestions.length > 0) {
          await tx.insert(gameFillTheBlank).values(editableQuestions.map(q => ({
            projectId,
            fullText: String(q.fullText ?? ""),
            answers: JSON.stringify(q.answers ?? []), // Array of { word, explanation }
            difficulty: String(q.difficulty).trim().toUpperCase() as "MUDAH" | "SEDANG" | "SULIT",
            score: SKOR_TINGKAT[String(q.difficulty).trim().toUpperCase()]!,
            level: toLevel(q.level)
          })));
        }
      });
    }

    return { success: true, message: "Saved to cloud" };
  })
  // Delete Project (Ketua Tim)
  .delete("/:id", async ({ params: { id }, user }) => {
    if (user.role !== "KETUA_TIM") return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    const projectId = Number(id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });

    // Hapus semua data yang merujuk proyek (termasuk data pemain) dalam satu transaksi,
    // agar tidak ada yang terhapus sebagian jika salah satu langkah gagal
    await db.transaction(async (tx) => {
      await tx.delete(notifications).where(eq(notifications.projectId, projectId));
      await tx.delete(reviewsHistory).where(eq(reviewsHistory.projectId, projectId));
      await tx.delete(projectChats).where(eq(projectChats.projectId, projectId));
      await tx.delete(userScores).where(eq(userScores.projectId, projectId));
      await tx.delete(achievements).where(eq(achievements.projectId, projectId));
      await tx.delete(materiReadProgress).where(eq(materiReadProgress.projectId, projectId));
      await tx.delete(userJournals).where(eq(userJournals.referenceId, projectId));
      await tx.delete(gamePlayLogs).where(eq(gamePlayLogs.projectId, projectId));
      await tx.delete(materialAccessLogs).where(eq(materialAccessLogs.projectId, projectId));
      await tx.delete(questionBank).where(eq(questionBank.projectId, projectId));
      await tx.delete(gameFillTheBlank).where(eq(gameFillTheBlank.projectId, projectId));
      await tx.delete(gameWordSearch).where(eq(gameWordSearch.projectId, projectId));
      await tx.delete(gameCrossword).where(eq(gameCrossword.projectId, projectId));
      await removePaketFromBank(tx, projectId); // soal Bank yang berasal dari paket ini
      await tx.delete(materiContents).where(eq(materiContents.projectId, projectId));
      await tx.delete(materialSections).where(eq(materialSections.projectId, projectId));
      await tx.delete(materialGlossary).where(eq(materialGlossary.projectId, projectId));
      await tx.delete(projects).where(eq(projects.id, projectId));
    });
    clearPaketKota();
    await removeMateriFolder(projectId);
    return { success: true, message: "Proyek berhasil dihapus" };
  })
  // Tarik dari publikasi (Ketua Tim): konten hilang dari pemain dan kembali menjadi DRAFT,
  // sehingga Pembuat bisa memperbaikinya lalu mengirim ulang lewat review Pakar dan Ketua
  .patch("/:id/unpublish", async ({ params: { id }, body, user }) => {
    if (user.role !== "KETUA_TIM") return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    const projectId = Number(id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });

    if (project.status !== "PUBLISHED") {
      return new Response(JSON.stringify({ error: "Hanya proyek yang sudah terbit yang bisa ditarik." }), { status: 400 });
    }
    const reason = String((body as any)?.reason ?? "").trim().slice(0, 1000);
    if (!reason) {
      return new Response(JSON.stringify({ error: "Tuliskan alasan penarikan untuk Pembuat." }), { status: 400 });
    }

    // publishedLevelCount dikosongkan: saat DRAFT semua level bisa diedit; saat terbit lagi dihitung ulang
    // Soal paket ikut keluar dari Bank Soal, sehingga tidak lagi dimainkan di gedung Logos World
    await db.transaction(async (tx) => {
      await tx.update(projects).set({ status: "DRAFT", levelReviewStatus: null, publishedLevelCount: 0 }).where(eq(projects.id, projectId));
      await removePaketFromBank(tx, projectId);
    });
    clearPaketKota();

    const message = `${project.type === "MATERI" ? "Materi" : "Paket Soal"} "${project.title}" ditarik dari publikasi oleh Ketua Tim dan dikembalikan menjadi Draf. Alasan: ${reason}`;
    await db.insert(notifications).values([
      { userId: project.idPembuat, message, projectId },
      ...(project.idPakar ? [{ userId: project.idPakar, message, projectId }] : []),
    ]);
    await db.insert(reviewsHistory).values({ projectId, reviewerId: user.id, feedback: reason, statusGiven: "UNPUBLISH" });

    return { success: true, message: "Proyek ditarik dari publikasi dan kembali menjadi Draf." };
  })
  // Ubah tempat paket dipakai (Ketua Tim), kapan saja termasuk setelah terbit: kota (Yerusalem atau satu kota sekitar) dan gedung.
  // Soal di Bank Soal tidak berubah; gedung langsung membaca tempat yang baru (daftar paket di-cache ulang).
  .patch("/:id/tempat", async ({ params: { id }, body, user }) => {
    if (user.role !== "KETUA_TIM") return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    const projectId = Number(id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });
    if (project.type !== "GAME") return new Response(JSON.stringify({ error: "Tempat hanya untuk Paket Soal." }), { status: 400 });
    const tempat = bacaTempat((body as any)?.kota, project.gameType, (body as any)?.gedung);
    if ("error" in tempat) return new Response(JSON.stringify({ error: tempat.error }), { status: 400 });
    if (tempat.kota === project.kota && tempat.gedung === project.gedung) return { success: true, kota: tempat.kota, gedung: tempat.gedung };
    await db.update(projects).set({ kota: tempat.kota, gedung: tempat.gedung }).where(eq(projects.id, projectId));
    clearPaketKota();
    const message = `Tempat Paket Soal "${project.title}" diubah Ketua Tim: sekarang dipakai di ${gedungPaket(project.gameType, tempat.kota, tempat.gedung)} (sebelumnya ${gedungPaket(project.gameType, project.kota, project.gedung)}).`;
    // Pembuat dan Pakar diberi tahu (kecuali Ketua sendiri, mis. penyusun paket awal)
    const penerima = [project.idPembuat, project.idPakar].filter((u): u is number => !!u && u !== Number(user.id));
    if (penerima.length) await db.insert(notifications).values([...new Set(penerima)].map((userId) => ({ userId, message, projectId })));
    return { success: true, kota: tempat.kota, gedung: tempat.gedung };
  })
  // Update Project Info (Ketua Tim - specifically for Edit button in DRAFT)
  .patch("/:id", async ({ params: { id }, body, user }) => {
    if (user.role !== "KETUA_TIM") return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    const projectId = Number(id);
    const { title, description, instructions, deadline, idPembuat, idPakar } = body as any;

    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });

    // Info proyek bisa diubah saat Draf, dan saat Revisi (mis. paket awal dari soal lama dialihkan ke Pembuat Soal
    // untuk diperbaiki). Saat Revisi, jenis dan bentuk soal dikunci karena isinya sudah ada.
    const isRevisi = project.status === "REVISI_PAKAR" || project.status === "REVISI_KETUA";
    if (project.status !== "DRAFT" && !isRevisi) {
      return new Response(JSON.stringify({ error: "Info proyek hanya bisa diubah saat Draf atau Revisi" }), { status: 400 });
    }

    const { type: bodyType, materiType: bodyMateriType } = body as any;
    const type = isRevisi ? project.type : bodyType;
    const materiType = isRevisi ? project.materiType : bodyMateriType;
    const gameType = isRevisi ? project.gameType : (body as any).gameType;
    const projectType = type || project.type;
    const newPembuat = idPembuat ? Number(idPembuat) : project.idPembuat;
    const newPakar = idPakar ? Number(idPakar) : project.idPakar;

    const invalid = await validateProjectInput({
      title, type: projectType,
      gameType: gameType || project.gameType, materiType: materiType || project.materiType,
      idPembuat: newPembuat, idPakar: newPakar,
    });
    if (invalid) {
      return new Response(JSON.stringify({ error: invalid }), { status: 400 });
    }

    const passPercentage = parsePassPercentage((body as any).passPercentage, project.passPercentage);
    if (passPercentage === null) {
      return new Response(JSON.stringify({ error: "Nilai minimal lulus harus berupa angka bulat 1–100" }), { status: 400 });
    }
    // Tempat paket: tidak dikirim = tetap; dikirim = dibaca ulang (bentuk soal bisa berubah saat Draf)
    const finalGameType = projectType === "GAME" ? (gameType || project.gameType) : null;
    const tempat = projectType !== "GAME" ? { kota: null, gedung: null }
      : (body as any).kota === undefined ? bacaTempat(project.kota, finalGameType, project.gedung) : bacaTempat((body as any).kota, finalGameType, (body as any).gedung);
    if ("error" in tempat) return new Response(JSON.stringify({ error: tempat.error }), { status: 400 });

    await db.update(projects).set({
      title: String(title).trim(),
      description,
      instructions,
      gameType: projectType === "GAME" ? (gameType || project.gameType) : null,
      type: projectType,
      materiType: projectType === "MATERI" ? (materiType || project.materiType) : null,
      deadline: deadline ? new Date(deadline) : project.deadline,
      idPembuat: newPembuat,
      idPakar: newPakar,
      passPercentage,
      kota: tempat.kota,
      gedung: tempat.gedung
    }).where(eq(projects.id, projectId));

    // PIC yang baru ditunjuk mendapat notifikasi penugasan
    const assigned = [
      ...(newPembuat !== project.idPembuat ? [{ userId: newPembuat, message: `Anda mendapat penugasan ${projectKind(projectType)}: ${String(title).trim()}`, projectId }] : []),
      ...(newPakar !== project.idPakar ? [{ userId: newPakar!, message: `Anda ditunjuk sebagai Pakar untuk ${projectKind(projectType)}: ${String(title).trim()}`, projectId }] : []),
    ];
    if (assigned.length > 0) await db.insert(notifications).values(assigned);

    return { success: true, message: "Proyek berhasil diperbarui" };
  })
  .post("/:id/materi-content", async ({ params: { id }, body, user }) => {
    const projectId = Number(id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);

    if (!project) return new Response(JSON.stringify({ error: "Project not found" }), { status: 404 });
    if (project.type !== "MATERI") return new Response(JSON.stringify({ error: "Project is not MATERI" }), { status: 400 });

    // Validate RBAC & status
    // Hanya Pembuat Materi yang ditugaskan di proyek ini yang boleh mengubah isinya
    if (project.idPembuat !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }
    if (!MATERI_EDITABLE.includes(project.status)) {
       return new Response(JSON.stringify({ error: "Cannot edit content outside draft/revision phases" }), { status: 400 });
    }

    if (!Array.isArray(body)) return new Response(JSON.stringify({ error: "Data konten harus berupa daftar." }), { status: 400 });
    const contents = body as any[];
    if (contents.length > MAX_MATERI_CONTENTS) {
      return new Response(JSON.stringify({ error: `Maksimal ${MAX_MATERI_CONTENTS} konten per materi.` }), { status: 400 });
    }
    for (const [index, item] of contents.entries()) {
      const error = await materiContentError(projectId, item, index);
      if (error) return new Response(JSON.stringify({ error }), { status: 400 });
    }

    // Hapus lalu simpan ulang dalam satu transaksi supaya daftar konten lama tidak hilang bila gagal
    const dataToInsert = contents.map((c: any, index: number) => ({
      projectId,
      contentType: c.contentType,
      fileUrl: c.fileUrl,
      fileName: c.fileName ? String(c.fileName).slice(0, 255) : null,
      fileSize: Number.isFinite(Number(c.fileSize)) ? Number(c.fileSize) : null,
      sortOrder: index
    }));
    await db.transaction(async (tx) => {
      await tx.delete(materiContents).where(eq(materiContents.projectId, projectId));
      if (dataToInsert.length > 0) await tx.insert(materiContents).values(dataToInsert);
    });
    // File yang sudah dikeluarkan dari daftar (atau unggahan yang tidak jadi dipakai) dihapus dari folder
    await removeUnusedMateriFiles(projectId, contents.map((c: any) => String(c.fileUrl ?? "")));

    return { success: true, message: "Konten materi berhasil disimpan" };
  })
  // Unggah satu file lampiran materi (Pembuat Materi pemilik proyek, saat Draf/Revisi).
  // Jenis, ukuran, dan isi awal file diperiksa di src/utils/materiUpload.ts.
  .post("/:id/materi-upload", async ({ params: { id }, body, user }) => {
    const projectId = Number(id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!project || project.type !== "MATERI") return new Response(JSON.stringify({ error: "Proyek materi tidak ditemukan" }), { status: 404 });
    if (project.idPembuat !== user.id) return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    if (!MATERI_EDITABLE.includes(project.status)) {
      return new Response(JSON.stringify({ error: "Lampiran hanya bisa diunggah saat Draf atau Revisi." }), { status: 400 });
    }
    const result = await saveMateriFile(projectId, body.file, allowedFileTypes(project.materiType));
    if ("error" in result) return new Response(JSON.stringify(result), { status: 400 });
    return { success: true, data: result };
  }, { body: t.Object({ file: t.File() }) })
  .get("/:id/materi-content", async ({ params: { id }, user }) => {
    const projectId = Number(id);
    const denied = await materiReadDenied(projectId, user);
    if (denied) return denied;
    const contents = await db.select().from(materiContents)
      .where(eq(materiContents.projectId, projectId))
      .orderBy(materiContents.sortOrder);
      
    return { success: true, data: contents };
  })
  .post("/:id/sections", async ({ params: { id }, body, user }) => {
    const projectId = Number(id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);

    if (!project) return new Response(JSON.stringify({ error: "Project not found" }), { status: 404 });
    if (project.type !== "MATERI") return new Response(JSON.stringify({ error: "Project is not MATERI" }), { status: 400 });

    // Hanya Pembuat Materi yang ditugaskan di proyek ini yang boleh mengubah isinya
    if (project.idPembuat !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }
    if (!["DRAFT", "REVISI_PAKAR", "REVISI_KETUA"].includes(project.status)) {
       return new Response(JSON.stringify({ error: "Cannot edit content outside draft/revision phases" }), { status: 400 });
    }

    // Periksa dulu bentuk isian; hapus lalu simpan ulang dalam satu transaksi supaya sub-bab lama tidak hilang bila gagal
    const sections = body as any[];
    if (!Array.isArray(sections) || sections.some((x) => !x || typeof x !== "object")) {
      return new Response(JSON.stringify({ error: "Data sub-bab harus berupa daftar." }), { status: 400 });
    }
    const dataToInsert = sections.map((x: any, index: number) => ({
      projectId,
      subTitle: String(x.subTitle ?? "").replace(/[<>'"]/g, "").slice(0, 255),
      content: String(x.content ?? "").replace(/[<>]/g, ""),
      sortOrder: index
    }));
    await db.transaction(async (tx) => {
      await tx.delete(materialSections).where(eq(materialSections.projectId, projectId));
      if (dataToInsert.length > 0) await tx.insert(materialSections).values(dataToInsert);
    });
    
    return { success: true, message: "Sections berhasil disimpan" };
  })
  .get("/:id/sections", async ({ params: { id }, user }) => {
    const projectId = Number(id);
    const denied = await materiReadDenied(projectId, user);
    if (denied) return denied;
    const sections = await db.select().from(materialSections)
      .where(eq(materialSections.projectId, projectId))
      .orderBy(materialSections.sortOrder);
    return { success: true, data: sections };
  })
  .post("/:id/glossary", async ({ params: { id }, body, user }) => {
    const projectId = Number(id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);

    if (!project) return new Response(JSON.stringify({ error: "Project not found" }), { status: 404 });
    if (project.type !== "MATERI") return new Response(JSON.stringify({ error: "Project is not MATERI" }), { status: 400 });

    // Hanya Pembuat Materi yang ditugaskan di proyek ini yang boleh mengubah isinya
    if (project.idPembuat !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }
    if (!["DRAFT", "REVISI_PAKAR", "REVISI_KETUA"].includes(project.status)) {
       return new Response(JSON.stringify({ error: "Cannot edit content outside draft/revision phases" }), { status: 400 });
    }

    // Periksa dulu bentuk isian (baris yang kosong seluruhnya dilewati; editor menyimpan otomatis saat istilah baru
    // diketik, jadi baris setengah terisi tetap disimpan); hapus lalu simpan ulang dalam satu transaksi
    const glossary = body as any[];
    if (!Array.isArray(glossary) || glossary.some((g) => !g || typeof g !== "object")) {
      return new Response(JSON.stringify({ error: "Data glosarium harus berupa daftar." }), { status: 400 });
    }
    const dataToInsert = glossary.map((g: any) => ({
      projectId,
      word: String(g.word ?? "").substring(0, 255).replace(/[<>'"]/g, ""),
      definition: String(g.definition ?? "").substring(0, 2000).replace(/[<>'"]/g, "")
    })).filter((g) => g.word.trim() || g.definition.trim());
    await db.transaction(async (tx) => {
      await tx.delete(materialGlossary).where(eq(materialGlossary.projectId, projectId));
      if (dataToInsert.length > 0) await tx.insert(materialGlossary).values(dataToInsert);
    });
    
    return { success: true, message: "Glossary berhasil disimpan" };
  })
  .get("/:id/glossary", async ({ params: { id }, user }) => {
    const projectId = Number(id);
    const denied = await materiReadDenied(projectId, user);
    if (denied) return denied;
    const glossary = await db.select().from(materialGlossary)
      .where(eq(materialGlossary.projectId, projectId));
    return { success: true, data: glossary };
  });
