// Studio Paket tahap 1: Kanvas Rancangan (/dashboard/kanvas/:id) dan API-nya (/api/kanvas/:id/...).
// Peran dicek dari database setiap permintaan (src/utils/kanvas.ts: peranKanvas, izinKanvas). Semua perubahan wajib
// sameOrigin, dan cabang/slot selalu dicek milik paket yang sama. Alur resmi paket tidak disentuh.
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, count, desc, eq, inArray, isNull, max } from "drizzle-orm";
import { db } from "../db/db";
import { notifications, paketRekan, rancanganCabang, rancanganPaket, rancanganSlot, users } from "../db/schema";
import { Layout } from "../views/layouts/Layout";
import { KanvasRancanganPage } from "../views/components/KanvasRancangan";
import { sameOrigin } from "../utils/sameOrigin";
import { bacaCabang, bacaDraf, bacaSlot } from "../utils/kanvas";
import { aksesKanvas, isiKanvas, pastikanRancangan, petaCakupan, clearCakupan } from "../services/kanvasService";

type Saya = { id: number; name: string; role: string; email: string; avatarUrl: string | null; profilePicture: string | null };
const MAKS_CABANG = 12, MAKS_SLOT = 40;

async function bacaSaya(jwtVerify: (t: string) => Promise<unknown>, token: unknown): Promise<Saya | null> {
  const payload = token ? await jwtVerify(String(token)) : null;
  if (!payload) return null;
  const [me] = await db.select({ id: users.id, name: users.name, role: users.role, email: users.email, avatarUrl: users.avatarUrl, profilePicture: users.profilePicture })
    .from(users).where(eq(users.id, Number((payload as any).id)));
  return me ?? null;
}
const gagal = (set: any, status: number, error: string) => { set.status = status; return { error }; };
const kirimNotif = async (list: { userId: number; message: string; projectId: number }[]) => { if (list.length) await db.insert(notifications).values(list); };

export const kanvasRoutes = new Elysia()
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => ({ me: await bacaSaya((t) => jwt.verify(t), cookie.auth?.value) }))

  // ---------- Halaman ----------
  .get("/dashboard/kanvas/:id", async ({ me, params, set }) => {
    if (!me) return Response.redirect("/", 302);
    const akses = await aksesKanvas(Number(params.id), me);
    if (!akses) return Response.redirect("/dashboard/" + me.role.toLowerCase().split("_")[0], 302);
    set.headers["Cache-Control"] = "no-store";
    const html = Layout({
      title: "Kanvas Rancangan",
      username: me.name,
      role: me.role,
      children: KanvasRancanganPage({ projectId: akses.project.id, kembali: "/dashboard/" + me.role.toLowerCase().split("_")[0] }),
      notifications: await db.select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt)),
      currentPage: "Kanvas Rancangan Paket Soal",
      email: me.email,
      avatarUrl: me.avatarUrl || me.profilePicture || undefined,
    });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })

  // ---------- Data ----------
  .get("/api/kanvas/:id", async ({ me, params, set }) => {
    if (!me) return gagal(set, 401, "Silakan masuk.");
    const akses = await aksesKanvas(Number(params.id), me);
    if (!akses) return gagal(set, 403, "Kamu tidak punya akses ke kanvas paket ini.");
    set.headers["Cache-Control"] = "no-store";
    return { success: true, ...(await isiKanvas(akses, me.id)), cakupan: await petaCakupan() };
  })

  // ---------- Perubahan (semua lewat satu penjaga) ----------
  .post("/api/kanvas/:id/:aksi", async ({ me, params, body, request, set }) => {
    if (!sameOrigin(request)) return gagal(set, 403, "Ditolak.");
    if (!me) return gagal(set, 401, "Silakan masuk.");
    const projectId = Number(params.id);
    const akses = await aksesKanvas(projectId, me);
    if (!akses) return gagal(set, 403, "Kamu tidak punya akses ke kanvas paket ini.");
    const { izin, project } = akses;
    const b = (body ?? {}) as Record<string, any>;
    // Cabang dan slot harus milik paket ini
    const cabangMilik = async (id: unknown) => {
      const [c] = await db.select().from(rancanganCabang).where(and(eq(rancanganCabang.id, Number(id)), eq(rancanganCabang.projectId, projectId)));
      return c ?? null;
    };
    const slotMilik = async (id: unknown) => {
      const [s] = await db.select({ slot: rancanganSlot, cabang: rancanganCabang }).from(rancanganSlot)
        .innerJoin(rancanganCabang, eq(rancanganCabang.id, rancanganSlot.cabangId))
        .where(and(eq(rancanganSlot.id, Number(id)), eq(rancanganCabang.projectId, projectId)));
      return s ?? null;
    };
    const setStatus = async (status: "DRAF" | "DIAJUKAN" | "DISETUJUI" | "PERLU_DIUBAH", extra: Record<string, unknown> = {}) => {
      await pastikanRancangan(projectId);
      await db.update(rancanganPaket).set({ status, ...extra }).where(eq(rancanganPaket.projectId, projectId));
    };

    switch (params.aksi) {
      case "cabang-tambah": {
        if (!izin.ubahStruktur) return gagal(set, 403, "Rancangan sedang ditinjau atau sudah disetujui. Buka kembali rancangan untuk mengubahnya.");
        const hasil = bacaCabang(b);
        if ("error" in hasil) return gagal(set, 400, hasil.error);
        const [jumlah] = await db.select({ n: max(rancanganCabang.urutan) }).from(rancanganCabang).where(eq(rancanganCabang.projectId, projectId));
        const ada = await db.select({ id: rancanganCabang.id }).from(rancanganCabang).where(eq(rancanganCabang.projectId, projectId));
        if (ada.length >= MAKS_CABANG) return gagal(set, 400, `Paling banyak ${MAKS_CABANG} bagian per paket.`);
        await pastikanRancangan(projectId);
        await db.insert(rancanganCabang).values({ projectId, ...hasil.data, urutan: Number(jumlah?.n ?? 0) + 1 });
        clearCakupan();
        break;
      }
      case "cabang-ubah": {
        if (!izin.ubahStruktur) return gagal(set, 403, "Rancangan tidak bisa diubah sekarang.");
        const c = await cabangMilik(b.cabangId);
        if (!c) return gagal(set, 404, "Bagian tidak ditemukan.");
        const hasil = bacaCabang(b);
        if ("error" in hasil) return gagal(set, 400, hasil.error);
        await db.update(rancanganCabang).set(hasil.data).where(eq(rancanganCabang.id, c.id));
        break;
      }
      case "cabang-hapus": {
        if (!izin.ubahStruktur) return gagal(set, 403, "Rancangan tidak bisa diubah sekarang.");
        const c = await cabangMilik(b.cabangId);
        if (!c) return gagal(set, 404, "Bagian tidak ditemukan.");
        const terisi = await db.select({ id: rancanganSlot.id }).from(rancanganSlot).where(and(eq(rancanganSlot.cabangId, c.id), inArray(rancanganSlot.status, ["DRAF_SIAP", "DIMASUKKAN"])));
        if (terisi.length) return gagal(set, 400, "Bagian ini punya slot yang sudah berisi draf. Hapus atau pindahkan slotnya dulu.");
        await db.delete(rancanganCabang).where(eq(rancanganCabang.id, c.id));
        break;
      }
      case "slot-tambah": {
        if (!izin.ubahStruktur) return gagal(set, 403, "Rancangan tidak bisa diubah sekarang.");
        const c = await cabangMilik(b.cabangId);
        if (!c) return gagal(set, 404, "Bagian tidak ditemukan.");
        const hasil = bacaSlot(b, project.gameType);
        if ("error" in hasil) return gagal(set, 400, hasil.error);
        const semua = await db.select({ id: rancanganSlot.id }).from(rancanganSlot).innerJoin(rancanganCabang, eq(rancanganCabang.id, rancanganSlot.cabangId)).where(eq(rancanganCabang.projectId, projectId));
        if (semua.length >= MAKS_SLOT) return gagal(set, 400, `Paling banyak ${MAKS_SLOT} slot per paket.`);
        await db.insert(rancanganSlot).values({ cabangId: c.id, ...hasil.data });
        clearCakupan();
        break;
      }
      case "slot-ubah": {
        if (!izin.ubahStruktur) return gagal(set, 403, "Rancangan tidak bisa diubah sekarang.");
        const s = await slotMilik(b.slotId);
        if (!s) return gagal(set, 404, "Slot tidak ditemukan.");
        const hasil = bacaSlot(b, project.gameType);
        if ("error" in hasil) return gagal(set, 400, hasil.error);
        await db.update(rancanganSlot).set(hasil.data).where(eq(rancanganSlot.id, s.slot.id));
        break;
      }
      case "slot-hapus": {
        if (!izin.ubahStruktur) return gagal(set, 403, "Rancangan tidak bisa diubah sekarang.");
        const s = await slotMilik(b.slotId);
        if (!s) return gagal(set, 404, "Slot tidak ditemukan.");
        if (s.slot.status === "DRAF_SIAP" || s.slot.status === "DIMASUKKAN") return gagal(set, 400, "Slot ini sudah berisi draf soal dan tidak bisa dihapus.");
        await db.delete(rancanganSlot).where(eq(rancanganSlot.id, s.slot.id));
        clearCakupan();
        break;
      }
      case "ajukan": {
        if (!izin.ajukan) return gagal(set, 403, "Rancangan tidak bisa diajukan sekarang.");
        const semua = await db.select({ id: rancanganSlot.id }).from(rancanganSlot).innerJoin(rancanganCabang, eq(rancanganCabang.id, rancanganSlot.cabangId)).where(eq(rancanganCabang.projectId, projectId));
        if (!semua.length) return gagal(set, 400, "Tambahkan minimal satu bagian Alkitab dengan satu slot soal sebelum mengajukan.");
        await setStatus("DIAJUKAN");
        // Peninjau: Pakar paket; bila belum ada Pakar, semua Ketua Tim
        const peninjau = project.idPakar ? [project.idPakar] : (await db.select({ id: users.id }).from(users).where(eq(users.role, "KETUA_TIM"))).map((u) => u.id);
        await kirimNotif(peninjau.filter((id) => id !== me.id).map((userId) => ({ userId, projectId, message: `Rancangan paket "${project.title}" (${semua.length} slot soal) menunggu persetujuanmu di Kanvas Rancangan.` })));
        break;
      }
      case "tinjau": {
        if (!izin.tinjau) return gagal(set, 403, "Rancangan ini tidak sedang menunggu tinjauanmu.");
        const setuju = b.keputusan === "SETUJU";
        const catatan = String(b.catatan ?? "").trim().slice(0, 1000);
        if (!setuju && catatan.length < 5) return gagal(set, 400, "Tuliskan apa yang perlu diubah (minimal 5 huruf).");
        await setStatus(setuju ? "DISETUJUI" : "PERLU_DIUBAH", { catatan: catatan || null, ditinjauOleh: me.id, ditinjauAt: new Date() });
        const penerima = [project.idPembuat, ...(setuju ? akses.rekan.map((r) => r.id) : [])].filter((id) => id !== me.id);
        await kirimNotif(penerima.map((userId) => ({ userId, projectId, message: setuju
          ? `Rancangan paket "${project.title}" disetujui ${me.name}. Slot soal di Kanvas Rancangan sekarang bisa diambil dan ditulis.`
          : `Rancangan paket "${project.title}" perlu diubah: ${catatan}` })));
        break;
      }
      case "buka-lagi": {
        if (!izin.bukaLagi) return gagal(set, 403, "Rancangan tidak bisa dibuka kembali sekarang.");
        await setStatus("DRAF", { butuhBantuan: false });
        break;
      }
      case "bantuan-buka": {
        // Mode keroyok: slot kosong boleh diambil Pembuat Soal mana pun; yang mengambil otomatis menjadi rekan paket
        if (!izin.aturBantuan) return gagal(set, 403, "Hanya Ketua Tim yang bisa meminta bantuan, setelah rancangan disetujui.");
        if (project.status === "PUBLISHED") return gagal(set, 400, "Paket ini sudah terbit.");
        const [kosong] = await db.select({ n: count() }).from(rancanganSlot).innerJoin(rancanganCabang, eq(rancanganCabang.id, rancanganSlot.cabangId))
          .where(and(eq(rancanganCabang.projectId, projectId), eq(rancanganSlot.status, "KOSONG")));
        const n = Number(kosong?.n ?? 0);
        if (!n) return gagal(set, 400, "Tidak ada slot kosong. Tambahkan slot lewat \"Buka kembali untuk diubah\" bila paket masih butuh soal.");
        if (akses.butuhBantuan) break;
        await db.update(rancanganPaket).set({ butuhBantuan: true, bantuanOleh: me.id, bantuanSejak: new Date() }).where(eq(rancanganPaket.projectId, projectId));
        const tim = new Set([project.idPembuat, ...akses.rekan.map((r) => r.id)]);
        const relawan = (await db.select({ id: users.id }).from(users).where(eq(users.role, "PEMBUAT_GAME"))).map((u) => u.id).filter((id) => !tim.has(id));
        await kirimNotif(relawan.map((userId) => ({ userId, projectId, message: `${me.name} meminta bantuan untuk paket "${project.title}": ${n} slot soal masih kosong. Ambil satu slot di Kanvas Rancangan bila kamu sedang luang.` })));
        await kirimNotif(project.idPembuat !== me.id ? [{ userId: project.idPembuat, projectId, message: `${me.name} membuka mode "Butuh bantuan" di paket "${project.title}". Pembuat Soal lain boleh mengambil slot kosong dan otomatis menjadi rekan.` }] : []);
        break;
      }
      case "bantuan-tutup": {
        if (!izin.aturBantuan) return gagal(set, 403, "Hanya Ketua Tim yang bisa menutup permintaan bantuan.");
        await db.update(rancanganPaket).set({ butuhBantuan: false }).where(eq(rancanganPaket.projectId, projectId));
        break;
      }
      case "slot-ambil": {
        if (!izin.ambilSlot) return gagal(set, 403, "Slot baru bisa diambil setelah rancangan disetujui.");
        const s = await slotMilik(b.slotId);
        if (!s) return gagal(set, 404, "Slot tidak ditemukan.");
        // Diambil hanya bila masih kosong (dua orang yang mengklik bersamaan tidak bisa sama-sama mendapatkannya)
        const [res] = await db.update(rancanganSlot).set({ status: "DIAMBIL", diambilOleh: me.id })
          .where(and(eq(rancanganSlot.id, s.slot.id), eq(rancanganSlot.status, "KOSONG"), isNull(rancanganSlot.diambilOleh)));
        if (res.affectedRows !== 1) return gagal(set, 409, "Slot ini baru saja diambil orang lain.");
        if (akses.peran === "RELAWAN") {
          // Relawan mode keroyok otomatis menjadi rekan paket (boleh menulis draf, juga di editor paket)
          const [r] = await db.insert(paketRekan).ignore().values({ projectId, userId: me.id, diundangOleh: akses.rancangan?.bantuanOleh ?? null });
          if (r.affectedRows === 1) await kirimNotif([project.idPembuat, akses.rancangan?.bantuanOleh].filter((id, i, a): id is number => !!id && id !== me.id && a.indexOf(id) === i)
            .map((userId) => ({ userId, projectId, message: `${me.name} membantu paket "${project.title}" dan mengambil slot "${s.slot.fokus}". Ia sekarang rekan paket.` })));
        }
        break;
      }
      case "slot-lepas": {
        const s = await slotMilik(b.slotId);
        if (!s) return gagal(set, 404, "Slot tidak ditemukan.");
        const milikku = s.slot.diambilOleh === me.id;
        if (!milikku && akses.peran !== "PEMBUAT" && akses.peran !== "KETUA") return gagal(set, 403, "Hanya pengambil slot, Pembuat utama, atau Ketua yang bisa melepasnya.");
        if (s.slot.status === "DIMASUKKAN") return gagal(set, 400, "Slot ini sudah dimasukkan ke editor paket.");
        await db.update(rancanganSlot).set({ status: "KOSONG", diambilOleh: null, drafSoal: null, drafJawaban: null, drafRujukan: null }).where(eq(rancanganSlot.id, s.slot.id));
        break;
      }
      case "slot-draf": {
        const s = await slotMilik(b.slotId);
        if (!s) return gagal(set, 404, "Slot tidak ditemukan.");
        if (s.slot.diambilOleh !== me.id) return gagal(set, 403, "Ambil slot ini dulu sebelum menulis drafnya.");
        if (s.slot.status === "DIMASUKKAN") return gagal(set, 400, "Slot ini sudah dimasukkan ke editor paket.");
        const hasil = bacaDraf(b);
        if ("error" in hasil) return gagal(set, 400, hasil.error);
        await db.update(rancanganSlot).set({ ...hasil.data, status: "DRAF_SIAP" }).where(eq(rancanganSlot.id, s.slot.id));
        if (s.slot.status !== "DRAF_SIAP" && project.idPembuat !== me.id)
          await kirimNotif([{ userId: project.idPembuat, projectId, message: `${me.name} menulis draf soal "${s.slot.fokus}" di Kanvas Rancangan paket "${project.title}".` }]);
        break;
      }
      case "slot-dimasukkan": {
        if (!izin.tandaiDimasukkan) return gagal(set, 403, "Hanya Pembuat utama yang menandai draf sudah dimasukkan ke editor.");
        const s = await slotMilik(b.slotId);
        if (!s) return gagal(set, 404, "Slot tidak ditemukan.");
        if (s.slot.status !== "DRAF_SIAP" && s.slot.status !== "DIMASUKKAN") return gagal(set, 400, "Slot ini belum punya draf.");
        await db.update(rancanganSlot).set({ status: s.slot.status === "DIMASUKKAN" ? "DRAF_SIAP" : "DIMASUKKAN" }).where(eq(rancanganSlot.id, s.slot.id));
        break;
      }
      case "rekan-undang": {
        if (!izin.undangRekan) return gagal(set, 403, "Hanya Ketua atau Pembuat utama yang bisa mengundang rekan.");
        const [calon] = await db.select({ id: users.id, role: users.role, name: users.name }).from(users).where(eq(users.id, Number(b.userId)));
        if (!calon || calon.role !== "PEMBUAT_GAME" || calon.id === project.idPembuat) return gagal(set, 400, "Rekan harus Pembuat Soal lain.");
        const [res] = await db.insert(paketRekan).ignore().values({ projectId, userId: calon.id, diundangOleh: me.id });
        // Dari saran penulis: undangan menyebut bagian Alkitab yang disarankan untuknya
        const bagian = b.cabangId ? await cabangMilik(b.cabangId) : null;
        const untuk = bagian ? ` untuk bagian "${bagian.judul}" (${bagian.kitab} ${bagian.pasalAwal}${bagian.pasalAkhir !== bagian.pasalAwal ? "–" + bagian.pasalAkhir : ""})` : "";
        if (res.affectedRows === 1) await kirimNotif([{ userId: calon.id, projectId, message: `${me.name} mengundangmu menjadi rekan di paket "${project.title}"${untuk}. Buka Kanvas Rancangan dari dashboard-mu untuk mengambil slot soal.` }]);
        break;
      }
      case "rekan-keluarkan": {
        if (!izin.undangRekan) return gagal(set, 403, "Hanya Ketua atau Pembuat utama yang bisa mengeluarkan rekan.");
        const userId = Number(b.userId);
        await db.delete(paketRekan).where(and(eq(paketRekan.projectId, projectId), eq(paketRekan.userId, userId)));
        // Slot rekan yang belum berisi draf dikembalikan kosong; draf yang sudah ditulis tetap tersimpan
        const cabangIds = (await db.select({ id: rancanganCabang.id }).from(rancanganCabang).where(eq(rancanganCabang.projectId, projectId))).map((c) => c.id);
        if (cabangIds.length) await db.update(rancanganSlot).set({ status: "KOSONG", diambilOleh: null })
          .where(and(inArray(rancanganSlot.cabangId, cabangIds), eq(rancanganSlot.diambilOleh, userId), eq(rancanganSlot.status, "DIAMBIL")));
        break;
      }
      default:
        return gagal(set, 404, "Aksi tidak dikenal.");
    }
    const segar = await aksesKanvas(projectId, me);
    return segar ? { success: true, ...(await isiKanvas(segar, me.id)) } : { success: true };
  });
