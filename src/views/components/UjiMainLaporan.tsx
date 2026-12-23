// Studio Paket tahap 3: Laporan Uji Main (/dashboard/uji-main/:id). Teks soal, catatan, dan nama ditulis pengguna,
// jadi semuanya di-escape.
import { escapeHtml } from "../../utils/html";
import { APP_TIME_ZONE } from "../../utils/timezone";
import type { RingkasanSoal } from "../../utils/ujiMain";
import { tombolPanduan } from "./PanduanTim";

type Sesi = { id: number; kode: string; createdAt: Date | null; selesaiAt: Date | null; oleh: string | null; pemain?: number };

const waktu = (d: Date | null) => d ? new Date(d).toLocaleString("id-ID", { timeZone: APP_TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";
const LABEL_CLS: Record<string, string> = {
  SULIT: "bg-error/10 text-error border-error/30",
  MUDAH: "bg-highlight-soft text-primary border-highlight/50",
  PENGECOH: "bg-accent-soft text-accent-hover border-accent/30",
  HABIS: "bg-slate-100 text-slate-600 border-slate-200",
};
const LABEL_IKON: Record<string, string> = { SULIT: "bi-x-octagon", MUDAH: "bi-lightning-charge", PENGECOH: "bi-signpost-split", HABIS: "bi-hourglass-bottom" };

function kartuSoal(r: RingkasanSoal) {
  const perlu = r.label.length > 0 || r.catatan.length > 0;
  const opsi = (["A", "B", "C", "D"] as const).map((h) => {
    const n = r.sebaran[h];
    const lebar = r.pemain ? Math.round((100 * n) / r.pemain) : 0;
    const benar = r.soal.correctAnswer === h;
    return `
      <li class="relative overflow-hidden rounded-xl border ${benar ? "border-success/50" : "border-slate-200"}">
        <div class="absolute inset-y-0 left-0 ${benar ? "bg-success/15" : "bg-primary/5"}" style="width:${lebar}%"></div>
        <div class="relative flex items-center gap-2 px-3 py-2 text-sm">
          <span class="h-6 w-6 shrink-0 rounded-md flex items-center justify-center text-xs font-black ${benar ? "bg-success text-white" : "bg-primary-soft text-primary"}">${h}</span>
          <span class="flex-1 min-w-0 break-words ${benar ? "font-bold text-slate-800" : "text-slate-700"}">${escapeHtml(r.soal[`option${h}`])}</span>
          ${benar ? `<i class="bi bi-check-circle-fill text-success" title="Jawaban benar"></i>` : ""}
          <span class="shrink-0 text-xs font-bold text-slate-500 tabular-nums">${n} orang</span>
        </div>
      </li>`;
  }).join("");
  return `
  <article x-show="!hanyaPerlu || ${perlu}" class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-3">
    <div class="flex items-start gap-3">
      <span class="h-9 w-9 shrink-0 rounded-xl bg-primary text-highlight flex items-center justify-center font-black">${r.no}</span>
      <div class="min-w-0 flex-1">
        <p class="font-semibold text-slate-800 break-words">${escapeHtml(r.soal.question)}</p>
        <div class="mt-1 flex flex-wrap gap-1.5">
          ${r.label.map((l) => `<span class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-widest ${LABEL_CLS[l.kode]}"><i class="bi ${LABEL_IKON[l.kode]}"></i> ${escapeHtml(l.teks)}</span>`).join("")}
        </div>
      </div>
      <div class="shrink-0 text-right">
        <p class="text-xl font-black tabular-nums ${r.persen === null ? "text-slate-300" : r.persen <= 50 ? "text-error" : "text-success"}">${r.persen === null ? "–" : r.persen + "%"}</p>
        <p class="text-[10px] font-bold uppercase tracking-widest text-slate-400">benar · ${r.benar}/${r.pemain}</p>
        <p class="text-[11px] text-slate-500"><i class="bi bi-stopwatch"></i> ${r.rataDetik === null ? "–" : String(r.rataDetik).replace(".", ",") + " dtk"}</p>
      </div>
    </div>
    <ul class="grid gap-1.5 md:grid-cols-2">${opsi}</ul>
    ${r.sebaran.KOSONG ? `<p class="text-xs text-slate-500"><i class="bi bi-hourglass-bottom"></i> ${r.sebaran.KOSONG} orang tidak memilih sampai waktu habis.</p>` : ""}
    ${r.catatan.length ? `
    <div class="rounded-xl border-l-4 border-highlight bg-highlight-soft/40 px-3 py-2 space-y-1">
      <p class="text-[10px] font-black uppercase tracking-widest text-primary"><i class="bi bi-flag-fill text-accent"></i> Catatan tim (${r.catatan.length})</p>
      ${r.catatan.map((c) => `<p class="text-sm text-slate-700 break-words"><b>${escapeHtml(c.nama)}:</b> ${escapeHtml(c.catatan)}</p>`).join("")}
    </div>` : ""}
  </article>`;
}

export function UjiMainLaporan({ project, laporan, bolehMain, kembali }: {
  project: { id: number; title: string; gameType: string | null };
  laporan: { sesi: Sesi[]; pilihan: Sesi | null; ringkasan: RingkasanSoal[]; pemain: string[] };
  bolehMain: boolean;
  kembali: string;
}) {
  const r = laporan.ringkasan;
  const dijawab = r.filter((x) => x.persen !== null);
  const rata = dijawab.length ? Math.round(dijawab.reduce((a, x) => a + (x.persen ?? 0), 0) / dijawab.length) : null;
  const jumlahCatatan = r.reduce((a, x) => a + x.catatan.length, 0);
  const perluDicek = r.filter((x) => x.label.length || x.catatan.length).length;
  const tombolUtama = "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-accent hover:bg-accent-hover text-white transition-colors";
  const tombolSekunder = "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors";
  return `
<div x-data="{ hanyaPerlu: false }" class="space-y-6">
  <div class="flex items-center gap-4 bg-primary p-4 md:p-6 rounded-xl shadow-lg border-b-4 border-highlight">
    <span class="h-12 w-12 shrink-0 rounded-xl bg-white/10 text-highlight flex items-center justify-center text-2xl"><i class="bi bi-clipboard2-data-fill"></i></span>
    <div class="min-w-0">
      <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">Laporan Uji Main</h2>
      <p class="text-xs md:text-sm text-white/70 mt-1">Tim memainkan paket di Menara Pantau; hasil dan catatan bertanda <i class="bi bi-flag-fill text-highlight"></i> per soal ada di sini.</p>
    </div>
    <span class="ml-auto">${tombolPanduan("uji-main", "Panduan Uji Main Bersama", { gelap: true })}</span>
  </div>

  <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-[10px] font-bold uppercase tracking-widest text-slate-400">${escapeHtml(project.gameType ?? "-")} · Paket #${project.id}</p>
        <h3 class="text-lg font-black text-primary leading-tight break-words">${escapeHtml(project.title)}</h3>
      </div>
      <div class="flex flex-wrap gap-2">
        ${bolehMain ? `<a href="/uji-main/${project.id}" class="${tombolUtama}"><i class="bi bi-play-fill"></i> Mulai uji main bersama</a>` : ""}
        <a href="/dashboard/kanvas/${project.id}" class="${tombolSekunder}"><i class="bi bi-diagram-3"></i> Kanvas</a>
        <a href="${escapeHtml(kembali)}" class="${tombolSekunder}"><i class="bi bi-arrow-left"></i> Dashboard</a>
      </div>
    </div>
    ${bolehMain
      ? `<p class="text-xs text-slate-500"><i class="bi bi-info-circle"></i> Membuka ruang khusus tim di Menara Pantau. Anggota tim (Pembuat, rekan, Pakar, Ketua) mendapat pemberitahuan berisi kode ruang. Semua soal draf dimainkan berurutan, tanpa bot, dan tidak menambah XP.</p>`
      : `<p class="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500"><i class="bi bi-info-circle"></i> Uji main di Menara Pantau saat ini hanya untuk paket Quiz.</p>`}
    ${laporan.sesi.length ? `
    <div>
      <p class="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Sesi uji main</p>
      <div class="flex flex-wrap gap-2">
        ${laporan.sesi.map((s) => {
          const aktif = laporan.pilihan?.id === s.id;
          return `<a href="?sesi=${s.id}" class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${aktif ? "bg-primary border-primary text-white" : "bg-white border-slate-200 text-slate-600 hover:border-primary"}">
            <i class="bi bi-calendar3 ${aktif ? "text-highlight" : ""}"></i> ${waktu(s.createdAt)} · ${s.pemain} pemain${s.selesaiAt ? "" : ` · <span class="${aktif ? "text-highlight" : "text-accent"}">belum selesai</span>`}</a>`;
        }).join("")}
      </div>
    </div>` : ""}
  </section>

  ${!laporan.sesi.length ? `
  <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
    <i class="bi bi-clipboard2-x text-4xl text-slate-300"></i>
    <p class="mt-2 font-semibold">Belum ada sesi uji main untuk paket ini.</p>
    <p class="text-sm">${bolehMain ? "Tekan <b>Mulai uji main bersama</b>, ajak tim gabung dengan kode ruang, lalu mainkan semua soalnya." : "Uji main tersedia untuk paket Quiz."}</p>
  </div>` : `
  <section class="grid gap-3 grid-cols-2 md:grid-cols-4">
    <div class="bg-white rounded-2xl border border-slate-200 p-4"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Pemain</p><p class="text-2xl font-black text-primary">${laporan.pemain.length}</p><p class="text-[11px] text-slate-500 truncate" title="${escapeHtml(laporan.pemain.join(", "))}">${escapeHtml(laporan.pemain.join(", ") || "-")}</p></div>
    <div class="bg-white rounded-2xl border border-slate-200 p-4"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Rata-rata benar</p><p class="text-2xl font-black ${rata !== null && rata <= 50 ? "text-error" : "text-success"}">${rata === null ? "–" : rata + "%"}</p><p class="text-[11px] text-slate-500">${r.length} soal dimainkan</p></div>
    <div class="bg-white rounded-2xl border border-slate-200 p-4"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Catatan <i class="bi bi-flag-fill text-accent"></i></p><p class="text-2xl font-black text-accent">${jumlahCatatan}</p><p class="text-[11px] text-slate-500">dari anggota tim</p></div>
    <div class="bg-white rounded-2xl border border-slate-200 p-4"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Perlu dicek</p><p class="text-2xl font-black text-primary">${perluDicek}</p><p class="text-[11px] text-slate-500">soal berlabel atau bercatatan</p></div>
  </section>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <p class="text-xs text-slate-500">Soal di bawah adalah salinan saat sesi dimulai. Perbaiki soalnya di editor paket.</p>
    <label class="inline-flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer"><input type="checkbox" x-model="hanyaPerlu" class="rounded border-slate-300 text-primary focus:ring-primary"> Hanya soal yang perlu dicek</label>
  </div>
  <div class="space-y-4">${r.map(kartuSoal).join("")}</div>`}
</div>`;
}
