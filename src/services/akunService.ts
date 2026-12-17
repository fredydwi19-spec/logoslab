// Unduh data pemain dan hapus akun pemain (tahap 13, UU Pelindungan Data Pribadi).
// Nama tabel/kolom berasal dari daftar tetap di src/utils/privasi.ts (bukan input pengguna), jadi aman disisipkan dengan sql.raw;
// id pengguna tetap dikirim sebagai parameter.
import { eq, sql } from "drizzle-orm";
import { db } from "../db/db";
import { users } from "../db/schema";
import { DATA_PEMAIN, DATA_TIM, KOLOM_PROFIL_UNDUH } from "../utils/privasi";

const nama = (x: string) => sql.raw("`" + x.replace(/`/g, "") + "`");

// Tabel yang benar-benar ada di database ini (tabel lama bisa saja tidak ada)
async function tabelYangAda(): Promise<Set<string>> {
  const [rows]: any = await db.execute(sql`SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()`);
  return new Set((rows as { t: string }[]).map((r) => r.t));
}

// Semua data milik pemain dalam satu objek JSON (tanpa password, id Google, dan token)
export async function kumpulkanDataPemain(userId: number) {
  const [akun] = await db.select().from(users).where(eq(users.id, userId));
  if (!akun) return null;
  const profil = Object.fromEntries(KOLOM_PROFIL_UNDUH.map((k) => [k, (akun as any)[k] ?? null]));
  const ada = await tabelYangAda();
  const data: Record<string, unknown[]> = {};
  for (const { tabel, kolom, unduh } of DATA_PEMAIN) {
    if (!unduh || !ada.has(tabel)) continue;
    const [rows]: any = await db.execute(sql`SELECT * FROM ${nama(tabel)} WHERE ${nama(kolom)} = ${userId}`);
    const kunci = tabel === "quiz_duels" ? `${tabel} (${kolom === "challenger_id" ? "sebagai penantang" : "sebagai lawan"})` : tabel;
    data[kunci] = [...(data[kunci] ?? []), ...(rows as unknown[])];
  }
  return {
    keterangan: "Data akunmu di Logos LAB. Password tidak ikut disimpan di file ini.",
    diunduhPada: new Date().toISOString(),
    profil,
    data,
  };
}

// Apakah akun ini punya karya atau tinjauan tim (paket, materi, review, obrolan proyek, Bank Soal)?
export async function punyaDataTim(userId: number): Promise<boolean> {
  const ada = await tabelYangAda();
  for (const { tabel, kolom } of DATA_TIM) {
    if (!ada.has(tabel)) continue;
    const [rows]: any = await db.execute(sql`SELECT 1 AS x FROM ${nama(tabel)} WHERE ${nama(kolom)} = ${userId} LIMIT 1`);
    if ((rows as unknown[]).length > 0) return true;
  }
  return false;
}

// Hapus akun pemain beserta seluruh datanya dalam satu transaksi (gagal di tengah = tidak ada yang terhapus).
// Pemanggil wajib sudah memastikan akun ini pemain (role USER) tanpa data tim.
export async function hapusAkunPemain(userId: number): Promise<void> {
  const ada = await tabelYangAda();
  await db.transaction(async (tx) => {
    for (const { tabel, kolom } of DATA_PEMAIN) {
      if (!ada.has(tabel)) continue;
      await tx.execute(sql`DELETE FROM ${nama(tabel)} WHERE ${nama(kolom)} = ${userId}`);
    }
    // Duel yang dimenangkan pemain ini sudah ikut terhapus lewat challenger/opponent; sisanya (jika ada) dikosongkan
    if (ada.has("quiz_duels")) await tx.execute(sql`UPDATE quiz_duels SET winner_id = NULL WHERE winner_id = ${userId}`);
    await tx.delete(users).where(eq(users.id, userId));
  });
}
