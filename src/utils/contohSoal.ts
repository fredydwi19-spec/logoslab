// Contoh soal di halaman depan: satu soal Quiz acak dari Bank Soal tanpa kunci jawaban.
// Halaman menerima tanda (token) untuk soal itu saja; POST /api/kota/contoh/jawab hanya mau memeriksa soal yang
// tandanya cocok, jadi kunci soal Bank lain tidak bisa ditanyakan satu per satu.
import { createHmac, timingSafeEqual } from "node:crypto";

export function contohToken(id: number): string {
  return createHmac("sha256", process.env.JWT_SECRET!).update("contoh-soal:" + id).digest("hex").slice(0, 32);
}

export function cekContohToken(id: number, token: unknown): boolean {
  if (!Number.isInteger(id) || id <= 0 || typeof token !== "string" || token.length !== 32) return false;
  return timingSafeEqual(Buffer.from(contohToken(id)), Buffer.from(token));
}
