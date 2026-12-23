import { escapeHtml } from "../../utils/html";
import { BUKU_PANDUAN, type BabPanduan, type BlokPanduan, type LangkahPanduan, type PanduanPeran } from "../../utils/panduanTim";
import type { ButirPeriksa } from "../../services/periksaUjiCobaService";
import { fotoUntukBab } from "../../utils/panduanFoto";

// Buku Panduan tim (tahap 12, diperluas 23 Des 2026): daftar isi di samping (dilipat di HP), kotak cari, dan bab-bab
// dengan id (#kanvas, #uji-main, ...) yang dituju tombol "?" di halaman tim. Bab peran yang login ditandai "Peranmu".
// Isi panduan ditulis di kode, tetapi tetap di-escape; **teks** menjadi tebal SETELAH di-escape.

/** Teks panduan → HTML aman: di-escape dulu, lalu **...** menjadi <b>. */
function teksAman(t: string) {
  return escapeHtml(t).replace(/\*\*(.+?)\*\*/g, '<b class="font-bold text-slate-800">$1</b>');
}

/** Tombol "?" menuju satu bab Buku Panduan (dibuka di tab baru agar pekerjaan di halaman ini tidak hilang).
 *  gelap: untuk kepala halaman berlatar primary. teks: tampil sebagai tautan berlabel, bukan ikon bulat saja. */
export function tombolPanduan(bab: string, judul = "Buka panduan", opsi: { gelap?: boolean; teks?: string } = {}) {
  const href = `/dashboard/panduan#${encodeURIComponent(bab)}`;
  if (opsi.teks) {
    return `<a href="${href}" target="_blank" rel="noopener" title="${escapeHtml(judul)}" class="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:text-accent"><i class="bi bi-question-circle"></i> ${escapeHtml(opsi.teks)}</a>`;
  }
  const warna = opsi.gelap ? "text-white/70 hover:text-highlight hover:bg-white/10" : "text-slate-400 hover:text-primary hover:bg-primary/5";
  return `<a href="${href}" target="_blank" rel="noopener" title="${escapeHtml(judul)}" aria-label="${escapeHtml(judul)}"
    class="inline-flex items-center justify-center h-8 w-8 shrink-0 rounded-full ${warna} transition-colors align-middle"><i class="bi bi-question-circle text-lg"></i></a>`;
}

function renderLangkah(butir: LangkahPanduan[]) {
  return `<ol class="space-y-5">${butir.map((l, i) => `
    <li class="flex gap-4">
      <span class="shrink-0 h-8 w-8 rounded-full bg-primary text-highlight font-black flex items-center justify-center">${i + 1}</span>
      <div class="min-w-0">
        <h4 class="font-bold text-slate-800">${teksAman(l.judul)}</h4>
        <ul class="mt-1 space-y-1 text-sm text-slate-600 list-disc pl-5">${l.isi.map((t) => `<li>${teksAman(t)}</li>`).join("")}</ul>
      </div>
    </li>`).join("")}</ol>`;
}

const subJudul = (j?: string) => (j ? `<h3 class="font-black text-primary mb-3">${teksAman(j)}</h3>` : "");

function renderBlok(b: BlokPanduan): string {
  switch (b.jenis) {
    case "teks":
      return `<p class="text-sm text-slate-700 leading-relaxed">${teksAman(b.isi)}</p>`;
    case "catatan":
      return `<p class="text-sm text-slate-700 bg-highlight-soft border border-highlight/40 rounded-xl p-3 flex gap-2"><i class="bi bi-info-circle-fill text-accent"></i><span>${teksAman(b.isi)}</span></p>`;
    case "langkah":
      return `<div>${subJudul(b.judul)}${renderLangkah(b.butir)}</div>`;
    case "poin":
      return `<div>${subJudul(b.judul)}<ul class="space-y-1.5 text-sm text-slate-700 list-disc pl-5">${b.butir.map((t) => `<li>${teksAman(t)}</li>`).join("")}</ul></div>`;
    case "alur":
      return `<div>${subJudul(b.judul)}<ol class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">${b.butir.map((a) => `
        <li class="rounded-xl border border-slate-200 bg-page p-3 flex gap-3">
          <span class="shrink-0 h-9 w-9 rounded-lg bg-primary text-highlight flex items-center justify-center"><i class="bi ${escapeHtml(a.ikon)}"></i></span>
          <div class="min-w-0"><p class="font-bold text-slate-800 text-sm">${teksAman(a.judul)}</p><p class="text-xs text-slate-600 mt-0.5">${teksAman(a.isi)}</p></div>
        </li>`).join("")}</ol></div>`;
    case "tabel":
      return `<div>${subJudul(b.judul)}<div class="overflow-x-auto rounded-xl border border-slate-200">
        <table class="w-full text-sm text-left">
          <thead class="bg-primary/5 text-primary"><tr>${b.kolom.map((k) => `<th class="px-3 py-2 font-black whitespace-nowrap">${teksAman(k)}</th>`).join("")}</tr></thead>
          <tbody>${b.baris.map((r) => `<tr class="border-t border-slate-100">${r.map((c, i) => `<td class="px-3 py-2 align-top ${i === 0 ? "font-bold text-slate-800 whitespace-nowrap" : "text-slate-600"}">${teksAman(c)}</td>`).join("")}</tr>`).join("")}</tbody>
        </table></div></div>`;
    case "tanya":
      return `<div class="space-y-2">${b.butir.map((q) => `
        <details class="group rounded-xl border border-slate-200 bg-page">
          <summary class="cursor-pointer list-none px-4 py-3 font-bold text-slate-800 text-sm flex gap-2 items-start"><i class="bi bi-chevron-right text-accent transition-transform group-open:rotate-90"></i><span>${teksAman(q.t)}</span></summary>
          <p class="px-4 pb-3 pl-10 text-sm text-slate-600">${teksAman(q.j)}</p>
        </details>`).join("")}</div>`;
  }
}

const bulatan = (n: number, besar = false) =>
  `<span class="${besar ? "h-7 w-7 text-xs ring-2 ring-white shadow-md" : "h-5 w-5 text-[10px]"} shrink-0 rounded-full bg-accent text-white font-black flex items-center justify-center">${n}</span>`;

/** Screenshot bab: gambar dengan penanda bernomor (letak dari foto.json), keterangan, dan arti tiap penanda. */
function renderFoto(bab: string) {
  return fotoUntukBab(bab).map((f) => {
    const src = `/public/assets/panduan/${encodeURIComponent(f.id)}.webp?v=${encodeURIComponent(f.data.diperbarui)}`;
    return `
    <figure class="space-y-3">
      <a href="${src}" target="_blank" rel="noopener" title="Buka gambar ukuran penuh" class="relative block">
        <img src="${src}" alt="${escapeHtml(f.judul)}" width="${f.data.lebar}" height="${f.data.tinggi}" loading="lazy" decoding="async"
          class="block w-full h-auto rounded-xl border border-slate-200 bg-page shadow-sm">
        ${f.data.penanda.map((t, i) => `<span class="absolute -translate-x-1/2 -translate-y-1/2" style="left:${Number(t.x)}%;top:${Number(t.y)}%">${bulatan(i + 1, true)}</span>`).join("")}
        <span class="absolute right-2 bottom-2 rounded-lg bg-primary/80 text-white text-[10px] font-bold px-2 py-1"><i class="bi bi-arrows-fullscreen"></i> Perbesar</span>
      </a>
      <figcaption class="text-sm text-slate-600">
        <p class="font-bold text-slate-700"><i class="bi bi-image text-accent"></i> ${escapeHtml(f.judul)}</p>
        <ol class="mt-2 grid gap-1.5 sm:grid-cols-2">${f.penanda.map((t, i) => `<li class="flex items-start gap-2">${bulatan(i + 1)}<span>${teksAman(t)}</span></li>`).join("")}</ol>
      </figcaption>
    </figure>`;
  }).join("");
}

function renderBab(bab: BabPanduan, peranku: boolean) {
  return `
    <section id="${escapeHtml(bab.id)}" data-bab class="scroll-mt-24 bg-white rounded-2xl border ${peranku ? "border-accent/50" : "border-slate-200"} shadow-sm p-5 md:p-6 space-y-5">
      <header>
        <p class="text-xs font-black uppercase tracking-widest text-accent">${escapeHtml(bab.kelompok)}</p>
        <h2 class="text-xl font-black text-primary mt-1 flex flex-wrap items-center gap-2"><i class="bi ${escapeHtml(bab.ikon)}"></i> ${escapeHtml(bab.judul)}
          ${peranku ? `<span class="px-2 py-0.5 rounded-full bg-accent text-white text-[10px] font-black uppercase tracking-widest">Peranmu</span>` : ""}</h2>
        <p class="text-slate-600 mt-2 text-sm">${teksAman(bab.ringkas)}</p>
      </header>
      ${renderFoto(bab.id)}
      ${bab.blok.map(renderBlok).join("")}
    </section>`;
}

function renderDaftarIsi(babPeran: string) {
  const kelompok = [...new Set(BUKU_PANDUAN.map((b) => b.kelompok))];
  return kelompok.map((k) => `
    <p class="mt-4 first:mt-0 mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">${escapeHtml(k)}</p>
    <ul class="space-y-0.5">${BUKU_PANDUAN.filter((b) => b.kelompok === k).map((b) => `
      <li><a href="#${escapeHtml(b.id)}" data-tautan-bab="${escapeHtml(b.id)}" class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${b.id === babPeran ? "font-black text-accent" : "text-slate-700"} hover:bg-primary/5 hover:text-primary">
        <i class="bi ${escapeHtml(b.ikon)} text-slate-400"></i><span class="truncate">${escapeHtml(b.judul)}</span></a></li>`).join("")}</ul>`).join("");
}

function renderPeriksa(butir: ButirPeriksa[]) {
  const wajib = butir.filter((b) => !b.info);
  const siap = wajib.filter((b) => b.ok).length;
  const baris = butir.map((b) => {
    const ikon = b.ok ? "bi-check-circle-fill text-success" : b.info ? "bi-info-circle-fill text-highlight" : "bi-exclamation-circle-fill text-error";
    return `
      <li class="flex gap-3 py-3 border-b border-slate-100 last:border-0">
        <i class="bi ${ikon} text-xl leading-none mt-0.5"></i>
        <div class="min-w-0">
          <p class="font-bold text-slate-800">${escapeHtml(b.judul)}</p>
          <p class="text-sm text-slate-600">${escapeHtml(b.keterangan)}</p>
          ${b.saran ? `<p class="text-sm text-accent mt-1"><i class="bi bi-arrow-right-short"></i>${escapeHtml(b.saran)}</p>` : ""}
        </div>
      </li>`;
  }).join("");
  return `
    <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6">
      <div class="flex flex-wrap items-center gap-3">
        <h2 class="text-lg font-black text-primary"><i class="bi bi-clipboard-check"></i> Daftar periksa sebelum uji coba</h2>
        <span class="sm:ml-auto px-3 py-1 rounded-full text-xs font-black ${siap === wajib.length ? "bg-success/15 text-success" : "bg-highlight text-primary"}">${siap} dari ${wajib.length} siap</span>
      </div>
      <ul class="mt-3">${baris}</ul>
    </section>`;
}

export function PanduanTim({ panduan, periksa }: { panduan: PanduanPeran; periksa: ButirPeriksa[] | null }) {
  const babPeran = BUKU_PANDUAN.find((b) => b.peran === panduan.peran)?.id ?? "gambaran";
  const cari = `
    <label class="relative block">
      <span class="sr-only">Cari di panduan</span>
      <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
      <input type="search" data-cari-panduan placeholder="Cari, misalnya: revisi, Kanvas, XP" autocomplete="off"
        class="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
    </label>`;
  return `
    <div class="max-w-6xl mx-auto">
      <header class="mb-6">
        <p class="text-xs font-black uppercase tracking-widest text-accent">Buku Panduan Tim</p>
        <h1 class="text-2xl md:text-3xl font-black text-primary mt-1">Cara kerja di Logos LAB</h1>
        <p class="text-slate-600 mt-2 max-w-3xl">Semua bab bisa dibaca semua anggota tim. Tombol <i class="bi bi-question-circle"></i> di halaman lain membuka bab yang sesuai di sini.</p>
        <a href="#${escapeHtml(babPeran)}" class="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary text-white px-4 py-2.5 text-sm font-bold hover:bg-primary-dark">
          <i class="bi bi-bookmark-star"></i> Mulai dari bab untukmu: ${escapeHtml(panduan.label)}</a>
      </header>
      <div class="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] items-start">
        <aside class="lg:sticky lg:top-24 space-y-3">
          ${cari}
          <details class="lg:hidden rounded-xl border border-slate-200 bg-white">
            <summary class="cursor-pointer px-4 py-3 font-bold text-primary text-sm"><i class="bi bi-list-ul"></i> Daftar isi</summary>
            <nav class="px-2 pb-3" aria-label="Daftar isi panduan">${renderDaftarIsi(babPeran)}</nav>
          </details>
          <nav class="hidden lg:block rounded-xl border border-slate-200 bg-white p-2 max-h-[calc(100vh-12rem)] overflow-y-auto" aria-label="Daftar isi panduan">${renderDaftarIsi(babPeran)}</nav>
        </aside>
        <div class="space-y-6 min-w-0">
          ${periksa ? renderPeriksa(periksa) : ""}
          <p data-panduan-kosong class="hidden rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500"><i class="bi bi-search"></i> Tidak ada bab yang cocok. Coba kata lain.</p>
          ${BUKU_PANDUAN.map((b) => renderBab(b, b.id === babPeran)).join("")}
          <p class="text-sm text-slate-600 text-center pb-4">Menemukan masalah atau punya usul? Klik ikon <i class="bi bi-megaphone"></i> <b>Masukan</b> di bagian atas halaman.</p>
        </div>
      </div>
    </div>
    <script>
      (() => {
        const bab = [...document.querySelectorAll("[data-bab]")];
        const kosong = document.querySelector("[data-panduan-kosong]");
        const cari = document.querySelector("[data-cari-panduan]");
        const teks = new Map(bab.map((s) => [s, s.textContent.toLowerCase()]));
        // Pindah ke bab (daftar isi, tombol "Mulai dari bab", atau #alamat) mengosongkan pencarian agar babnya tidak tersembunyi.
        window.addEventListener("hashchange", () => {
          if (!cari.value) return;
          cari.value = ""; cari.dispatchEvent(new Event("input"));
          document.getElementById(location.hash.slice(1))?.scrollIntoView();
        });
        cari.addEventListener("input", () => {
          const kata = cari.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
          let ada = 0;
          for (const s of bab) {
            const cocok = kata.every((k) => teks.get(s).includes(k));
            s.classList.toggle("hidden", !cocok);
            document.querySelectorAll('[data-tautan-bab="' + s.id + '"]').forEach((a) => a.classList.toggle("opacity-40", !cocok));
            if (cocok) ada++;
          }
          kosong.classList.toggle("hidden", ada > 0);
        });
        // Daftar isi HP tertutup lagi setelah memilih bab.
        document.querySelectorAll("details nav a").forEach((a) => a.addEventListener("click", () => a.closest("details").open = false));
      })();
    </script>`;
}
