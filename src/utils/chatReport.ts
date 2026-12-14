import { eq } from "drizzle-orm";
import { db } from "../db/db";
import { chatReports, notifications, users } from "../db/schema";
import { reportAllowed, type ReportReason } from "./chat";

// Simpan laporan pesan obrolan dan beri tahu semua Ketua Tim.
// Semua isi (pesan, nama, konteks) berasal dari memori server, bukan dari kiriman pelapor.
export async function saveChatReport(report: {
  reporterId: number;
  reporterName: string;
  reportedUserId: number;
  reportedName: string;
  place: string;
  message: string;
  context: { name: string; text: string }[];
  reason: ReportReason;
}) {
  await db.insert(chatReports).values({
    reporterId: report.reporterId,
    reportedUserId: report.reportedUserId,
    place: report.place.slice(0, 60),
    message: report.message.slice(0, 200),
    context: JSON.stringify(report.context.slice(-5)),
    reason: report.reason,
    createdAt: new Date(), // diisi dari server (bukan now() database) supaya zona waktunya sama dengan reviewedAt
  });
  const ketua = await db.select({ id: users.id }).from(users).where(eq(users.role, "KETUA_TIM"));
  if (ketua.length) {
    const message = `Laporan obrolan baru di ${report.place}: pesan dari ${report.reportedName} dilaporkan oleh ${report.reporterName}. Buka menu Laporan Obrolan.`;
    await db.insert(notifications).values(ketua.map((k) => ({ userId: k.id, message })));
  }
}

// Batas laporan per akun (bersama untuk Kota dan Tangga; tidak hilang saat sambung ulang)
const reportTimes = new Map<number, number[]>();
export function canReport(userId: number, now = Date.now()) {
  let times = reportTimes.get(userId);
  if (!times) { times = []; reportTimes.set(userId, times); }
  return reportAllowed(times, now);
}
