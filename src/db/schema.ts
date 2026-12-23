import { mysqlTable, serial, varchar, timestamp, mysqlEnum, int, bigint, boolean, text, longtext, unique, index } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  username: varchar("username", { length: 100 }).unique(),
  password: varchar("password", { length: 255 }),
  googleId: varchar("google_id", { length: 255 }).unique(),
  role: mysqlEnum("role", ["KETUA_TIM", "PEMBUAT_GAME", "PEMBUAT_MATERI", "PAKAR", "USER"]).default("USER").notNull(),
  isVerified: boolean("is_verified").default(false),
  profilePicture: varchar("profile_picture", { length: 255 }),
  avatarUrl: text("avatar_url"),
  hasOnboarded: boolean("has_onboarded").default(false), // sejak 18 Des 2026: panduan pemain baru Logos World sudah dilihat
  privacyAcceptedAt: timestamp("privacy_accepted_at"), // sejak 18 Des 2026: waktu menyetujui Kebijakan Privasi (kosong = akun lama, belum pernah menyetujui)
  // Naik 1 setiap kali password diganti atau pemain menekan "Keluar dari semua perangkat";
  // tanda login (JWT) dengan versi lama ditolak (tahap 16, src/services/sesiService.ts)
  sessionVersion: int("session_version").default(0).notNull(),
  interests: varchar("interests", { length: 500 }), // Tidak dipakai lagi (klasifikasi minat dihapus 16 Des 2026); kolom dibiarkan agar data lama tidak hilang
  totalXp: int("total_xp").default(0),
  currentStreak: int("current_streak").default(0),
  hariLibur: int("hari_libur").default(0).notNull(), // sejak 21 Des 2026: hari libur streak yang tersimpan (0-2), lihat src/utils/streak.ts
  lastActiveAt: timestamp("last_active_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const verificationTokens = mysqlTable("verification_tokens", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
});

// Token "Lupa password" (sejak 18 Des 2026). Yang disimpan hanya hash SHA-256 dari token;
// token aslinya hanya ada di tautan email. Berlaku 1 jam dan hanya sekali pakai.
export const passwordResetTokens = mysqlTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: "cascade" }).notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projects = mysqlTable("projects", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  instructions: text("instructions"),
  gameType: mysqlEnum("game_type", ["QUIZ", "FILL_THE_BLANK", "WORD_SEARCH", "CROSSWORD"]),
  type: mysqlEnum("type", ["GAME", "MATERI"]).notNull(),
  materiType: mysqlEnum("materi_type", ["TEKS", "VIDEO", "MANUAL"]),
  category: varchar("category", { length: 100 }), // Tidak dipakai lagi (klasifikasi minat dihapus 16 Des 2026)
  status: mysqlEnum("status", ["DRAFT", "REVIEW_PAKAR", "REVISI_PAKAR", "ACCEPTED_PAKAR", "REVIEW_KETUA", "REVISI_KETUA", "PUBLISHED", "UNPUBLISHED"]).default("DRAFT").notNull(),
  revisionCount: int("revision_count").default(0),
  passPercentage: int("pass_percentage").default(70).notNull(), // Nilai minimal (%) untuk membuka level berikutnya, ditentukan Ketua Tim
  publishedLevelCount: int("published_level_count").default(0).notNull(), // Jumlah level yang sudah bisa dimainkan pemain
  levelReviewStatus: mysqlEnum("level_review_status", ["DRAFT", "REVIEW_PAKAR", "REVISI_PAKAR", "ACCEPTED_PAKAR", "REVIEW_KETUA", "REVISI_KETUA"]), // Alur review level baru pada game yang sudah terbit (null = tidak ada)
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  deadline: timestamp("deadline"),
  idPembuat: bigint("id_pembuat", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  idPakar: bigint("id_pakar", { mode: 'number', unsigned: true }).references(() => users.id),
  kota: varchar("kota", { length: 20 }), // Paket Soal untuk gedung kota sekitar Yerusalem (betania, betlehem, …); null = paket umum
  gedung: varchar("gedung", { length: 30 }), // gedung pilihan Ketua Tim (src/utils/tempatPaket.ts, GEDUNG_LIST); null = semua gedung bentuk soal itu di tempat itu
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// Klasifikasi minat: tidak dipakai lagi sejak 16 Des 2026 (konten fokus isi Alkitab PB). Tabel dibiarkan (kosong).
export const interestCategoryEnum = mysqlEnum("interest_category", [
  "Biblical Knowledge",
  "Eksegesis & Hermeneutik",
  "Biblical Theory",
  "Homiletika",
  "Apologetika",
  "Lainnya"
]);

export const gameInterests = mysqlTable("game_interests", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  category: interestCategoryEnum.notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("project_category_unq").on(table.projectId, table.category),
  categoryIdx: index("category_idx").on(table.category)
}));

export const questionBank = mysqlTable("question_bank", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  question: text("question").notNull(),
  optionA: varchar("option_a", { length: 255 }).notNull(),
  optionB: varchar("option_b", { length: 255 }).notNull(),
  optionC: varchar("option_c", { length: 255 }).notNull(),
  optionD: varchar("option_d", { length: 255 }).notNull(),
  correctAnswer: mysqlEnum("correct_answer", ["A", "B", "C", "D"]).notNull(),
  difficulty: mysqlEnum("difficulty", ["MUDAH", "SEDANG", "SULIT", "BONUS"]).notNull(),
  score: int("score").notNull(),
  level: int("level").default(1).notNull(), // Nomor level dalam proyek, mulai dari 1
  explanation: text("explanation"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const gameQuestionsBank = mysqlTable("game_questions_bank", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  category: varchar("category", { length: 100 }),
  difficulty: mysqlEnum("difficulty", ["MUDAH", "SEDANG", "SULIT"]).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const gameFillTheBlank = mysqlTable("game_fill_the_blank", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  questionBankId: bigint("question_bank_id", { mode: 'number', unsigned: true }).references(() => gameQuestionsBank.id),
  fullText: text("full_text").notNull(),
  answers: text("answers").notNull(), // JSON string: Array<{ word: string, explanation: string }>
  difficulty: mysqlEnum("difficulty", ["MUDAH", "SEDANG", "SULIT"]).notNull(),
  score: int("score").notNull(),
  level: int("level").default(1).notNull(), // Nomor level dalam proyek, mulai dari 1
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const reviewsHistory = mysqlTable("reviews_history", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  reviewerId: bigint("reviewer_id", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  feedback: text("feedback").notNull(),
  statusGiven: varchar("status_given", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const notifications = mysqlTable("notifications", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  message: text("message").notNull(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gameWordSearch = mysqlTable("game_word_search", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  words: text("words").notNull(), // JSON string: Array<{ word: string, explanation: string }>
  gridSize: int("grid_size").notNull(),
  difficulty: mysqlEnum("difficulty", ["EASY", "MEDIUM", "HARD"]).notNull(),
  score: int("score").notNull(),
  level: int("level").default(1).notNull(), // Nomor level dalam proyek, mulai dari 1
  gridData: text("grid_data").notNull(), // JSON string: 2D array of characters
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const gameCrossword = mysqlTable("game_crossword", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  clues: text("clues").notNull(), // JSON string: Array<{ number: number; direction: 'ACROSS'|'DOWN'; clue: string; answer: string; startRow: number; startCol: number; explanation: string; }>
  gridSize: int("grid_size").notNull(),
  difficulty: mysqlEnum("difficulty", ["EASY", "MEDIUM", "HARD"]).notNull(),
  score: int("score").notNull(),
  level: int("level").default(1).notNull(), // Nomor level dalam proyek, mulai dari 1
  gridData: text("grid_data").notNull(), // JSON string: matriks 2D cell object Array<Array<{letter:string, isBlack:boolean, number:number|null}>>
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const userScores = mysqlTable("user_scores", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  score: int("score").notNull(),
  level: int("level").default(1).notNull(), // Nomor level dalam proyek, mulai dari 1
  createdAt: timestamp("created_at").defaultNow(),
});

export const materiContents = mysqlTable("materi_contents", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  contentType: mysqlEnum("content_type", ["PDF", "PPT", "IMAGE", "VIDEO", "EMBED_URL"]).notNull(),
  fileUrl: longtext("file_url").notNull(),
  fileName: varchar("file_name", { length: 255 }),
  fileSize: int("file_size"),
  sortOrder: int("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const achievements = mysqlTable("achievements", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  achievementType: mysqlEnum("achievement_type", ["MATERI_TEKS_SELESAI", "MATERI_VIDEO_SELESAI", "GAME_SELESAI"]).notNull(),
  claimedAt: timestamp("claimed_at").defaultNow(),
}, (table) => ({
  unq: unique("user_project_achiev").on(table.userId, table.projectId, table.achievementType),
}));

export const materiReadProgress = mysqlTable("materi_read_progress", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  scrollPercentage: int("scroll_percentage").default(0),
  timeSpentSeconds: int("time_spent_seconds").default(0),
  videoWatchedPercentage: int("video_watched_percentage").default(0),
  isCompleted: boolean("is_completed").default(false),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const materialSections = mysqlTable("material_sections", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  subTitle: varchar("sub_title", { length: 255 }),
  content: longtext("content").notNull(),
  sortOrder: int("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const materialGlossary = mysqlTable("material_glossary", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  word: varchar("word", { length: 255 }).notNull(),
  definition: text("definition").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// ============================================================
// PUSAT BANK SOAL — Tabel global tidak terikat project
// ============================================================

export const bankSoalQuiz = mysqlTable("bank_soal_quiz", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  optionA: varchar("option_a", { length: 255 }).notNull(),
  optionB: varchar("option_b", { length: 255 }).notNull(),
  optionC: varchar("option_c", { length: 255 }).notNull(),
  optionD: varchar("option_d", { length: 255 }).notNull(),
  correctAnswer: mysqlEnum("correct_answer", ["A", "B", "C", "D"]).notNull(),
  difficulty: mysqlEnum("difficulty", ["MUDAH", "SEDANG", "SULIT", "BONUS"]).notNull(), // BONUS = soal bonus (30 poin)
  explanation: text("explanation"),
  createdBy: bigint("created_by", { mode: 'number', unsigned: true }).references(() => users.id),
  // Paket Soal asal (proyek yang sudah terbit) dan Pakar peninjaunya. Kosong = soal lama sebelum alur Paket Soal (belum ditinjau).
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'set null' }),
  reviewedBy: bigint("reviewed_by", { mode: 'number', unsigned: true }).references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const bankSoalFtb = mysqlTable("bank_soal_ftb", {
  id: serial("id").primaryKey(),
  fullText: text("full_text").notNull(),
  answers: text("answers").notNull(), // JSON: Array<{ word: string, explanation: string }>
  difficulty: mysqlEnum("difficulty", ["MUDAH", "SEDANG", "SULIT"]).notNull(),
  createdBy: bigint("created_by", { mode: 'number', unsigned: true }).references(() => users.id),
  // Paket Soal asal (proyek yang sudah terbit) dan Pakar peninjaunya. Kosong = soal lama sebelum alur Paket Soal (belum ditinjau).
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'set null' }),
  reviewedBy: bigint("reviewed_by", { mode: 'number', unsigned: true }).references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

export const bankSoalTts = mysqlTable("bank_soal_tts", {
  id: serial("id").primaryKey(),
  clue: text("clue").notNull(),           // Pertanyaan/petunjuk TTS
  answer: varchar("answer", { length: 255 }).notNull(), // Jawaban kata
  difficulty: mysqlEnum("difficulty", ["MUDAH", "SEDANG", "SULIT"]).notNull(),
  explanation: text("explanation"),
  createdBy: bigint("created_by", { mode: 'number', unsigned: true }).references(() => users.id),
  // Paket Soal asal (proyek yang sudah terbit) dan Pakar peninjaunya. Kosong = soal lama sebelum alur Paket Soal (belum ditinjau).
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'set null' }),
  reviewedBy: bigint("reviewed_by", { mode: 'number', unsigned: true }).references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// Bank Soal Word Search: satu baris = satu tema berisi 8-12 kata. Grid disusun otomatis oleh gedung permainan.
export const bankSoalWordSearch = mysqlTable("bank_soal_word_search", {
  id: serial("id").primaryKey(),
  theme: varchar("theme", { length: 255 }).notNull(),     // Judul tema, mis. "Dua Belas Murid Yesus"
  description: text("description"),                        // Keterangan singkat tema (opsional)
  difficulty: mysqlEnum("difficulty", ["MUDAH", "SEDANG", "SULIT"]).notNull(),
  words: text("words").notNull(), // JSON string: Array<{ word: string, explanation: string }>
  createdBy: bigint("created_by", { mode: 'number', unsigned: true }).references(() => users.id),
  // Paket Soal asal (proyek yang sudah terbit) dan Pakar peninjaunya. Kosong = soal lama sebelum alur Paket Soal (belum ditinjau).
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'set null' }),
  reviewedBy: bigint("reviewed_by", { mode: 'number', unsigned: true }).references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// Kamus Kata: kata yang sudah ditemukan/dijawab pemain di gedung permainan Logos World (satu kata sekali per pemain).
export const kamusKata = mysqlTable("kamus_kata", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  word: varchar("word", { length: 40 }).notNull(),
  explanation: text("explanation"),
  source: mysqlEnum("source", ["TTS", "WORD_SEARCH"]).notNull(),
  sourceTitle: varchar("source_title", { length: 255 }).notNull(), // petunjuk TTS atau judul tema Word Search
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userWord: unique("kamus_kata_user_word").on(table.userId, table.word),
}));

// Hasil permainan gedung Logos World yang memakai Bank Soal (GULUNGAN = TTS Lingkaran Ahli Taurat, LANTAI = Word Search Gulungan Rusak).
export const kotaGameResults = mysqlTable("kota_game_results", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  game: mysqlEnum("game", ["GULUNGAN", "LANTAI"]).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  difficulty: varchar("difficulty", { length: 10 }).notNull(),
  score: int("score").notNull(),
  maxScore: int("max_score").notNull(),
  stars: int("stars").notNull(),
  wordsFound: int("words_found").notNull(),
  wordsTotal: int("words_total").notNull(),
  secretWord: varchar("secret_word", { length: 40 }),   // kata rahasia Gulungan Rusak
  secretSolved: boolean("secret_solved").default(false).notNull(),
  xp: int("xp").default(0).notNull(),
  bonusXp: int("bonus_xp").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("kota_game_results_user_idx").on(table.userId, table.createdAt),
}));

// Tembok Nehemia (Logos World): satu baris = satu ronde 10 soal FTB dari Bank Soal. Jumlah semua batu = tinggi tembok bersama.
export const tembokRounds = mysqlTable("tembok_rounds", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  level: mysqlEnum("level", ["MUDAH", "SEDANG", "SULIT"]).notNull(),
  correct: int("correct").notNull(),
  total: int("total").notNull(),
  stones: int("stones").notNull(),   // batu yang dipasang ronde ini (termasuk bonus beruntun); 0 untuk ronde latihan
  xp: int("xp").default(0).notNull(),
  counted: boolean("counted").default(true).notNull(), // false = ronde latihan (jatah 3 ronde hari itu sudah habis)
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("tembok_rounds_user_idx").on(table.userId, table.createdAt),
  timeIdx: index("tembok_rounds_time_idx").on(table.createdAt),
}));

// Penjaga Gerbang (Quiz di keempat gerbang Logos World). Satu baris = satu percobaan; dicatat saat dimulai supaya
// percobaan yang ditinggalkan tetap terhitung. Cap gerbang = percobaan lulus pertama di gerbang itu.
export const gerbangAttempts = mysqlTable("gerbang_attempts", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  gate: mysqlEnum("gate", ["DOMBA", "LEMBAH", "AIR", "TIMUR"]).notNull(),
  correct: int("correct").default(0).notNull(),
  total: int("total").notNull(),
  passed: boolean("passed").default(false).notNull(),
  xp: int("xp").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("gerbang_attempts_user_idx").on(table.userId, table.gate, table.createdAt),
}));

export const gamePlayLogs = mysqlTable("game_play_logs", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  playedAt: timestamp("played_at").defaultNow(),
});

export const materialAccessLogs = mysqlTable("material_access_logs", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  accessedAt: timestamp("accessed_at").defaultNow(),
});

export const projectChats = mysqlTable("project_chats", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  senderId: bigint("sender_id", { mode: 'number', unsigned: true }).references(() => users.id).notNull(),
  contextType: mysqlEnum("context_type", ["GENERAL", "QUESTION"]).default("GENERAL").notNull(),
  contextTargetId: bigint("context_target_id", { mode: 'number', unsigned: true }),
  message: text("message").notNull(),
  isActionable: boolean("is_actionable").default(false),
  isResolved: boolean("is_resolved").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const quizDuels = mysqlTable("quiz_duels", {
  id: varchar("id", { length: 36 }).primaryKey(),
  challengerId: bigint("challenger_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  opponentId: bigint("opponent_id", { mode: 'number', unsigned: true }).references(() => users.id),
  // Arena Duel di Kota (sejak 17 Des 2026): soal dari Bank Soal Quiz. title = judul tema paket atau "Soal Bank · tingkat";
  // paket_id = Paket Soal asal (tanpa relasi, supaya riwayat duel tetap ada walau paket ditarik); question_ids = id bank_soal_quiz berurutan
  title: varchar("title", { length: 255 }).notNull(),
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }),
  questionIds: text("question_ids").notNull(),
  challengerScore: int("challenger_score").default(0),
  challengerTimeSec: int("challenger_time_sec").default(0),
  opponentScore: int("opponent_score"),
  opponentTimeSec: int("opponent_time_sec"),
  status: mysqlEnum("status", ["WAITING_OPPONENT", "COMPLETED"]).default("WAITING_OPPONENT").notNull(),
  winnerId: bigint("winner_id", { mode: 'number', unsigned: true }).references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const userJournals = mysqlTable("user_journals", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  referenceType: mysqlEnum("reference_type", ["QUIZ", "MATERIAL"]).notNull(),
  referenceId: bigint("reference_id", { mode: 'number', unsigned: true }).references(() => projects.id).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  reflectionText: text("reflection_text").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Satu sesi bermain satu level. Jawaban dinilai di server dan disimpan di sini,
// sehingga kunci jawaban tidak perlu dikirim ke browser pemain.
export const levelAttempts = mysqlTable("level_attempts", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  level: int("level").notNull(),
  answers: longtext("answers").notNull(),
  score: int("score"),
  finishedAt: timestamp("finished_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Laporan pesan obrolan (Logos World dan ruang Menara Pantau). Isi pesan dan pengirimnya diambil dari memori server,
// bukan dari kiriman pelapor. Ketua Tim meninjau laporan di /dashboard/laporan-obrolan.
export const chatReports = mysqlTable("chat_reports", {
  id: serial("id").primaryKey(),
  reporterId: bigint("reporter_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  reportedUserId: bigint("reported_user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  place: varchar("place", { length: 60 }).notNull(),           // "Logos World" atau "Menara Pantau · ruang ABC12"
  message: varchar("message", { length: 200 }).notNull(),      // pesan yang dilaporkan (sudah disaring cleanChat)
  context: text("context"),                                     // JSON: beberapa pesan sebelumnya [{ name, text }]
  reason: mysqlEnum("reason", ["KASAR", "SPAM", "LAINNYA"]).notNull(),
  status: mysqlEnum("status", ["BARU", "SELESAI", "DIABAIKAN"]).default("BARU").notNull(),
  reviewedBy: bigint("reviewed_by", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  statusIdx: index("chat_reports_status_idx").on(table.status, table.createdAt),
}));

// Larangan mengobrol (dari halaman Laporan Obrolan). Pemain tetap bisa bermain, hanya tidak bisa mengirim pesan.
// Larangan aktif: lifted_at kosong dan (until kosong = selamanya, atau until belum lewat).
export const chatMutes = mysqlTable("chat_mutes", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  mutedBy: bigint("muted_by", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  reportId: bigint("report_id", { mode: 'number', unsigned: true }).references(() => chatReports.id, { onDelete: 'set null' }),
  until: timestamp("until"),
  liftedAt: timestamp("lifted_at"),
  liftedBy: bigint("lifted_by", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("chat_mutes_user_idx").on(table.userId),
}));

// Misi harian Logos World: satu baris = satu misi seorang pemain pada satu hari (WITA, "YYYY-MM-DD").
// mission_key: BICARA / KUNJUNGI / KEGIATAN, BONUS bila ketiganya selesai, atau PENGINGAT (notifikasi pengingat sudah dikirim, xp 0). seen = nama warga yang sudah diajak bicara (JSON).
// Kunci unik (user, hari, misi) menjamin XP misi hanya diberikan sekali.
export const dailyMissions = mysqlTable("daily_missions", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  day: varchar("day", { length: 10 }).notNull(),
  missionKey: varchar("mission_key", { length: 20 }).notNull(),
  progress: int("progress").default(0).notNull(),
  target: int("target").default(1).notNull(),
  seen: text("seen"),
  xp: int("xp").default(0).notNull(),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("daily_missions_user_day_key").on(table.userId, table.day, table.missionKey),
}));

// Riwayat XP: satu baris = satu kali XP bertambah. users.total_xp tetap jadi angka totalnya;
// tabel ini menjelaskan asal-usulnya. Semua penambahan XP lewat addXp() di src/services/xpService.ts.
// AWAL = XP yang sudah ada sebelum riwayat mulai dicatat (14 Des 2026).
export const xpLogs = mysqlTable("xp_logs", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  amount: int("amount").notNull(),
  source: mysqlEnum("source", ["GAME", "JURNAL", "DUEL", "MISI", "AWAL"]).notNull(),
  label: varchar("label", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("xp_logs_user_idx").on(table.userId, table.createdAt),
}));

// Juara mingguan: 3 pemain dengan XP terbanyak dalam satu minggu (Senin-Minggu WITA, dari xp_logs).
// week_start = tanggal Senin minggu itu ("YYYY-MM-DD"). Ditetapkan otomatis setiap Senin; kunci unik mencegah dobel.
export const weeklyChampions = mysqlTable("weekly_champions", {
  id: serial("id").primaryKey(),
  weekStart: varchar("week_start", { length: 10 }).notNull(),
  rank: int("rank").notNull(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  xp: int("xp").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  weekRank: unique("weekly_champions_week_rank").on(table.weekStart, table.rank),
  weekUser: unique("weekly_champions_week_user").on(table.weekStart, table.userId),
  userIdx: index("weekly_champions_user_idx").on(table.userId),
}));

// Penjelajahan Logos World (sepanjang masa, bukan per hari): warga yang pernah diajak bicara (WARGA) dan
// tempat yang pernah dikunjungi (TEMPAT). Satu baris per pemain + jenis + nama. Dicatat server dari kotaLive.ts.
export const kotaDiscoveries = mysqlTable("kota_discoveries", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  kind: mysqlEnum("kind", ["WARGA", "TEMPAT"]).notNull(),
  name: varchar("name", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("kota_discoveries_user_kind_name").on(table.userId, table.kind, table.name),
}));

// Lencana Logos World: SAHABAT_WARGA (bicara dengan semua warga), PEZIARAH (mengunjungi semua tempat). Sekali per pemain.
export const kotaBadges = mysqlTable("kota_badges", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  badge: mysqlEnum("badge", ["SAHABAT_WARGA", "PEZIARAH"]).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("kota_badges_user_badge").on(table.userId, table.badge),
}));

// Catatan jawaban per soal di gedung Kota (sejak 17 Des 2026, tahap 7b; bahan penelitian dan statistik soal untuk tim).
// Satu baris = satu soal Bank yang dijawab seorang pemain. Quiz & FTB dicatat saat dijawab (jawaban pertama);
// TTS per pertanyaan dan Word Search per kata dicatat saat permainan selesai. soal_id = id di tabel Bank sesuai `bentuk`
// (Word Search: id tema, `kata` = kata dalam tema). paket_id disalin saat menjawab (tanpa relasi) supaya catatan tetap ada
// walau paket ditarik dan soalnya keluar dari Bank. detik = lama menjawab bila diukur server (Penjaga Gerbang, Arena Duel).
export const jawabanSoal = mysqlTable("jawaban_soal", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  bentuk: mysqlEnum("bentuk", ["QUIZ", "FTB", "TTS", "WS"]).notNull(),
  soalId: bigint("soal_id", { mode: 'number', unsigned: true }).notNull(),
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }),
  gedung: mysqlEnum("gedung", ["GERBANG", "MENARA", "DUEL", "TEMBOK", "AHLI_TAURAT", "GULUNGAN_RUSAK"]).notNull(),
  benar: boolean("benar").notNull(),
  detik: int("detik"),
  kata: varchar("kata", { length: 40 }),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  soalIdx: index("jawaban_soal_bentuk_soal_idx").on(table.bentuk, table.soalId),
  paketIdx: index("jawaban_soal_paket_idx").on(table.paketId),
  userIdx: index("jawaban_soal_user_idx").on(table.userId, table.createdAt),
}));

// Paket awal (tahap 8): soal Bank lama yang dikelompokkan ke sebuah Paket Soal untuk ditinjau Pakar.
// soal_id = id di tabel Bank sesuai bentuk soal paketnya (Quiz/FTB/TTS: id soal, Word Search: id tema).
// Selama paket ditinjau, soal lama tetap dimainkan. Saat paket terbit, soal lama yang masih ada di paket diperbarui
// di tempat (id tetap, sehingga catatan jawaban tetap tersambung); soal lama yang dikeluarkan Pakar dari paket dihapus dari Bank.
export const paketSoalLama = mysqlTable("paket_soal_lama", {
  id: serial("id").primaryKey(),
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  soalId: bigint("soal_id", { mode: 'number', unsigned: true }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  paketSoalUnq: unique("paket_soal_lama_unq").on(table.paketId, table.soalId),
}));

// Masukan & lapor bug (sejak 18 Des 2026, tahap 10): dikirim pemain atau tim yang login dari Logos World atau dashboard.
// halaman = alamat halaman asal (tanpa domain). Ketua meninjau di /dashboard/masukan (Baru → Selesai / Diabaikan).
export const masukan = mysqlTable("masukan", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  jenis: mysqlEnum("jenis", ["BUG", "SARAN", "SOAL"]).notNull(),
  pesan: text("pesan").notNull(),
  halaman: varchar("halaman", { length: 255 }).notNull(),
  status: mysqlEnum("status", ["BARU", "SELESAI", "DIABAIKAN"]).default("BARU").notNull(),
  reviewedBy: bigint("reviewed_by", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  statusIdx: index("masukan_status_idx").on(table.status, table.createdAt),
  userIdx: index("masukan_user_idx").on(table.userId, table.createdAt),
}));

// Acara Mingguan Logos World (tahap 36): satu acara per minggu (Senin 00.00 sampai Minggu 23.59 zona aplikasi/WITA),
// dibuat Ketua Tim. minggu = tanggal Senin ("YYYY-MM-DD"), kunci unik menjamin satu acara per minggu.
// kota null = Kota Yerusalem; gedung = kunci GEDUNG_LIST (src/utils/tempatPaket.ts). paket = daftar id Paket Soal terbit (JSON).
// kebutuhan = catatan untuk Pembuat Soal dan Pakar tentang paket yang perlu disiapkan.
export const acaraMingguan = mysqlTable("acara_mingguan", {
  id: serial("id").primaryKey(),
  nama: varchar("nama", { length: 80 }).notNull(),
  tema: varchar("tema", { length: 160 }).notNull(),
  kebutuhan: varchar("kebutuhan", { length: 500 }),
  minggu: varchar("minggu", { length: 10 }).notNull(),
  kota: varchar("kota", { length: 20 }),
  gedung: varchar("gedung", { length: 30 }).notNull(),
  paket: text("paket"),
  dibuatOleh: bigint("dibuat_oleh", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
}, (table) => ({
  unq: unique("acara_mingguan_minggu").on(table.minggu),
}));

// Paket acara yang sudah diselesaikan seorang pemain selama minggu acara (sekali per paket; xp = bonus yang diberikan).
export const acaraSelesai = mysqlTable("acara_selesai", {
  id: serial("id").primaryKey(),
  acaraId: bigint("acara_id", { mode: 'number', unsigned: true }).references(() => acaraMingguan.id, { onDelete: 'cascade' }).notNull(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  paketId: bigint("paket_id", { mode: 'number', unsigned: true }).notNull(),
  xp: int("xp").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("acara_selesai_acara_user_paket").on(table.acaraId, table.userId, table.paketId),
  userIdx: index("acara_selesai_user_idx").on(table.userId),
}));

// Lencana acara: pemain yang menyelesaikan semua paket sebuah acara selama minggunya (sekali per acara).
export const acaraLencana = mysqlTable("acara_lencana", {
  id: serial("id").primaryKey(),
  acaraId: bigint("acara_id", { mode: 'number', unsigned: true }).references(() => acaraMingguan.id, { onDelete: 'cascade' }).notNull(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("acara_lencana_acara_user").on(table.acaraId, table.userId),
}));

// Koleksi Gulungan (tahap 38): potongan gulungan yang sudah diambil pemain di Logos World (sekali per potongan).
// kunci = kunci potongan di public/js/kota-koleksi-data.js; gulungan lengkap memberi XP (lihat src/routes/koleksi.ts).
export const koleksiPotongan = mysqlTable("koleksi_potongan", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  kunci: varchar("kunci", { length: 30 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("koleksi_potongan_user_kunci").on(table.userId, table.kunci),
}));

// ---------- Studio Paket tahap 1: Kanvas Rancangan (sejak 23 Des 2026, tahap 39) ----------
// Satu rancangan per Paket Soal (GAME). status: DRAF (disusun Pembuat utama/Ketua) → DIAJUKAN (menunggu Pakar/Ketua)
// → DISETUJUI (slot boleh diambil dan ditulis) atau PERLU_DIUBAH (kembali disusun, dengan catatan peninjau).
export const rancanganPaket = mysqlTable("rancangan_paket", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  status: mysqlEnum("status", ["DRAF", "DIAJUKAN", "DISETUJUI", "PERLU_DIUBAH"]).default("DRAF").notNull(),
  catatan: text("catatan"),
  ditinjauOleh: bigint("ditinjau_oleh", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  ditinjauAt: timestamp("ditinjau_at"),
  // Studio Paket tahap 4 (mode keroyok): Ketua menekan "Butuh bantuan" → slot kosong boleh diambil Pembuat Soal mana pun
  butuhBantuan: boolean("butuh_bantuan").default(false).notNull(),
  bantuanOleh: bigint("bantuan_oleh", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  bantuanSejak: timestamp("bantuan_sejak"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
}, (table) => ({
  unq: unique("rancangan_paket_project").on(table.projectId),
}));

// Cabang kanvas: satu bagian Alkitab (kitab + rentang pasal) dengan judul singkat, mis. "Pertobatan Saulus".
export const rancanganCabang = mysqlTable("rancangan_cabang", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  kitab: varchar("kitab", { length: 30 }).notNull(),
  pasalAwal: int("pasal_awal").notNull(),
  pasalAkhir: int("pasal_akhir").notNull(),
  judul: varchar("judul", { length: 120 }).notNull(),
  urutan: int("urutan").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  projectIdx: index("rancangan_cabang_project_idx").on(table.projectId),
}));

// Slot soal di sebuah cabang. status: KOSONG → DIAMBIL (oleh Pembuat utama atau rekan) → DRAF_SIAP (draf ditulis di slot)
// → DIMASUKKAN (Pembuat utama sudah memasukkannya ke editor paket).
export const rancanganSlot = mysqlTable("rancangan_slot", {
  id: serial("id").primaryKey(),
  cabangId: bigint("cabang_id", { mode: 'number', unsigned: true }).references(() => rancanganCabang.id, { onDelete: 'cascade' }).notNull(),
  tingkat: varchar("tingkat", { length: 10 }).notNull(),
  fokus: varchar("fokus", { length: 200 }).notNull(),
  status: mysqlEnum("status", ["KOSONG", "DIAMBIL", "DRAF_SIAP", "DIMASUKKAN"]).default("KOSONG").notNull(),
  diambilOleh: bigint("diambil_oleh", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  drafSoal: text("draf_soal"),
  drafJawaban: varchar("draf_jawaban", { length: 255 }),
  drafRujukan: varchar("draf_rujukan", { length: 80 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
}, (table) => ({
  cabangIdx: index("rancangan_slot_cabang_idx").on(table.cabangId),
}));

// Rekan paket: Pembuat Soal lain yang diundang Ketua atau Pembuat utama untuk ikut mengambil dan menulis slot di kanvas.
export const paketRekan = mysqlTable("paket_rekan", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  diundangOleh: bigint("diundang_oleh", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("paket_rekan_project_user").on(table.projectId, table.userId),
}));

// Studio Paket tahap 3 (Uji Main Bersama): sesi tim memainkan paket Quiz draf di ruang Menara Pantau khusus tim.
// soal_json = salinan soal saat sesi dimulai [{ id, question, optionA..D, correctAnswer }], supaya laporan tetap utuh
// walaupun soal diubah sesudahnya.
export const ujiMainSesi = mysqlTable("uji_main_sesi", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  dibuatOleh: bigint("dibuat_oleh", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'set null' }),
  kodeRuang: varchar("kode_ruang", { length: 8 }).notNull(),
  soalJson: text("soal_json").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  selesaiAt: timestamp("selesai_at"),
}, (table) => ({
  projectIdx: index("uji_main_sesi_project_idx").on(table.projectId),
}));

// Jawaban tiap anggota tim untuk tiap soal di sesi uji main. pilihan '' = tidak memilih sampai waktu habis.
export const ujiMainJawaban = mysqlTable("uji_main_jawaban", {
  id: serial("id").primaryKey(),
  sesiId: bigint("sesi_id", { mode: 'number', unsigned: true }).references(() => ujiMainSesi.id, { onDelete: 'cascade' }).notNull(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  soalId: int("soal_id").notNull(),
  pilihan: varchar("pilihan", { length: 1 }).notNull(),
  benar: boolean("benar").notNull(),
  waktuMs: int("waktu_ms"),
}, (table) => ({
  unq: unique("uji_main_jawaban_unik").on(table.sesiId, table.userId, table.soalId),
}));

// Catatan (tanda 🚩) anggota tim pada soal yang terasa janggal saat uji main.
export const ujiMainCatatan = mysqlTable("uji_main_catatan", {
  id: serial("id").primaryKey(),
  sesiId: bigint("sesi_id", { mode: 'number', unsigned: true }).references(() => ujiMainSesi.id, { onDelete: 'cascade' }).notNull(),
  userId: bigint("user_id", { mode: 'number', unsigned: true }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  soalId: int("soal_id").notNull(),
  catatan: varchar("catatan", { length: 300 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  sesiIdx: index("uji_main_catatan_sesi_idx").on(table.sesiId),
}));

// Studio Paket tahap 4 (jadwal mundur): pengingat "tertinggal jadwal" yang sudah dikirim, sekali per paket, tahap, dan
// putaran (putaran = jumlah baris reviews_history paket itu, jadi tahap yang diulang setelah revisi bisa diingatkan lagi).
export const pengingatJadwal = mysqlTable("pengingat_jadwal", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: 'number', unsigned: true }).references(() => projects.id, { onDelete: 'cascade' }).notNull(),
  tahap: varchar("tahap", { length: 12 }).notNull(),
  putaran: int("putaran").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  unq: unique("pengingat_jadwal_paket_tahap").on(table.projectId, table.tahap, table.putaran),
}));
