import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "../db/db";
import { chatMutes, chatReports, notifications } from "../db/schema";
import { longerMute, muteActive, muteText, muteUntil, type MuteState } from "./chat";
export { MUTE_OPTIONS, muteText, type MuteState } from "./chat";

// Larangan mengobrol: pemain tetap bisa bermain, hanya tidak bisa mengirim pesan obrolan di Kota Logos dan ruang Tangga Yakub.
// Larangan aktif disalin ke memori (satu server) supaya setiap pesan tidak perlu bertanya ke database.

const active = new Map<number, MuteState>();
let loaded: Promise<void> | null = null;
function load() {
  loaded ??= (async () => {
    const rows = await db.select({ userId: chatMutes.userId, until: chatMutes.until }).from(chatMutes)
      .where(and(isNull(chatMutes.liftedAt), or(isNull(chatMutes.until), gt(chatMutes.until, new Date()))));
    rows.forEach((r) => {
      const until = r.until ? r.until.getTime() : null;
      const prev = active.get(r.userId);
      active.set(r.userId, prev ? longerMute(prev, { until }) : { until }); // beberapa larangan aktif: pakai yang paling lama
    });
  })().catch((err) => { loaded = null; throw err; });
  return loaded;
}

// Dipanggil server obrolan (kotaLive/tanggaLive) agar pemain yang sedang tersambung langsung tahu
type Listener = (userId: number, mute: MuteState | null) => void;
const listeners: Listener[] = [];
export function onMuteChange(listener: Listener) { listeners.push(listener); }
const emit = (userId: number, mute: MuteState | null) => listeners.forEach((l) => { try { l(userId, mute); } catch { /* abaikan */ } });

export async function getMute(userId: number): Promise<MuteState | null> {
  await load();
  const mute = active.get(userId);
  if (mute && !muteActive(mute)) { active.delete(userId); return null; }
  return mute ?? null;
}

export async function muteUser(opts: { userId: number; by: number; days: number; reportId?: number | null }) {
  await load();
  const now = new Date();
  // Larangan lama yang masih berlaku diganti dengan yang baru
  await db.update(chatMutes).set({ liftedAt: now, liftedBy: opts.by })
    .where(and(eq(chatMutes.userId, opts.userId), isNull(chatMutes.liftedAt)));
  const until = muteUntil(opts.days, now.getTime());
  await db.insert(chatMutes).values({ userId: opts.userId, mutedBy: opts.by, reportId: opts.reportId ?? null, until: until ? new Date(until) : null, createdAt: now });
  if (opts.reportId) {
    await db.update(chatReports).set({ status: "SELESAI", reviewedBy: opts.by, reviewedAt: now }).where(eq(chatReports.id, opts.reportId));
  }
  const mute = { until };
  active.set(opts.userId, mute);
  await db.insert(notifications).values({
    userId: opts.userId,
    message: `Kamu dilarang mengirim pesan di obrolan Kota Logos dan Tangga Yakub ${muteText(mute)} karena laporan pesan yang tidak sesuai aturan. Kamu tetap bisa bermain seperti biasa.`,
  });
  emit(opts.userId, mute);
  return mute;
}

export async function liftMute(userId: number, by: number) {
  await load();
  await db.update(chatMutes).set({ liftedAt: new Date(), liftedBy: by })
    .where(and(eq(chatMutes.userId, userId), isNull(chatMutes.liftedAt)));
  const had = active.delete(userId);
  if (had) {
    await db.insert(notifications).values({ userId, message: "Larangan mengobrol untukmu sudah dicabut. Kamu bisa mengirim pesan lagi. Tetap jaga sopan santun ya!" });
  }
  emit(userId, null);
}
