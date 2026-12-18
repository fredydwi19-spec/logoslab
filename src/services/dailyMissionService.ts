// Misi harian Logos World: membaca dan mencatat kemajuan pemain, lalu memberi XP.
// Semua pengecekan dilakukan di server: nama warga dicek dari daftar warga, kunjungan dari posisi pemain
// yang diterima server, dan kegiatan belajar dari tabel level_attempts / materi_read_progress / user_journals.
import { and, eq, gte, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { db } from "../db/db";
import { dailyMissions, gerbangAttempts, kotaGameResults, quizDuels, tembokRounds, materiReadProgress, notifications, projects, userJournals, users, xpLogs } from "../db/schema";
import { appHour, appUtcOffset } from "../utils/timezone";
import { addXp } from "./xpService";
import { JOURNAL_XP_MIN_LENGTH } from "../routes/journals";
import {
  BONUS_KEY, MISSION_BONUS_XP, MISSION_KEYS, MISSION_XP, REMINDER_HOUR, REMINDER_KEY,
  addTalk, reminderText, missionDay, missionsForDay, type Mission, type MissionKey,
} from "../utils/dailyMissions";

export type MissionView = { key: MissionKey; title: string; hint: string; progress: number; target: number; done: boolean; place?: string };
export type MissionState = { day: string; missions: MissionView[]; bonus: boolean; bonusXp: number; missionXp: number; xpToday: number };
export type MissionUpdate = { state: MissionState; finished: string[] }; // finished = judul misi yang baru saja selesai

// Ada materi terbit atau tidak (disimpan sebentar supaya tidak bertanya ke database terus-menerus)
let materiCache: { at: number; value: boolean } | null = null;
async function hasPublishedMateri(): Promise<boolean> {
  if (materiCache && Date.now() - materiCache.at < 10 * 60 * 1000) return materiCache.value;
  const [row] = await db.select({ id: projects.id }).from(projects)
    .where(and(eq(projects.type, "MATERI"), eq(projects.status, "PUBLISHED"))).limit(1);
  materiCache = { at: Date.now(), value: !!row };
  return materiCache.value;
}

// Misi hari ini (sama untuk semua pemain)
export async function todayMissions(): Promise<{ day: string; missions: Mission[] }> {
  const day = missionDay();
  return { day, missions: missionsForDay(day, await hasPublishedMateri()) };
}

type Row = typeof dailyMissions.$inferSelect;

function buildState(day: string, missions: Mission[], rows: Row[]): MissionState {
  const byKey = new Map(rows.map((r) => [r.missionKey, r]));
  const views = missions.map((m) => {
    const row = byKey.get(m.key);
    return { key: m.key, title: m.title, hint: m.hint, place: m.place, progress: Math.min(row?.progress ?? 0, m.target), target: m.target, done: !!row?.completedAt };
  });
  const bonus = !!byKey.get(BONUS_KEY)?.completedAt;
  const xpToday = rows.reduce((sum, r) => sum + (r.xp ?? 0), 0);
  return { day, missions: views, bonus, bonusXp: MISSION_BONUS_XP, missionXp: MISSION_XP, xpToday };
}

// Daftar misi untuk tamu (tanpa kemajuan)
export async function guestMissionState(): Promise<MissionState> {
  const { day, missions } = await todayMissions();
  return buildState(day, missions, []);
}

const readSeen = (row: Row | undefined): string[] => {
  try {
    const list = JSON.parse(row?.seen || "[]");
    return Array.isArray(list) ? list.filter((n) => typeof n === "string") : [];
  } catch { return []; }
};

// Ubah kemajuan satu misi dalam satu transaksi. change() mengembalikan kemajuan baru, atau null bila tidak berubah.
// Semua baris pemain di hari itu dikunci dulu, supaya XP (termasuk bonus) tidak pernah diberikan dua kali.
async function advance(userId: number, key: MissionKey, change: (mission: Mission, row: Row | undefined) => { progress: number; seen?: string[] } | null): Promise<MissionUpdate | null> {
  const { day, missions } = await todayMissions();
  const mission = missions.find((m) => m.key === key);
  if (!mission) return null;
  return db.transaction(async (tx) => {
    await tx.insert(dailyMissions).values({ userId, day, missionKey: key, target: mission.target })
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });
    const rows = await tx.select().from(dailyMissions)
      .where(and(eq(dailyMissions.userId, userId), eq(dailyMissions.day, day))).for("update");
    const row = rows.find((r) => r.missionKey === key);
    if (!row || row.completedAt) return null;
    const next = change(mission, row);
    if (!next || next.progress <= row.progress) return null;
    const progress = Math.min(next.progress, mission.target);
    const done = progress >= mission.target;
    const now = new Date();
    const finished: string[] = [];
    await tx.update(dailyMissions).set({
      progress,
      ...(next.seen ? { seen: JSON.stringify(next.seen) } : {}),
      ...(done ? { completedAt: now, xp: MISSION_XP } : {}),
    }).where(eq(dailyMissions.id, row.id));
    Object.assign(row, { progress, ...(next.seen ? { seen: JSON.stringify(next.seen) } : {}), ...(done ? { completedAt: now, xp: MISSION_XP } : {}) });
    if (done) {
      await addXp(tx, userId, MISSION_XP, "MISI", `Misi harian: ${mission.title}`);
      finished.push(mission.title);
      const allDone = MISSION_KEYS.every((k) => rows.find((r) => r.missionKey === k)?.completedAt);
      if (allDone && !rows.some((r) => r.missionKey === BONUS_KEY)) {
        await tx.insert(dailyMissions).values({ userId, day, missionKey: BONUS_KEY, progress: 1, target: 1, xp: MISSION_BONUS_XP, completedAt: now });
        rows.push({ id: 0, userId, day, missionKey: BONUS_KEY, progress: 1, target: 1, seen: null, xp: MISSION_BONUS_XP, completedAt: now, createdAt: now });
        await addXp(tx, userId, MISSION_BONUS_XP, "MISI", "Bonus semua misi harian");
        finished.push("Semua misi hari ini");
      }
    }
    return { state: buildState(day, missions, rows), finished };
  });
}

// Pemain selesai bercakap dengan seorang warga
export function recordTalk(userId: number, npcName: unknown) {
  return advance(userId, "BICARA", (_m, row) => {
    const seen = addTalk(readSeen(row), npcName);
    return seen ? { progress: seen.length, seen } : null;
  });
}

// Pemain berada di sebuah tempat (nama dari placeName di kota-tempat.js)
export function recordVisit(userId: number, place: string) {
  return advance(userId, "KUNJUNGI", (mission) => (mission.place === place ? { progress: 1 } : null));
}

// Apakah kegiatan belajar hari ini sudah dilakukan (dicek dari tabel kegiatan masing-masing)
async function activityDoneToday(userId: number, mission: Mission, day: string): Promise<boolean> {
  const local = (col: unknown) => sql`DATE(CONVERT_TZ(${col}, '+00:00', ${appUtcOffset()}))`;
  if (mission.activity === "LEVEL") {
    // Satu permainan selesai di gedung Kota hari ini (kunci misi tetap "LEVEL" agar misi lama yang tersimpan tetap terbaca).
    // Menara Pantau tidak dihitung karena hasilnya tidak disimpan; Arena Duel dihitung untuk penantang (barisnya dibuat saat selesai).
    for (const [table, owner] of [[gerbangAttempts, gerbangAttempts.userId], [tembokRounds, tembokRounds.userId], [kotaGameResults, kotaGameResults.userId], [quizDuels, quizDuels.challengerId]] as const) {
      const [row] = await db.select({ id: sql`1` }).from(table as any)
        .where(and(eq(owner, userId), sql`${local((table as any).createdAt)} = ${day}`)).limit(1);
      if (row) return true;
    }
    return false;
  }
  if (mission.activity === "MATERI") {
    const [row] = await db.select({ id: materiReadProgress.id }).from(materiReadProgress)
      .where(and(
        eq(materiReadProgress.userId, userId),
        sql`${local(materiReadProgress.updatedAt)} = ${day}`,
        sql`(${materiReadProgress.isCompleted} = 1 OR GREATEST(COALESCE(${materiReadProgress.scrollPercentage}, 0), COALESCE(${materiReadProgress.videoWatchedPercentage}, 0)) >= 80)`,
      )).limit(1);
    return !!row;
  }
  if (mission.activity === "JURNAL") {
    const [row] = await db.select({ id: userJournals.id }).from(userJournals)
      .where(and(
        eq(userJournals.userId, userId),
        sql`${local(userJournals.createdAt)} = ${day}`,
        sql`CHAR_LENGTH(${userJournals.reflectionText}) >= ${JOURNAL_XP_MIN_LENGTH}`, // jurnal sungguhan, sama dengan syarat XP jurnal
      )).limit(1);
    return !!row;
  }
  return false;
}

// Keadaan misi pemain hari ini. Kegiatan belajar (main level, baca materi, tulis jurnal) dicek di sini,
// karena dilakukan di halaman lain; hasilnya terlihat saat pemain kembali ke Logos World.
export async function getMissions(userId: number): Promise<MissionUpdate> {
  const { day, missions } = await todayMissions();
  const rows = await db.select().from(dailyMissions).where(and(eq(dailyMissions.userId, userId), eq(dailyMissions.day, day)));
  const activity = missions.find((m) => m.key === "KEGIATAN");
  const activityRow = rows.find((r) => r.missionKey === "KEGIATAN");
  if (activity && !activityRow?.completedAt && await activityDoneToday(userId, activity, day)) {
    const update = await advance(userId, "KEGIATAN", () => ({ progress: 1 }));
    if (update) return update;
  }
  return { state: buildState(day, missions, rows), finished: [] };
}

// Pengingat misi harian (dijalankan berkala dari src/index.tsx). Mulai REMINDER_HOUR WITA, pemain aktif
// (mendapat XP dalam 7 hari terakhir) yang belum menyelesaikan semua misi hari ini mendapat satu notifikasi.
// Baris PENGINGAT di daily_missions (kunci unik pemain + hari) menjamin paling banyak sekali sehari,
// juga bila server dijalankan ulang. Mengembalikan jumlah notifikasi yang dikirim.
export async function sendMissionReminders(now = new Date()): Promise<number> {
  if (appHour(now) < REMINDER_HOUR) return 0;
  const day = missionDay(now);
  const weekAgo = new Date(now.getTime() - 7 * 86400000);
  const active = await db.selectDistinct({ id: users.id }).from(xpLogs)
    .innerJoin(users, eq(users.id, xpLogs.userId))
    .where(and(eq(users.role, "USER"), gte(xpLogs.createdAt, weekAgo), ne(xpLogs.source, "AWAL")));
  if (!active.length) return 0;
  // Lewati yang sudah diingatkan atau sudah menyelesaikan semua misi (ada baris BONUS) hari ini
  const skip = new Set((await db.select({ userId: dailyMissions.userId }).from(dailyMissions)
    .where(and(eq(dailyMissions.day, day), inArray(dailyMissions.missionKey, [REMINDER_KEY, BONUS_KEY]),
      inArray(dailyMissions.userId, active.map((a) => a.id))))).map((r) => r.userId));
  let sent = 0;
  for (const { id: userId } of active) {
    if (skip.has(userId)) continue;
    const { state } = await getMissions(userId); // juga mencatat kegiatan belajar yang sudah dilakukan
    if (state.day !== day) continue;
    const message = reminderText(state.missions.filter((m) => !m.done).length);
    if (!message) continue;
    const delivered = await db.transaction(async (tx) => {
      const [res] = await tx.insert(dailyMissions).ignore()
        .values({ userId, day, missionKey: REMINDER_KEY, progress: 1, target: 1, completedAt: new Date() });
      if (res.affectedRows !== 1) return false; // sudah diingatkan (misalnya oleh proses lain)
      await tx.insert(notifications).values({ userId, message });
      return true;
    });
    if (delivered) sent++;
  }
  return sent;
}
