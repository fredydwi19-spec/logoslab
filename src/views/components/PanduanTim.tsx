import { escapeHtml } from "../../utils/html";
import type { PanduanPeran } from "../../utils/panduanTim";
import type { ButirPeriksa } from "../../services/periksaUjiCobaService";

// Halaman Panduan tim (tahap 12): langkah kerja sesuai peran, ditambah daftar periksa uji coba khusus Ketua Tim.
// Isi panduan ditulis di kode, tetapi nama pengguna di daftar periksa berasal dari database, jadi semuanya di-escape.

function renderLangkah(p: PanduanPeran) {
  return p.langkah.map((l, i) => `
    <li class="flex gap-4">
      <span class="shrink-0 h-8 w-8 rounded-full bg-primary text-highlight font-black flex items-center justify-center">${i + 1}</span>
      <div class="min-w-0">
        <h3 class="font-bold text-slate-800">${escapeHtml(l.judul)}</h3>
        <ul class="mt-1 space-y-1 text-sm text-slate-600 list-disc pl-5">${l.isi.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
      </div>
    </li>`).join("");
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
  return `
    <div class="max-w-3xl mx-auto space-y-6">
      <header>
        <p class="text-xs font-black uppercase tracking-widest text-accent">Panduan ${escapeHtml(panduan.label)}</p>
        <h1 class="text-2xl md:text-3xl font-black text-primary mt-1">Cara kerja di Logos LAB</h1>
        <p class="text-slate-600 mt-2">${escapeHtml(panduan.ringkas)}</p>
      </header>
      ${periksa ? renderPeriksa(periksa) : ""}
      <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6">
        <h2 class="text-lg font-black text-primary mb-4"><i class="bi bi-signpost-split"></i> Langkah kerja</h2>
        <ol class="space-y-5">${renderLangkah(panduan)}</ol>
      </section>
      <section class="rounded-2xl bg-primary/5 border border-primary/10 p-5">
        <h2 class="font-black text-primary"><i class="bi bi-lightbulb"></i> Tips</h2>
        <ul class="mt-2 space-y-1 text-sm text-slate-700 list-disc pl-5">${panduan.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
        <p class="mt-3 text-sm text-slate-600">Menemukan masalah? Klik ikon <i class="bi bi-megaphone"></i> di bagian atas halaman untuk melapor.</p>
      </section>
    </div>`;
}
