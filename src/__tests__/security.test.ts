// Tes keamanan API. Butuh server yang sedang berjalan (bun run dev) dan JWT_SECRET di .env,
// sama seperti users.test.ts. Tes ini tidak mengubah isi database.
import { describe, it, expect } from "bun:test";
import { HalamanErrorPage, inginHalaman } from "../views/pages/HalamanErrorPage";

const BASE_URL = `http://127.0.0.1:${Number(process.env.PORT) || 8000}`;
const XSS = `<img src=x onerror=alert(1)>`;

// Token login uji (JWT HS256, ditandatangani dengan JWT_SECRET) untuk peran tertentu; tidak perlu akun asli
const base64url = (data: string | Uint8Array) => Buffer.from(data).toString("base64url");
async function loginCookie(role: string, extra: Record<string, unknown> = {}) {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ id: 999999, role, username: "penguji", name: "Penguji", ...extra, exp: Math.floor(Date.now() / 1000) + 300 }));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(process.env.JWT_SECRET!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${header}.${payload}`));
  return `auth=${header}.${payload}.${base64url(new Uint8Array(signature))}`;
}

// Browser selalu mengirim Origin pada POST; tanpaOrigin = meniru permintaan dari luar situs
const post = (path: string, body: unknown, cookie?: string, tanpaOrigin = false) =>
  fetch(BASE_URL + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(tanpaOrigin ? {} : { Origin: BASE_URL }), ...(cookie ? { cookie } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("Pesan error tidak membocorkan detail server", () => {
  it("data salah bentuk dibalas pesan umum tanpa stack trace", async () => {
    const res = await post("/api/auth/login", {});
    const text = await res.text();
    expect(res.status).toBe(422);
    expect(text).toContain("Data yang dikirim tidak lengkap atau tidak sesuai.");
    expect(text).not.toContain("stack");
    expect(text).not.toContain("/src/");
  });

  it("JSON rusak dibalas 400", async () => {
    const res = await post("/api/auth/login", "{rusak");
    expect(res.status).toBe(400);
  });

  const bukaHalaman = (path: string) => fetch(BASE_URL + path, { headers: { Accept: "text/html,application/xhtml+xml" } });

  it("alamat halaman yang tidak ada menampilkan halaman 404 Logos LAB, bukan teks teknis", async () => {
    for (const path of ["/halaman-tidak-ada", "/kota/tidak-ada", "/materi/999999999", "/tangga/!!"]) {
      const res = await bukaHalaman(path);
      expect(res.status).toBe(404);
      expect(res.headers.get("content-type")).toContain("text/html");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      const html = await res.text();
      expect(html).toContain("Halaman tidak ditemukan");
      expect(html).not.toContain("NOT_FOUND");
    }
  });

  it("API, file, dan permintaan tanpa Accept HTML yang tidak ada tetap dibalas JSON 404", async () => {
    for (const res of [await bukaHalaman("/api/tidak-ada"), await fetch(BASE_URL + "/halaman-tidak-ada"), await bukaHalaman("/public/tidak-ada.png")]) {
      expect(res.status).toBe(404);
      expect(res.headers.get("content-type") ?? "").not.toContain("text/html");
    }
  });

  it("halaman error 500 tidak memuat rincian error, dan pesan tambahan di-escape", () => {
    const html = HalamanErrorPage({ jenis: 500 });
    expect(html).toContain("Terjadi gangguan");
    expect(html).toContain("Muat Ulang");
    expect(HalamanErrorPage({ jenis: 404, pesan: "<script>x</script>" })).not.toContain("<script>x</script>");
  });

  it("hanya permintaan halaman (GET, Accept HTML, bukan /api, /public, atau file) yang mendapat halaman error", () => {
    const req = (path: string, method = "GET", accept = "text/html") => new Request("http://x" + path, { method, headers: { accept } });
    expect(inginHalaman(req("/kota/abc"))).toBe(true);
    expect(inginHalaman(req("/api/x"))).toBe(false);
    expect(inginHalaman(req("/public/x"))).toBe(false);
    expect(inginHalaman(req("/ws/kota"))).toBe(false);
    expect(inginHalaman(req("/gambar.png"))).toBe(false);
    expect(inginHalaman(req("/kota/abc", "POST"))).toBe(false);
    expect(inginHalaman(req("/kota/abc", "GET", "application/json"))).toBe(false);
  });

  it("tanda login dengan versi sesi lama ditolak dan cookie-nya dihapus (keluar dari semua perangkat)", async () => {
    // Akun pemain uji (id 72) versi sesinya 0; tanda login dengan versi lain dianggap sudah dikeluarkan
    const cookie = await loginCookie("USER", { id: 72, sv: 987654 });
    const api = await fetch(`${BASE_URL}/api/akun/data`, { headers: { cookie } });
    expect(api.status).toBe(401);
    expect(((await api.json()) as any).code).toBe("SESI_BERAKHIR");
    expect(api.headers.get("set-cookie") ?? "").toContain("auth=;");
    const halaman = await fetch(`${BASE_URL}/kota`, { headers: { cookie, Accept: "text/html" }, redirect: "manual" });
    expect(halaman.status).toBe(302);
    expect(halaman.headers.get("location")).toBe("/kota");
  });

  it("daftar dengan password kurang dari 8 karakter ditolak sebelum akun dibuat", async () => {
    const res = await post("/api/auth/signup", { name: "Uji", email: "uji-pendek@example.invalid", password: "1234567", setujuPrivasi: true });
    expect(res.status).toBe(400);
    expect(((await res.json()) as any).error).toBe("Password minimal 8 karakter.");
  });

  it("tautan verifikasi yang tidak berlaku menampilkan halaman ramah untuk meminta email baru", async () => {
    const res = await fetch(`${BASE_URL}/api/auth/verify?token=tidak-ada`);
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(await res.text()).toContain("Tautan verifikasi tidak berlaku");
  });

  it("kirim ulang email verifikasi hanya dari situs ini sendiri", async () => {
    expect((await post("/api/auth/kirim-ulang-verifikasi", { email: "x@example.invalid" }, undefined, true)).status).toBe(403);
  });

  it("semua permintaan pengubah data dari luar situs ditolak (pengaman CSRF pusat)", async () => {
    const ketua = await loginCookie("KETUA_TIM");
    const luar = (path: string, method: string, origin?: string) => fetch(BASE_URL + path, {
      method, headers: { "Content-Type": "application/json", cookie: ketua, ...(origin ? { Origin: origin } : {}) }, body: "{}",
    });
    for (const [path, method] of [["/api/projects", "POST"], ["/api/projects/1", "PATCH"], ["/api/projects/1", "DELETE"], ["/users/1", "PUT"],
      ["/api/journals/create", "POST"], ["/api/auth/login", "POST"], ["/profile/update", "POST"], ["/api/chats/1/toggle-resolve", "PATCH"]]) {
      const tanpa = await luar(path!, method!);
      expect(tanpa.status).toBe(403);
      expect(((await tanpa.json()) as { error: string }).error).toContain("tidak berasal dari situs ini");
      expect((await luar(path!, method!, "https://situs-jahat.example")).status).toBe(403);
    }
    // GET tidak terpengaruh
    expect((await fetch(BASE_URL + "/robots.txt")).status).toBe(200);
  });

  it("akses ditolak di progres materi tetap 401, bukan 500", async () => {
    const res = await fetch(`${BASE_URL}/api/materi/1/progress`);
    expect(res.status).toBe(401);
  });
});

describe("Hak akses", () => {
  it("Logos AI chat menolak pengguna yang belum login", async () => {
    const res = await post("/api/ai/chat", { message: "halo" });
    expect(res.status).toBe(401);
  });

  it("Logos AI chat menerima pengguna login (pesan kosong ditolak sebelum memanggil AI)", async () => {
    const res = await post("/api/ai/chat", { message: "" }, await loginCookie("USER"));
    expect(res.status).toBe(400);
  });

  it("pembuat sampul AI sudah tidak ada", async () => {
    expect((await post("/api/projects/generate-thumbnail", { title: "x" }, await loginCookie("KETUA_TIM"))).status).toBe(404);
  });

  it("isi materi tidak bisa dibuka tanpa login", async () => {
    for (const part of ["materi-content", "sections", "glossary"]) {
      const res = await fetch(`${BASE_URL}/api/projects/1/${part}`);
      expect(res.status).toBe(401);
    }
  });

  it("isi materi yang tidak ada dibalas 404", async () => {
    const res = await fetch(`${BASE_URL}/api/projects/99999999/sections`, { headers: { cookie: await loginCookie("USER") } });
    expect(res.status).toBe(404);
  });

  it("unduhan data kolaborasi hanya untuk Ketua Tim", async () => {
    for (const jenis of ["paket", "riwayat", "soal", "jawaban"]) {
      expect((await fetch(`${BASE_URL}/api/dashboard/kolaborasi.csv?jenis=${jenis}`)).status).toBe(403);
      for (const role of ["USER", "PEMBUAT_GAME", "PAKAR"]) {
        const res = await fetch(`${BASE_URL}/api/dashboard/kolaborasi.csv?jenis=${jenis}`, { headers: { cookie: await loginCookie(role) } });
        expect(res.status).toBe(403);
      }
      const res = await fetch(`${BASE_URL}/api/dashboard/kolaborasi.csv?jenis=${jenis}`, { headers: { cookie: await loginCookie("KETUA_TIM") } });
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/csv");
      expect(res.headers.get("content-disposition")).toContain(`kolaborasi-${jenis}-`);
    }
  });

  it("endpoint debug CSV sudah tidak ada", async () => {
    const res = await post("/api/bank-soal/debug-csv", {}, await loginCookie("KETUA_TIM"));
    expect(res.status).toBe(404);
  });
});

describe("XSS", () => {
  it("nama pengguna berisi HTML tampil sebagai teks di dashboard", async () => {
    const res = await fetch(`${BASE_URL}/dashboard/games`, {
      headers: { cookie: await loginCookie("USER", { name: XSS, username: XSS, email: XSS }) },
    });
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).not.toContain(XSS);
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("menu profil tidak mengarang email jika pengguna tidak punya email", async () => {
    const html = await (await fetch(`${BASE_URL}/dashboard/games`, { headers: { cookie: await loginCookie("USER") } })).text();
    expect(html).not.toContain("@logoslab.com");
  });
});

describe("Situs publik", () => {
  it("robots.txt memblokir halaman privat dan menyebut sitemap", async () => {
    const res = await fetch(`${BASE_URL}/robots.txt`);
    const text = await res.text();
    expect(res.status).toBe(200);
    for (const path of ["/dashboard", "/profile", "/api"]) expect(text).toContain(`Disallow: ${path}`);
    expect(text).toMatch(/Sitemap: .+\/sitemap\.xml/);
  });

  it("sitemap.xml berisi halaman depan dan hanya alamat publik", async () => {
    const res = await fetch(`${BASE_URL}/sitemap.xml`);
    const xml = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("xml");
    expect(xml).toContain("<urlset");
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => new URL(m[1]!).pathname);
    expect(locs).toContain("/");
    for (const path of locs) expect(path).toMatch(/^\/($|kota$|privasi$|materi\/\d+$)/);
  });

  it("favicon tersedia", async () => {
    const res = await fetch(`${BASE_URL}/favicon.ico`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("icon");
  });
});

describe("Header keamanan", () => {
  it("halaman, API, file statis, dan 404 membawa header keamanan", async () => {
    for (const path of ["/", "/api/projects/0", "/public/favicon.png", "/halaman-yang-tidak-ada"]) {
      const res = await fetch(`${BASE_URL}${path}`);
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
      expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'self'");
      expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    }
  });
});
