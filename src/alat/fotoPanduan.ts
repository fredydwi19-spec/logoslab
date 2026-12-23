// Foto ulang screenshot Buku Panduan: `bun run panduan:foto` (23 Des 2026).
//
// Yang dilakukan:
//   1. Membuat DATA CONTOH di database lokal lewat jalur yang sama dengan aplikasi (API dan service): akun "… Contoh"
//      (email @example.invalid), paket Quiz, materi, Kanvas Rancangan, dan satu sesi Uji Main.
//   2. Membuka Chrome tanpa jendela (headless), masuk sebagai akun contoh, dan memotret halaman-halaman di FOTO_PANDUAN
//      (src/utils/panduanFoto.ts). Nama anggota tim ASLI yang terlihat di layar (mis. di daftar pilihan) diganti
//      "Anggota Tim 1, 2, …" dan email diganti sebelum dipotret.
//   3. Menyimpan gambar ke public/assets/panduan/<id>.webp dan letak penanda ke public/assets/panduan/foto.json.
//   4. Selalu menghapus semua data contoh lagi, juga bila terjadi galat (dan sisa dari percobaan sebelumnya).
//
// Syarat: server lokal sedang berjalan (`bun run dev`) dan Google Chrome terpasang.
// Pilihan:
//   --hanya=kanvas,editor-quiz   memotret sebagian foto saja (foto lain di foto.json tidak diubah)
//   --base=http://127.0.0.1:8000 alamat server lokal (bawaan: PANDUAN_BASE atau http://127.0.0.1:8000)
//   --chrome=/jalur/ke/chrome    lokasi Chrome bila tidak di tempat biasa (atau CHROME_PATH)
//   --bersihkan                  hanya menghapus sisa data contoh, tanpa memotret
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SignJWT } from "jose";
import { and, eq, inArray, like, notInArray, sql } from "drizzle-orm";
import { db, pool } from "../db/db";
import { users, projects, notifications } from "../db/schema";
import { FOTO_PANDUAN, type DataFoto } from "../utils/panduanFoto";
import { soalUji, buatSesi, catatJawabanUji, simpanCatatanUji, selesaiSesi } from "../services/ujiMainService";
import { paketUntukTempat } from "../services/acaraService";

const arg = (nama: string) => process.argv.find((a) => a.startsWith(`--${nama}=`))?.split("=").slice(1).join("=");
const BASE = (arg("base") ?? process.env.PANDUAN_BASE ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const FOLDER = join(import.meta.dir, "../../public/assets/panduan");
const EMAIL_CONTOH = "panduan-foto-%@example.invalid";
const LEBAR = 1280, SKALA = 1.5, MUTU = 78;

// ---------------------------------------------------------------- data contoh
type Akun = { id: number; nama: string; role: string };
export type DataContoh = {
  akun: Record<"ketua" | "pembuat" | "rekan" | "pakar" | "materi", Akun>;
  paket: { tulis: number; tinjau: number; akhir: number; materi: number };
  acara: number;
};

const AKUN: [keyof DataContoh["akun"], string, string][] = [
  ["ketua", "Ketua Contoh", "KETUA_TIM"],
  ["pembuat", "Maria Contoh", "PEMBUAT_GAME"],
  ["rekan", "Yohanes Contoh", "PEMBUAT_GAME"],
  ["pakar", "Natan Contoh", "PAKAR"],
  ["materi", "Lidia Contoh", "PEMBUAT_MATERI"],
];

const soal = (question: string, opsi: [string, string, string, string], kunci: "A" | "B" | "C" | "D", difficulty: string, explanation: string) =>
  ({ question, optionA: opsi[0], optionB: opsi[1], optionC: opsi[2], optionD: opsi[3], correctAnswer: kunci, difficulty, explanation, level: 1 });

const SOAL_PAULUS = [
  soal("Di kota manakah Barnabas dan Saulus dikhususkan Roh Kudus untuk perjalanan misi pertama?", ["Antiokhia", "Yerusalem", "Damsyik", "Tarsus"], "A", "MUDAH", "Kisah Para Rasul 13:1-3: jemaat di Antiokhia menumpangkan tangan atas Barnabas dan Saulus."),
  soal("Siapakah tukang sihir yang menjadi buta sementara di Pafos?", ["Simon", "Elimas (Baryesus)", "Skewa", "Demetrius"], "B", "SEDANG", "Kisah Para Rasul 13:6-11: Elimas menentang Paulus lalu menjadi buta untuk sementara waktu."),
  soal("Di kota manakah orang banyak menyebut Barnabas sebagai Zeus dan Paulus sebagai Hermes?", ["Ikonium", "Derbe", "Listra", "Perga"], "C", "SEDANG", "Kisah Para Rasul 14:8-12: setelah orang lumpuh disembuhkan di Listra."),
  soal("Siapakah yang meninggalkan rombongan di Perga dan kembali ke Yerusalem?", ["Silas", "Timotius", "Lukas", "Yohanes Markus"], "D", "SULIT", "Kisah Para Rasul 13:13: Yohanes (Markus) meninggalkan mereka di Perga."),
  soal("Siapakah penjual kain ungu yang dibaptis di Filipi?", ["Lidia", "Priskila", "Damaris", "Febe"], "A", "MUDAH", "Kisah Para Rasul 16:14-15: Lidia dari Tiatira, penjual kain ungu."),
  soal("Apa yang dilakukan Paulus dan Silas di penjara Filipi pada tengah malam?", ["Tidur nyenyak", "Berdoa dan menyanyikan puji-pujian", "Melarikan diri", "Menulis surat"], "B", "MUDAH", "Kisah Para Rasul 16:25: mereka berdoa dan menyanyikan puji-pujian kepada Allah."),
];
const SOAL_ANTIOKHIA = [
  soal("Di manakah murid-murid untuk pertama kalinya disebut Kristen?", ["Yerusalem", "Antiokhia", "Roma", "Efesus"], "B", "MUDAH", "Kisah Para Rasul 11:26."),
  soal("Siapakah yang diutus jemaat Yerusalem ke Antiokhia?", ["Petrus", "Barnabas", "Yakobus", "Filipus"], "B", "MUDAH", "Kisah Para Rasul 11:22."),
  soal("Siapakah nabi yang menubuatkan bahaya kelaparan besar?", ["Agabus", "Simeon", "Lukius", "Manaen"], "A", "SEDANG", "Kisah Para Rasul 11:28."),
  soal("Pada zaman kaisar siapakah kelaparan itu terjadi?", ["Nero", "Tiberius", "Klaudius", "Agustus"], "C", "SULIT", "Kisah Para Rasul 11:28."),
  soal("Kepada siapakah bantuan jemaat Antiokhia dikirim?", ["Saudara-saudara di Yudea", "Jemaat di Roma", "Orang miskin di Mesir", "Jemaat di Korintus"], "A", "SEDANG", "Kisah Para Rasul 11:29-30."),
];
const SOAL_BUKIT = [
  soal("Menurut Ucapan Bahagia, siapakah yang akan disebut anak-anak Allah?", ["Yang lemah lembut", "Yang membawa damai", "Yang berdukacita", "Yang murah hatinya"], "B", "MUDAH", "Matius 5:9."),
  soal("Murid-murid disebut garam dunia dan …", ["terang dunia", "roti hidup", "pokok anggur", "batu penjuru"], "A", "MUDAH", "Matius 5:13-14."),
  soal("Doa yang diajarkan Yesus dimulai dengan kata-kata …", ["Ya Tuhan, Allah Israel", "Bapa kami yang di sorga", "Terpujilah Engkau", "Tuhan adalah gembalaku"], "B", "MUDAH", "Matius 6:9."),
  soal("Orang yang mendengar dan melakukan perkataan Yesus seperti orang yang membangun rumah di atas …", ["pasir", "bukit", "batu", "tepi sungai"], "C", "SEDANG", "Matius 7:24."),
  soal("\"Mintalah, maka akan diberikan kepadamu; carilah, maka kamu akan …\"", ["mendapat", "dihormati", "dikenal", "diberkati"], "A", "SEDANG", "Matius 7:7."),
];

const pc: any = (pool as any).promise?.() ?? pool;

/** Hapus semua data contoh (akun panduan-foto-…@example.invalid dan paket mereka). Aman dijalankan berulang. */
export async function bersihkanContoh() {
  const akun = (await db.select({ id: users.id }).from(users).where(like(users.email, EMAIL_CONTOH))).map((u) => u.id);
  if (!akun.length) return 0;
  const paket = (await db.select({ id: projects.id }).from(projects).where(inArray(projects.idPembuat, akun))).map((p) => p.id);
  // Semua tabel yang merujuk projects/users (lewat foreign key), diulang karena ada rujukan berantai (mis. uji_main_jawaban → sesi)
  const [fk] = await pc.query("SELECT TABLE_NAME t, COLUMN_NAME k, REFERENCED_TABLE_NAME r FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IN ('projects','users')");
  const [anak] = await pc.query("SELECT TABLE_NAME t, COLUMN_NAME k, REFERENCED_TABLE_NAME r FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME = 'uji_main_sesi'");
  if (paket.length) {
    const [sesi] = await pc.query("SELECT id FROM uji_main_sesi WHERE project_id IN (?)", [paket]);
    const sesiId = sesi.map((s: any) => s.id);
    if (sesiId.length) for (const { t, k } of anak) await pc.query(`DELETE FROM \`${t}\` WHERE \`${k}\` IN (?)`, [sesiId]);
  }
  for (let putaran = 0; putaran < 4; putaran++) {
    let gagal = 0;
    for (const { t, k, r } of fk) {
      if (t === "users" || t === "projects") continue;
      const id = r === "projects" ? paket : akun;
      if (!id.length) continue;
      try { await pc.query(`DELETE FROM \`${t}\` WHERE \`${k}\` IN (?)`, [id]); } catch { gagal++; }
    }
    if (paket.length) try { await pc.query("DELETE FROM projects WHERE id IN (?)", [paket]); } catch { gagal++; }
    if (!gagal) break;
  }
  await pc.query("DELETE FROM users WHERE id IN (?) AND email LIKE ?", [akun, EMAIL_CONTOH]);
  return akun.length;
}

const token = (a: Akun) => new SignJWT({ id: a.id, role: a.role, username: "contoh", name: a.nama, sv: 0 })
  .setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(new TextEncoder().encode(process.env.JWT_SECRET!));

async function api(a: Akun, jalur: string, body?: unknown, metode = "POST") {
  const r = await fetch(BASE + jalur, {
    method: body === undefined && metode === "POST" ? "GET" : metode,
    headers: { cookie: "auth=" + (await token(a)), "content-type": "application/json", origin: BASE },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const isi: any = await r.json().catch(() => ({}));
  if (!r.ok || isi?.error) throw new Error(`${jalur}: ${r.status} ${isi?.error ?? ""}`);
  return isi;
}

export async function buatContoh(): Promise<DataContoh> {
  const akun = {} as DataContoh["akun"];
  for (const [kunci, nama, role] of AKUN) {
    const email = `panduan-foto-${kunci}@example.invalid`;
    const [r] = await pc.query("INSERT INTO users (name,email,username,role,is_verified,privacy_accepted_at,has_onboarded) VALUES (?,?,?,?,1,NOW(),1)", [nama, email, "panduanfoto" + kunci, role]);
    akun[kunci] = { id: r.insertId, nama, role };
  }
  const { ketua, pembuat, rekan, pakar, materi } = akun;
  const hari = (n: number) => new Date(Date.now() + n * 86400_000).toISOString();
  const tugaskan = async (title: string, extra: Record<string, unknown>) => (await api(ketua, "/api/projects", {
    title, description: "Paket contoh untuk Buku Panduan.", instructions: "Fokus pada tokoh dan tempat. Setiap soal menyebut ayat rujukan.",
    type: "GAME", gameType: "QUIZ", deadline: hari(9), idPembuat: pembuat.id, idPakar: pakar.id, ...extra,
  })).projectId as number;

  const tulis = await tugaskan("Contoh: Perjalanan Misi Paulus", { gedung: "menara-pantau" });
  const tinjau = await tugaskan("Contoh: Jemaat di Antiokhia", { deadline: hari(5) });
  const akhir = await tugaskan("Contoh: Khotbah di Bukit", { deadline: hari(3) });
  const materiId = (await api(ketua, "/api/projects", {
    title: "Contoh: Bait Allah di Yerusalem", description: "Materi contoh untuk Buku Panduan.", instructions: "Jelaskan sejarah dan makna Bait Allah.",
    type: "MATERI", materiType: "MANUAL", deadline: hari(7), idPembuat: materi.id, idPakar: pakar.id,
  })).projectId as number;

  await api(pembuat, `/api/projects/${tulis}/questions`, SOAL_PAULUS);
  await api(pembuat, `/api/projects/${tinjau}/questions`, SOAL_ANTIOKHIA);
  await api(pembuat, `/api/projects/${akhir}/questions`, SOAL_BUKIT);
  await api(pembuat, `/api/projects/${tinjau}/review`, { statusGiven: "SUBMIT", feedback: "Dikirim untuk ditinjau." });
  await api(pembuat, `/api/projects/${akhir}/review`, { statusGiven: "SUBMIT", feedback: "Dikirim untuk ditinjau." });
  await api(pakar, `/api/projects/${akhir}/review`, { statusGiven: "ACCEPT", feedback: "Isi tepat dan ayat rujukan sesuai." });

  await api(materi, `/api/projects/${materiId}/sections`, [
    { subTitle: "Bait Allah pada zaman Yesus", content: "Bait Allah yang dikenal Yesus dibangun kembali oleh Herodes Agung. Pembangunannya berlangsung puluhan tahun (Yohanes 2:20)." },
    { subTitle: "Yesus menyucikan Bait Allah", content: "Yesus mengusir pedagang dari halaman Bait Allah dan berkata bahwa rumah Bapa-Nya adalah rumah doa (Markus 11:15-17)." },
    { subTitle: "Tubuh kita adalah bait Roh Kudus", content: "Paulus mengajarkan bahwa orang percaya adalah bait Allah dan Roh Allah diam di dalamnya (1 Korintus 3:16)." },
  ]);
  await api(materi, `/api/projects/${materiId}/glossary`, [
    { word: "Serambi Salomo", definition: "Lorong beratap tiang di sisi timur halaman Bait Allah (Yohanes 10:23)." },
    { word: "Ruang Mahakudus", definition: "Bagian terdalam Bait Allah, tempat tabut perjanjian pada masa Salomo." },
  ]);

  // Kanvas Rancangan paket "tulis": dua bagian Alkitab, disetujui Pakar, sebagian slot diambil dan ditulis
  const kv = (a: Akun, aksi: string, body: Record<string, unknown> = {}) => api(a, `/api/kanvas/${tulis}/${aksi}`, body);
  await kv(pembuat, "rekan-undang", { userId: rekan.id });
  await kv(pembuat, "cabang-tambah", { kitab: "Kisah Para Rasul", pasalAwal: 13, pasalAkhir: 14, judul: "Perjalanan misi pertama" });
  await kv(pembuat, "cabang-tambah", { kitab: "Kisah Para Rasul", pasalAwal: 16, pasalAkhir: 18, judul: "Perjalanan misi kedua" });
  const isiKv = await api(pembuat, `/api/kanvas/${tulis}`);
  const [c1, c2] = isiKv.cabang.map((c: any) => c.id);
  for (const [cabangId, tingkat, fokus] of [
    [c1, "MUDAH", "tempat: Antiokhia, jemaat pengutus"], [c1, "SEDANG", "tokoh: Elimas di Pafos"], [c1, "SEDANG", "peristiwa: Listra, Zeus dan Hermes"],
    [c2, "MUDAH", "tokoh: Lidia di Filipi"], [c2, "SEDANG", "peristiwa: penjara Filipi"], [c2, "SULIT", "tempat: Areopagus di Atena"],
  ] as const) await kv(pembuat, "slot-tambah", { cabangId, tingkat, fokus });
  await kv(pembuat, "ajukan");
  await kv(pakar, "tinjau", { keputusan: "SETUJU" });
  const slot = (await api(pembuat, `/api/kanvas/${tulis}`)).cabang.flatMap((c: any) => c.slot.map((s: any) => s.id));
  await kv(pembuat, "slot-ambil", { slotId: slot[0] });
  await kv(pembuat, "slot-draf", { slotId: slot[0], drafSoal: "Di kota manakah Barnabas dan Saulus dikhususkan untuk perjalanan misi pertama?", drafJawaban: "Antiokhia", drafRujukan: "Kisah Para Rasul 13:1-3" });
  await kv(pembuat, "slot-dimasukkan", { slotId: slot[0] });
  await kv(pembuat, "slot-ambil", { slotId: slot[1] });
  await kv(rekan, "slot-ambil", { slotId: slot[3] });
  await kv(rekan, "slot-draf", { slotId: slot[3], drafSoal: "Siapakah penjual kain ungu yang dibaptis di Filipi?", drafJawaban: "Lidia", drafRujukan: "Kisah Para Rasul 16:14-15" });

  // Satu sesi Uji Main yang sudah selesai, dimainkan empat anggota tim
  const s = await soalUji(tulis);
  if ("error" in s) throw new Error(s.error);
  const sesi = await buatSesi(tulis, pembuat.id, "CONTOH", s.soal);
  const pemain = [pembuat, rekan, pakar, ketua];
  const pilihan: string[][] = [["A", "A", "A", "A"], ["B", "C", "B", "C"], ["C", "C", "A", "KOSONG"], ["D", "A", "A", "D"], ["A", "A", "A", "A"], ["B", "B", "B", "B"]];
  const waktu = [2400, 9100, 12800, 15200, 2100, 2900];
  await catatJawabanUji(sesi, s.soal.flatMap((q: any, i: number) => pemain.map((p, j) => {
    const pil = pilihan[i]?.[j] ?? "A";
    return { userId: p.id, soalId: q.id, pilihan: pil, benar: pil === q.correctAnswer, waktuMs: pil === "KOSONG" ? null : waktu[i]! + j * 700 };
  })));
  await simpanCatatanUji(sesi, pakar.id, s.soal[3]!.id, "Pilihan A (Silas) terlalu mirip; banyak yang terkecoh. Perjelas bahwa yang dimaksud Perga.");
  await simpanCatatanUji(sesi, rekan.id, s.soal[2]!.id, "Pertanyaannya panjang, waktunya terasa kurang.");
  await selesaiSesi(sesi);

  // Acara Mingguan contoh, dimasukkan langsung (lewat formulir, semua anggota tim asli akan mendapat pemberitahuan).
  // Minggu jauh di depan yang masih kosong, sehingga tidak pernah tampil untuk pemain.
  const [terpakai] = await pc.query("SELECT minggu FROM acara_mingguan");
  const dipakai = new Set(terpakai.map((r: any) => r.minggu));
  const senin = new Date(); senin.setUTCHours(0, 0, 0, 0); senin.setUTCDate(senin.getUTCDate() + ((8 - senin.getUTCDay()) % 7 || 7) + 7 * 26);
  while (dipakai.has(senin.toISOString().slice(0, 10))) senin.setUTCDate(senin.getUTCDate() + 7);
  const paketGerbang = (await paketUntukTempat(null, "penjaga-gerbang")).slice(0, 2).map((p) => p.paketId);
  const [acara] = await pc.query("INSERT INTO acara_mingguan (nama, tema, kebutuhan, minggu, kota, gedung, paket, dibuat_oleh) VALUES (?,?,?,?,NULL,?,?,?)",
    ["Contoh: Minggu Pentakosta", "Roh Kudus dan jemaat mula-mula", "Butuh 2 paket Quiz bertema Kisah Para Rasul 1–4.", senin.toISOString().slice(0, 10), "penjaga-gerbang", JSON.stringify(paketGerbang), ketua.id]);

  // Pemberitahuan otomatis untuk akun yang bukan contoh (mis. Ketua Tim asli) dihapus lagi
  const id = Object.values(akun).map((a) => a.id);
  await db.delete(notifications).where(and(inArray(notifications.projectId, [tulis, tinjau, akhir, materiId]), notInArray(notifications.userId, id)));
  return { akun, paket: { tulis, tinjau, akhir, materi: materiId }, acara: acara.insertId };
}

// ---------------------------------------------------------------- Chrome
function cariChrome() {
  const calon = [arg("chrome"), process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].filter(Boolean) as string[];
  const ada = calon.find((p) => existsSync(p));
  if (!ada) throw new Error("Google Chrome tidak ditemukan. Jalankan dengan --chrome=/jalur/ke/chrome.");
  return ada;
}

export class Halaman {
  private n = 0;
  private tunggu = new Map<number, (v: any) => void>();
  galat: string[] = [];
  constructor(private ws: WebSocket, readonly targetId: string) {
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.id && this.tunggu.has(m.id)) { this.tunggu.get(m.id)!(m.error ? { error: m.error } : m.result); this.tunggu.delete(m.id); }
      if (m.method === "Runtime.exceptionThrown") this.galat.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    };
  }
  kirim(method: string, params: Record<string, unknown> = {}) {
    return new Promise<any>((r) => { const id = ++this.n; this.tunggu.set(id, r); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async ev<T = any>(expression: string): Promise<T> {
    const r = await this.kirim("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r?.exceptionDetails) throw new Error("Skrip halaman gagal: " + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r?.result?.value;
  }
  /** Tunggu sampai ekspresi bernilai benar (mis. elemen sudah tampil). */
  async sampai(expression: string, ms = 10000) {
    const akhir = Date.now() + ms;
    while (Date.now() < akhir) { if (await this.ev(`!!(${expression})`).catch(() => false)) return; await Bun.sleep(150); }
    throw new Error("Waktu habis menunggu: " + expression);
  }
  async buka(jalur: string) {
    await this.kirim("Page.navigate", { url: BASE + jalur });
    await this.sampai("document.readyState === 'complete' && window.Alpine", 20000);
    await Bun.sleep(600);
  }
  tutup() { this.ws.close(); }
}

export class Peramban {
  private proses!: ReturnType<typeof Bun.spawn>;
  private folder = mkdtempSync(join(tmpdir(), "panduan-foto-"));
  private port = 0;
  async mulai() {
    this.proses = Bun.spawn([cariChrome(), "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${this.folder}`,
      "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
    const berkas = join(this.folder, "DevToolsActivePort");
    for (let i = 0; i < 100 && !this.port; i++) { if (existsSync(berkas)) this.port = Number(readFileSync(berkas, "utf8").split("\n")[0]); else await Bun.sleep(100); }
    if (!this.port) throw new Error("Chrome tidak bisa dijalankan.");
  }
  private async browserWs() {
    const v: any = await (await fetch(`http://127.0.0.1:${this.port}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    return new Halaman(ws, "browser");
  }
  /** Tab baru dalam "jendela penyamaran" sendiri (cookie terpisah), sudah masuk sebagai akun a. */
  async tab(a: Akun, tinggi = 900) {
    const b = await this.browserWs();
    const { browserContextId } = await b.kirim("Target.createBrowserContext", { disposeOnDetach: false });
    const { targetId } = await b.kirim("Target.createTarget", { url: "about:blank", browserContextId });
    b.tutup();
    const ws = new WebSocket(`ws://127.0.0.1:${this.port}/devtools/page/${targetId}`);
    await new Promise((r) => (ws.onopen = r));
    const h = new Halaman(ws, targetId);
    await h.kirim("Runtime.enable"); await h.kirim("Page.enable"); await h.kirim("Network.enable");
    await h.kirim("Emulation.setDeviceMetricsOverride", { width: LEBAR, height: tinggi, deviceScaleFactor: SKALA, mobile: false });
    const host = new URL(BASE).hostname;
    await h.kirim("Network.setCookie", { name: "auth", value: await token(a), domain: host, path: "/" });
    return h;
  }
  selesai() {
    try { this.proses?.kill(); } catch {}
    try { rmSync(this.folder, { recursive: true, force: true }); } catch {}
  }
}

// ---------------------------------------------------------------- memotret
/** Nama akun yang hanya sebutan peran (mis. "Ketua Tim", "Pakar 1"), bukan nama orang: tidak perlu disamarkan
 *  (dan bila disamarkan, frasa umum seperti "Pakar atau Ketua Tim" di layar ikut berubah). */
const SEBUTAN_PERAN = /^(ketua( tim)?|pakar|pembuat( soal| materi| game)?|admin|logos ai|pemain|tim)( \d+)?$/i;

/** Ganti nama dan email anggota tim asli yang terlihat di halaman (teks, pilihan, title) sebelum dipotret.
 *  Hanya kata utuh yang diganti, dan nama akun contoh dilindungi (mis. "Maria" asli tidak mengubah "Maria Contoh"). */
async function samarkan(h: Halaman, namaAsli: string[], namaContoh: string[]) {
  const nama = [...new Set(namaAsli.map((n) => n.trim()))].filter((n) => n.length > 2 && !SEBUTAN_PERAN.test(n)).sort((a, b) => b.length - a.length);
  await h.ev(`(() => {
    const nama = ${JSON.stringify(nama)}, contoh = ${JSON.stringify(namaContoh)};
    const pola = nama.map((n, i) => [new RegExp("(^|[^\\\\p{L}\\\\p{N}])" + n.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&") + "(?![\\\\p{L}\\\\p{N}])", "giu"), "Anggota Tim " + (i + 1)]);
    const ganti = (t) => {
      let s = t;
      contoh.forEach((c, i) => { s = s.split(c).join("\\u0000" + i + "\\u0000"); });
      for (const [re, baru] of pola) s = s.replace(re, (m, awal) => awal + baru);
      s = s.replace(/[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+/g, "anggota@contoh.id");
      contoh.forEach((c, i) => { s = s.split("\\u0000" + i + "\\u0000").join(c); });
      return s;
    };
    const jalan = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = jalan.nextNode(); n; n = jalan.nextNode()) { const b = ganti(n.nodeValue); if (b !== n.nodeValue) n.nodeValue = b; }
    document.querySelectorAll("[title],[placeholder],[aria-label]").forEach((el) => ["title", "placeholder", "aria-label"].forEach((k) => { const v = el.getAttribute(k); if (v) el.setAttribute(k, ganti(v)); }));
    document.querySelectorAll("input,textarea").forEach((el) => { if (el.value) el.value = ganti(el.value); });
    document.querySelectorAll("img").forEach((img) => { if (/\\/uploads\\//.test(img.getAttribute("src") || "")) img.style.visibility = "hidden"; });
  })()`);
}

type Kotak = { x: number; y: number; w: number; h: number };

// Penunjuk elemen di halaman (dipakai untuk area foto dan penanda):
//   "css"            selector CSS biasa, elemen pertama yang terlihat
//   "teks:Kata"      elemen terlihat terkecil yang teksnya MENGANDUNG "Kata" (huruf besar/kecil diabaikan)
//   "teks=Kata"      elemen terlihat terkecil yang teksnya PERSIS "Kata"
//   "nilai:Kata"     kolom isian (input/textarea) yang isinya mengandung "Kata"
//   "… ^css"         lalu naik ke leluhur terdekat yang cocok dengan css (mis. "teks=Sesi uji main ^section")
const PENCARI = `window.__cariPanduan = (spec) => {
  const [dasar, naik] = spec.split(" ^");
  const terlihat = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
  const luas = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; };
  let calon;
  if (dasar.startsWith("teks:") || dasar.startsWith("teks=")) {
    const kata = dasar.slice(5).trim().toLowerCase(), persis = dasar[4] === "=";
    calon = [...document.body.querySelectorAll("*")].filter((e) => { const t = (e.textContent || "").replace(/\\s+/g, " ").trim().toLowerCase(); return persis ? t === kata : t.includes(kata); })
      .filter(terlihat).sort((a, b) => luas(a) - luas(b));
  } else if (dasar.startsWith("nilai:")) {
    const kata = dasar.slice(6).trim().toLowerCase();
    calon = [...document.querySelectorAll("input,textarea")].filter((e) => (e.value || "").toLowerCase().includes(kata)).filter(terlihat);
  } else calon = [...document.querySelectorAll(dasar)].filter(terlihat);
  let el = calon[0] || null;
  if (el && naik) el = el.closest(naik);
  return el;
};`;

/** Tunggu sampai teks itu tampil di layar (huruf besar/kecil diabaikan). */
async function tampil(h: Halaman, teks: string) {
  await h.ev(PENCARI);
  await h.sampai(`window.__cariPanduan(${JSON.stringify("teks:" + teks)})`, 12000);
}

async function kotak(h: Halaman, spec: string): Promise<Kotak> {
  await h.ev(PENCARI);
  const k = await h.ev<Kotak | null>(`(() => { const el = window.__cariPanduan(${JSON.stringify(spec)}); if (!el) return null;
    const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })()`);
  if (!k) throw new Error("Elemen tidak ditemukan: " + spec);
  return k;
}

/** Sembunyikan elemen melayang (tombol obrolan, header menempel) yang tidak berisi area foto. */
async function rapikan(h: Halaman, area: string) {
  await h.ev(PENCARI);
  await h.ev(`(() => {
    const area = window.__cariPanduan(${JSON.stringify(area)});
    document.querySelectorAll("body *").forEach((el) => {
      const pos = getComputedStyle(el).position;
      if ((pos === "fixed" || pos === "sticky") && !(area && (el.contains(area) || area.contains(el)))) el.style.visibility = "hidden";
    });
  })()`);
}

/** Potret gabungan kotak `area` dan hitung letak penanda (berurutan) dalam persen dari foto. */
async function potret(h: Halaman, id: string, area: string[], penanda: string[], jarak = 16): Promise<DataFoto> {
  await rapikan(h, area[0]!);
  await Bun.sleep(400);
  const kotakArea = await Promise.all(area.map((a) => kotak(h, a)));
  const kiri = Math.min(...kotakArea.map((k) => k.x)), atas = Math.min(...kotakArea.map((k) => k.y));
  const kanan = Math.max(...kotakArea.map((k) => k.x + k.w)), bawah = Math.max(...kotakArea.map((k) => k.y + k.h));
  const clip = { x: Math.max(0, kiri - jarak), y: Math.max(0, atas - jarak), width: 0, height: 0 };
  clip.width = Math.min(LEBAR, kanan + jarak) - clip.x;
  clip.height = bawah + jarak - clip.y;
  const titik = [];
  for (const sel of penanda) {
    const k = await kotak(h, sel);
    // Penanda di sebelah kiri elemen (tidak menutupi teksnya); bila mepet tepi foto, sedikit masuk ke dalam
    const x = Math.max(k.x - 26, clip.x + 14);
    titik.push({ x: +(((x - clip.x) / clip.width) * 100).toFixed(2), y: +(((k.y + Math.min(k.h, 40) / 2 - clip.y) / clip.height) * 100).toFixed(2) });
  }
  for (const t of titik) if (t.x < 0 || t.x > 100 || t.y < 0 || t.y > 100) throw new Error(`penanda di luar foto: ${JSON.stringify(t)}`);
  const r = await h.kirim("Page.captureScreenshot", { format: "webp", quality: MUTU, clip: { ...clip, scale: 1 }, captureBeyondViewport: true });
  if (!r?.data) throw new Error("gagal memotret");
  writeFileSync(join(FOLDER, `${id}.webp`), Buffer.from(r.data, "base64"));
  return { lebar: Math.round(clip.width * SKALA), tinggi: Math.round(clip.height * SKALA), penanda: titik, diperbarui: new Date().toISOString().slice(0, 10) };
}

// ---------------------------------------------------------------- resep tiap foto
// Setiap resep membuka halaman sebagai akun contoh yang sesuai, menyiapkan tampilannya, lalu menyebut area foto dan
// penanda (urutan penanda = urutan keterangan di FOTO_PANDUAN). Bila tampilan berubah dan foto ulang gagal dengan
// "Elemen tidak ditemukan", perbarui teks/selector di sini.
type Resep = (p: Peramban, d: DataContoh) => Promise<{ h: Halaman; area: string[]; penanda: string[]; jarak?: number }>;
const alpine = (xData: string) => `Alpine.$data(document.querySelector('[x-data="${xData}"]'))`;

/** Rekan contoh "sedang menulis" soal ke-2 paket tulis (kabar hadir diulang tiap 2 detik selama resep berjalan). */
async function rekanMenulis(d: DataContoh) {
  const [q] = await pc.query("SELECT id FROM question_bank WHERE project_id = ? ORDER BY level, id LIMIT 1 OFFSET 1", [d.paket.tulis]);
  const kabar = () => api(d.akun.rekan, `/api/sunting/${d.paket.tulis}/hadir`, { fokus: q[0].id, versi: 0 }).catch(() => {});
  await kabar();
  const t = setInterval(kabar, 2000);
  return () => clearInterval(t);
}

/** Kartu soal di editor (tiap kartu punya @focusin untuk kabar "sedang menulis"). */
const KARTU_SOAL = `[...document.querySelectorAll("*")].filter((e) => e.hasAttribute("@focusin"))`;

async function bukaEditorQuiz(p: Peramban, d: DataContoh) {
  const h = await p.tab(d.akun.pembuat);
  await h.buka("/dashboard/pembuat?tab=projects");
  await h.ev(`${alpine("pembuatDashboard()")}.openProject(${d.paket.tulis})`);
  await h.sampai(`${alpine("pembuatDashboard()")}.questions?.length >= 6`);
  await Bun.sleep(3500); // tunggu kabar hadir rekan tampil di pita Menulis bersama
  await tampil(h, "Sedang ditulis");
  return h;
}

export const RESEP: Record<string, Resep> = {
  "dashboard-pembuat-soal": async (p, d) => {
    const h = await p.tab(d.akun.pembuat);
    await h.buka("/dashboard/pembuat?tab=projects");
    await h.sampai(`document.querySelector('[x-text="statusLabel(p)"]')`);
    return { h, area: ['[x-data="pembuatDashboard()"]'], penanda: ['[x-text="statusLabel(p)"]', 'a[title="Kanvas Rancangan"]', "teks=Kerjakan"] };
  },
  "editor-quiz": async (p, d) => {
    const henti = await rekanMenulis(d);
    try {
      const h = await bukaEditorQuiz(p, d);
      // Cukup satu soal di foto; kotak Pedoman dilipat
      await h.ev(`${KARTU_SOAL}.slice(1).forEach((e) => e.style.display = "none")`);
      await h.ev(`document.querySelectorAll('[x-data^="pedomanSoal"]').forEach((e) => { Alpine.$data(e).open = false; })`);
      return { h, area: ["teks:Contoh: Perjalanan Misi Paulus ^.rounded-\\[2rem\\]", "teks=KIRIM KE PAKAR"],
        penanda: ["teks=Menulis bersama", "teks=Pedoman Soal", "teks=Tambah butir soal baru", "teks=KIRIM KE PAKAR"] };
    } finally { henti(); }
  },
  "menulis-bersama": async (p, d) => {
    const henti = await rekanMenulis(d);
    try {
      const h = await bukaEditorQuiz(p, d);
      // Hanya pita dan soal yang sedang ditulis rekan (soal ke-2)
      await h.ev(`${KARTU_SOAL}.forEach((e, i) => { if (i !== 1) e.style.display = "none"; })`);
      await h.ev(`document.querySelectorAll('[x-data^="pedomanSoal"]').forEach((e) => e.style.display = "none")`);
      return { h, area: ["teks=Menulis bersama ^.rounded-2xl", "teks:Sedang ditulis ^.rounded-\\[2\\.5rem\\]"], penanda: ["teks:Yohanes Contoh", "teks:Sedang ditulis"] };
    } finally { henti(); }
  },
  "materi-editor": async (p, d) => {
    const h = await p.tab(d.akun.materi);
    await h.buka("/dashboard/pembuat?tab=projects");
    await h.ev(`${alpine("pembuatMateriDashboard()")}.openProject(${d.paket.materi})`);
    await h.sampai(`[...document.querySelectorAll("input,textarea")].some((e) => e.value.includes("Bait Allah pada zaman Yesus"))`);
    // Cukup sub-bab pertama di foto
    await h.ev(`document.querySelectorAll(".space-y-6 > .bg-white.rounded-2xl.border-2.border-highlight").forEach((e, i) => { if (i > 0) e.style.display = "none"; })`);
    return { h, area: ['[x-data="pembuatMateriDashboard()"]'], penanda: ["nilai:Bait Allah pada zaman Yesus", "teks=+ TAMBAH SUB-BAB", "teks=+ TAMBAH ISTILAH", "teks=KIRIM KE PAKAR"] };
  },
  "pakar-review": async (p, d) => {
    const h = await p.tab(d.akun.pakar);
    await h.buka("/dashboard/pakar?tab=projects");
    await h.ev(`${alpine("pakarDashboard()")}.openProject(${d.paket.tinjau})`);
    await tampil(h, "VERIFIKASI & SETUJUI");
    await h.ev(`(() => { const t = [...document.querySelectorAll("textarea")].find((e) => e.offsetParent); t.value = "Soal 4: kaisar pada masa kelaparan perlu dicek lagi dengan Kisah Para Rasul 11:28."; t.dispatchEvent(new Event("input")); })()`);
    return { h, area: ['[x-data="pakarDashboard()"]'], penanda: ["teks=Preview Soal", "nilai:Soal 4:", "teks=Minta Revisi"] };
  },
  "ketua-penugasan": async (p, d) => {
    const h = await p.tab(d.akun.ketua, 1900);
    await h.buka("/dashboard/projects");
    await h.ev(`${alpine("ketuaDashboard()")}.openCreateModal('GAME')`);
    await h.sampai(`document.querySelector('#createGameModal [name=title]')?.offsetParent`);
    const isi = (nama: string, nilai: string) => `(() => { const e = document.querySelector('#createGameModal [name=${nama}]'); e.value = ${JSON.stringify(nilai)}; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); })()`;
    await h.ev(isi("title", "Perjalanan Misi Paulus"));
    await h.ev(isi("description", "Soal tentang perjalanan misi pertama dan kedua Rasul Paulus."));
    await h.ev(isi("instructions", "Fokus pada tokoh dan tempat. Setiap soal menyebut ayat rujukan."));
    await h.ev(isi("gedung", "menara-pantau"));
    await h.ev(isi("idPembuat", String(d.akun.pembuat.id)));
    await h.ev(isi("idPakar", String(d.akun.pakar.id)));
    await h.ev(isi("deadline", new Date(Date.now() + 9 * 86400_000).toISOString().slice(0, 10)));
    return { h, area: ["#createGameModal > div"], penanda: ["#createGameModal [name=title]", "#createGameModal [name=kota]", "#createGameModal [name=idPembuat]", "#createGameModal [name=deadline]"], jarak: 0 };
  },
  "ketua-review-akhir": async (p, d) => {
    const h = await p.tab(d.akun.ketua);
    await h.buka("/dashboard/projects");
    await h.ev(`${alpine("ketuaDashboard()")}.openProject(${d.paket.akhir})`);
    await tampil(h, "SETUJUI & PUBLISH");
    return { h, area: ["teks:Contoh: Khotbah di Bukit ^.rounded-\\[2rem\\]", "teks=Setujui & Publish"], penanda: ["teks=Disetujui Pakar", "teks=Preview Soal", "teks=Minta Revisi"] };
  },
  kanvas: async (p, d) => {
    const h = await p.tab(d.akun.pembuat);
    await h.buka(`/dashboard/kanvas/${d.paket.tulis}`);
    await tampil(h, "Perjalanan misi kedua");
    return { h, area: ['[x-text="STATUS[d.rancangan.status].label"] ^section', "teks=Perjalanan misi kedua ^section"],
      penanda: ['[x-text="STATUS[d.rancangan.status].label"]', "teks=Jadwal mundur", "teks=Perjalanan misi pertama", "teks=Ambil"] };
  },
  "kanvas-keahlian": async (p, d) => {
    const h = await p.tab(d.akun.ketua);
    await h.buka(`/dashboard/kanvas/${d.paket.tulis}`);
    await tampil(h, "Keahlian tim");
    await h.ev(PENCARI);
    await h.ev(`window.__cariPanduan("teks:Saran penulis ^button").click()`);
    await Bun.sleep(500);
    return { h, area: ["teks=Perjalanan misi pertama ^.bg-page", "teks=Keahlian tim ^section"], penanda: ["teks:Saran penulis", "teks=Keahlian tim"] };
  },
  "uji-main-laporan": async (p, d) => {
    const h = await p.tab(d.akun.ketua);
    await h.buka(`/dashboard/uji-main/${d.paket.tulis}`);
    await tampil(h, "Catatan tim");
    return { h, area: ["teks=Sesi uji main ^section", "teks:Pilihan A (Silas) ^article"], penanda: ["teks=Rata-rata benar", "teks=Banyak yang salah", "teks=Skewa", "teks:Catatan tim"] };
  },
  "acara-mingguan": async (p, d) => {
    const h = await p.tab(d.akun.ketua);
    await h.buka(`/dashboard/acara/${d.acara}`);
    return { h, area: ["form[action^='/dashboard/acara/']"], penanda: ["#acara-nama", "teks:Paket acara (paket terbit"] };
  },
};

async function utama() {
  if (process.argv.includes("--bersihkan")) {
    console.log(`Sisa data contoh dihapus: ${await bersihkanContoh()} akun.`);
    return;
  }
  const hanya = arg("hanya")?.split(",").map((s) => s.trim()).filter(Boolean);
  const daftar = FOTO_PANDUAN.filter((f) => !hanya || hanya.includes(f.id));
  if (hanya) for (const id of hanya) if (!FOTO_PANDUAN.some((f) => f.id === id)) throw new Error(`Foto "${id}" tidak ada di FOTO_PANDUAN.`);
  for (const f of daftar) if (!RESEP[f.id]) throw new Error(`Resep foto "${f.id}" belum ditulis di src/alat/fotoPanduan.ts.`);
  try { await fetch(BASE + "/"); } catch { throw new Error(`Server ${BASE} tidak menjawab. Jalankan dulu: bun run dev`); }

  mkdirSync(FOLDER, { recursive: true });
  const berkasData = join(FOLDER, "foto.json");
  const semua: Record<string, DataFoto> = existsSync(berkasData) ? JSON.parse(readFileSync(berkasData, "utf8")) : {};
  await bersihkanContoh();
  const peramban = new Peramban();
  const gagal: string[] = [];
  try {
    console.log("Membuat data contoh…");
    const d = await buatContoh();
    const contoh = new Set(Object.values(d.akun).map((a) => a.nama));
    const namaAsli = (await db.select({ name: users.name }).from(users).where(sql`${users.email} NOT LIKE ${EMAIL_CONTOH}`)).map((u) => u.name).filter((n) => !contoh.has(n));
    await peramban.mulai();
    for (const f of daftar) {
      let h: Halaman | undefined;
      try {
        const r = await RESEP[f.id]!(peramban, d);
        h = r.h;
        if (r.penanda.length !== f.penanda.length) throw new Error(`jumlah penanda (${r.penanda.length}) tidak sama dengan keterangan (${f.penanda.length})`);
        await samarkan(h, namaAsli, [...contoh]);
        semua[f.id] = await potret(h, f.id, r.area, r.penanda, r.jarak);
        if (h.galat.length) console.log(`  ! galat JavaScript di halaman: ${h.galat.join(" | ")}`);
        console.log(`✓ ${f.id}`);
      } catch (e) {
        gagal.push(f.id);
        console.log(`✗ ${f.id}: ${(e as Error).message}`);
      } finally { h?.tutup(); }
    }
  } finally {
    peramban.selesai();
    writeFileSync(berkasData, JSON.stringify(Object.fromEntries(Object.entries(semua).sort()), null, 2) + "\n");
    const n = await bersihkanContoh();
    console.log(`Data contoh dihapus (${n} akun).`);
  }
  if (gagal.length) { console.log(`\n${gagal.length} foto gagal: ${gagal.join(", ")}. Foto lama untuk id itu tidak diubah.`); process.exitCode = 1; }
  else console.log(`\nSelesai: ${daftar.length} foto di public/assets/panduan/.`);
}

if (import.meta.main) {
  try { await utama(); } catch (e) { console.error("Gagal: " + (e as Error).message); process.exitCode = 1; }
  process.exit();
}
