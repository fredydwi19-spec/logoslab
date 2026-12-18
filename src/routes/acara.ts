import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "../db/db";
import { acaraMingguan, notifications, users } from "../db/schema";
import { Layout } from "../views/layouts/Layout";
import { KetuaAcaraDaftar, KetuaAcaraUbah } from "../views/components/KetuaAcara";
import { sameOrigin } from "../utils/sameOrigin";
import { ACARA_PAKET_MAKS, bacaAcara, statusAcara, tambahHari, tempatAcara } from "../utils/acaraMingguan";
import { acaraUntukPemain, clearAcaraCache, daftarAcara, lengkapiAcara, paketUntukTempat, seninIni, statistikAcara } from "../services/acaraService";

// Acara Mingguan (tahap 36). Hanya Ketua Tim yang membuat, mengubah, dan menghapus acara (dicek dari database).
// Pemain membaca acara minggu ini lewat GET /api/kota/acara.

export const acaraApiRoutes = new Elysia({ prefix: "/api/kota/acara" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .get("/", async ({ jwt, cookie, set }) => {
    const payload = cookie.auth?.value ? await jwt.verify(String(cookie.auth.value)) : null;
    set.headers["Cache-Control"] = "no-store";
    try {
      return { success: true, acara: await acaraUntukPemain(payload ? Number((payload as any).id) : null) };
    } catch (err: any) {
      console.error("Acara gagal dimuat:", err?.message ?? err);
      set.status = 500;
      return { error: "Acara gagal dimuat." };
    }
  });

const kembali = (path: string, kunci: "galat" | "info", pesan: string) =>
  Response.redirect(`${path}?${kunci}=${encodeURIComponent(pesan)}`, 303);
const teksQuery = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 200) : null);

export const acaraDashboardRoutes = new Elysia({ prefix: "/dashboard/acara" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => {
    const token = cookie.auth?.value;
    const payload = token ? await jwt.verify(String(token)) : null;
    const [me] = payload
      ? await db.select({ id: users.id, name: users.name, role: users.role, email: users.email, avatarUrl: users.avatarUrl, profilePicture: users.profilePicture })
          .from(users).where(eq(users.id, Number((payload as any).id)))
      : [];
    return { me: me ?? null };
  })
  .onBeforeHandle(({ me, set }) => {
    if (!me) return Response.redirect("/", 302);
    if (me.role !== "KETUA_TIM") return Response.redirect("/dashboard/" + me.role.toLowerCase().split("_")[0], 302);
    set.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, proxy-revalidate";
  })
  .get("/", async ({ me, query }) => {
    const acara = await daftarAcara();
    const senin = seninIni();
    const html = Layout({
      title: "Acara Mingguan",
      username: me!.name,
      role: "KETUA_TIM",
      children: KetuaAcaraDaftar({
        acara, seninIni: senin, mingguAwal: tambahHari(senin, 7), statistik: await statistikAcara(acara.map((a) => a.id)),
        galat: teksQuery(query.galat), info: teksQuery(query.info),
      }),
      notifications: await db.select().from(notifications).where(eq(notifications.userId, me!.id)).orderBy(desc(notifications.createdAt)),
      currentPage: "Acara Mingguan — Ketua Tim",
      email: me!.email,
      avatarUrl: me!.avatarUrl || me!.profilePicture || undefined,
    });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Buat acara: minggu yang sudah lewat ditolak; satu acara per minggu
  .post("/", async ({ me, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return "Ditolak"; }
    const hasil = bacaAcara((body ?? {}) as Record<string, unknown>);
    if ("error" in hasil) return kembali("/dashboard/acara", "galat", hasil.error);
    if (hasil.data.minggu < seninIni()) return kembali("/dashboard/acara", "galat", "Minggu itu sudah lewat. Pilih minggu ini atau minggu yang akan datang.");
    const [ada] = await db.select({ id: acaraMingguan.id }).from(acaraMingguan).where(eq(acaraMingguan.minggu, hasil.data.minggu));
    if (ada) return kembali("/dashboard/acara", "galat", "Minggu itu sudah punya acara. Pilih minggu lain atau ubah acara yang ada.");
    const [res] = await db.insert(acaraMingguan).values({ ...hasil.data, paket: "[]", dibuatOleh: me!.id });
    clearAcaraCache();
    // Beri tahu Pembuat Soal dan Pakar supaya menyiapkan paketnya
    const tim = await db.select({ id: users.id }).from(users).where(inArray(users.role, ["PEMBUAT_GAME", "PAKAR"]));
    if (tim.length) await db.insert(notifications).values(tim.map((u) => ({
      userId: u.id,
      message: `Acara Mingguan baru: "${hasil.data.nama}" (${tempatAcara(hasil.data.kota, hasil.data.gedung)}). Lihat kebutuhan paketnya di dashboard.`,
    })));
    return Response.redirect(`/dashboard/acara/${res.insertId}?info=${encodeURIComponent("Acara tersimpan. Pasang paketnya di sini setelah paket terbit.")}`, 303);
  })
  .get("/:id", async ({ me, params, query }) => {
    const [row] = await db.select().from(acaraMingguan).where(eq(acaraMingguan.id, Number(params.id)));
    if (!row || statusAcara(row.minggu, seninIni()) === "SELESAI") return Response.redirect("/dashboard/acara", 302);
    const acara = await lengkapiAcara(row);
    const html = Layout({
      title: "Ubah Acara",
      username: me!.name,
      role: "KETUA_TIM",
      children: KetuaAcaraUbah({ acara, seninIni: seninIni(), tersedia: await paketUntukTempat(row.kota, row.gedung), galat: teksQuery(query.galat), info: teksQuery(query.info) }),
      notifications: await db.select().from(notifications).where(eq(notifications.userId, me!.id)).orderBy(desc(notifications.createdAt)),
      currentPage: "Acara Mingguan — Ketua Tim",
      email: me!.email,
      avatarUrl: me!.avatarUrl || me!.profilePicture || undefined,
    });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Ubah acara: minggu dan gedung hanya bisa diubah sebelum acara dimulai; paket harus terbit untuk gedung acara
  .post("/:id", async ({ body, params, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return "Ditolak"; }
    const id = Number(params.id);
    const [row] = await db.select().from(acaraMingguan).where(eq(acaraMingguan.id, id));
    const senin = seninIni();
    if (!row || statusAcara(row.minggu, senin) === "SELESAI") return kembali("/dashboard/acara", "galat", "Acara itu tidak ada atau sudah selesai.");
    const form = (body ?? {}) as Record<string, unknown>;
    const terkunci = statusAcara(row.minggu, senin) === "BERLANGSUNG";
    const hasil = bacaAcara(terkunci ? { ...form, minggu: row.minggu, tempat: `${row.kota ?? "yerusalem"}:${row.gedung}` } : form);
    const balik = `/dashboard/acara/${id}`;
    if ("error" in hasil) return kembali(balik, "galat", hasil.error);
    if (!terkunci && hasil.data.minggu < senin) return kembali(balik, "galat", "Minggu itu sudah lewat. Pilih minggu ini atau minggu yang akan datang.");
    if (hasil.data.minggu !== row.minggu) {
      const [ada] = await db.select({ id: acaraMingguan.id }).from(acaraMingguan).where(eq(acaraMingguan.minggu, hasil.data.minggu));
      if (ada) return kembali(balik, "galat", "Minggu itu sudah punya acara. Pilih minggu lain.");
    }
    // Paket: hanya paket terbit untuk gedung acara (gedung boleh berubah sebelum acara, jadi dicek dengan gedung baru)
    const pilihan = [form.paket].flat().map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (pilihan.length > ACARA_PAKET_MAKS) return kembali(balik, "galat", `Paling banyak ${ACARA_PAKET_MAKS} paket per acara.`);
    const sah = new Set((await paketUntukTempat(hasil.data.kota, hasil.data.gedung)).map((p) => p.paketId));
    const paket = [...new Set(pilihan.filter((n) => sah.has(n)))];
    await db.update(acaraMingguan).set({ ...hasil.data, paket: JSON.stringify(paket) }).where(eq(acaraMingguan.id, id));
    clearAcaraCache();
    return kembali("/dashboard/acara", "info", `Acara "${hasil.data.nama}" tersimpan dengan ${paket.length} paket.`);
  })
  // Hapus: hanya acara yang belum dimulai (belum ada kemajuan atau lencana pemain)
  .post("/:id/hapus", async ({ params, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return "Ditolak"; }
    const id = Number(params.id);
    const [row] = await db.select().from(acaraMingguan).where(eq(acaraMingguan.id, id));
    if (!row || statusAcara(row.minggu, seninIni()) !== "AKAN") return kembali("/dashboard/acara", "galat", "Hanya acara yang belum dimulai yang bisa dihapus.");
    await db.delete(acaraMingguan).where(eq(acaraMingguan.id, id));
    clearAcaraCache();
    return kembali("/dashboard/acara", "info", `Acara "${row.nama}" dihapus.`);
  });
