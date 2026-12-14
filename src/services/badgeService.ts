// Lencana "Tamat Game" (achievements.achievement_type = GAME_SELESAI): diberikan otomatis saat pemain lulus
// semua level terbit sebuah game. Kunci unik (pemain, proyek, jenis) di tabel achievements menjamin hanya sekali.
import { db } from "../db/db";
import { achievements, notifications } from "../db/schema";

// Berikan lencana bila belum punya. Mengembalikan true bila lencana baru saja diberikan.
export async function awardGameBadge(userId: number, project: { id: number; title: string }): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [res] = await tx.insert(achievements).ignore().values({ userId, projectId: project.id, achievementType: "GAME_SELESAI" });
    if (res.affectedRows !== 1) return false;
    await tx.insert(notifications).values({
      userId,
      projectId: project.id,
      message: `Selamat! Kamu lulus semua level game "${project.title}" dan mendapat lencana Tamat Game. Lihat di Koleksi Lencana dashboard-mu.`,
    });
    return true;
  });
}
