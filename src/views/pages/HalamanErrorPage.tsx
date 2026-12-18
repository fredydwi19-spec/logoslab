import { MainLayout } from "../layouts/MainLayout";
import { escapeHtml } from "../../utils/html";

// Halaman "tidak ditemukan" (404) dan "terjadi gangguan" (500) untuk pengunjung yang membuka halaman di browser
// (tahap 15). Permintaan API tetap mendapat balasan JSON. Rincian error tidak pernah ditampilkan.

type Jenis = 404 | 500;

const ISI: Record<Jenis, { ikon: string; judul: string; pesan: string }> = {
  404: {
    ikon: "bi-signpost-split",
    judul: "Halaman tidak ditemukan",
    pesan: "Alamat ini mungkin salah ketik, sudah dipindah, atau isinya sudah tidak tersedia.",
  },
  500: {
    ikon: "bi-cone-striped",
    judul: "Terjadi gangguan",
    pesan: "Maaf, ada yang tidak beres di server kami. Coba muat ulang halaman ini sebentar lagi.",
  },
};

const tombolUtama = "flex items-center justify-center gap-2 rounded-full border-0 font-[inherit] cursor-pointer bg-accent hover:bg-accent-hover text-white font-black uppercase tracking-wider text-sm py-3 px-6";
const tombolSekunder = "flex items-center justify-center gap-2 rounded-full border-0 font-[inherit] cursor-pointer bg-primary-soft text-primary hover:bg-primary/15 font-black uppercase tracking-wider text-sm py-3 px-6";

export function HalamanErrorPage({ jenis, pesan }: { jenis: Jenis; pesan?: string }) {
  const isi = ISI[jenis];
  return MainLayout({
    title: `${isi.judul} — Logos LAB`,
    children: `
    <header class="bg-white border-b border-primary-soft">
      <div class="max-w-3xl mx-auto px-5 py-3 flex items-center justify-between gap-3">
        <a href="/" class="flex items-center gap-2 font-black text-primary text-lg"><img src="/public/assets/logo.png" alt="" class="h-8 w-8">Logos LAB</a>
      </div>
    </header>
    <main class="latar-sorot min-h-[calc(100vh-57px)] px-5 py-10 md:py-16">
      <div class="max-w-md mx-auto bg-white rounded-3xl shadow-xl p-6 md:p-8 text-center">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-primary-soft text-primary flex items-center justify-center text-3xl mb-3"><i class="bi ${isi.ikon}"></i></div>
        <p class="text-xs font-black uppercase tracking-widest text-accent m-0">Kode ${jenis}</p>
        <h1 class="text-2xl md:text-3xl font-black text-primary mt-1 mb-3">${isi.judul}</h1>
        <p class="text-slate-600 text-[15px] leading-relaxed m-0 mb-6">${escapeHtml(pesan ?? isi.pesan)}</p>
        <div class="flex flex-col sm:flex-row gap-3 justify-center">
          ${jenis === 500
            ? `<button type="button" onclick="location.reload()" class="${tombolUtama}"><i class="bi bi-arrow-clockwise"></i> Muat Ulang</button>
          <a href="/" class="${tombolSekunder}"><i class="bi bi-house"></i> Ke Beranda</a>`
            : `<a href="/" class="${tombolUtama}"><i class="bi bi-house"></i> Ke Beranda</a>
          <a href="/kota" class="${tombolSekunder}"><i class="bi bi-buildings"></i> Logos World</a>`}
        </div>
        <p class="text-xs text-muted mt-6 mb-0">Kalau masalah ini terus muncul, laporkan lewat tombol <b>Masukan</b> (ikon megafon) setelah masuk akun.</p>
      </div>
    </main>`,
  });
}

// Pengunjung membuka halaman di browser (bukan API, file, atau WebSocket)?
export function inginHalaman(request: Request): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const path = new URL(request.url).pathname;
  if (/^\/(api|public|ws)(\/|$)/.test(path)) return false;
  if (/\.[a-z0-9]{2,5}$/i.test(path)) return false; // alamat file (gambar, .js, .css, .pdf)
  return (request.headers.get("accept") ?? "").includes("text/html");
}

export function balasanHalamanError(jenis: Jenis, pesan?: string): Response {
  return new Response(HalamanErrorPage({ jenis, pesan }), {
    status: jenis,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
