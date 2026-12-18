import { escapeHtml } from "../../utils/html";
import { REPORT_REASONS, MUTE_OPTIONS, muteText, type MuteState } from "../../utils/chat";

// Halaman Ketua Tim: daftar laporan pesan obrolan dari Logos World dan ruang Menara Pantau.
// Semua isi berasal dari pemain, jadi wajib di-escape sebelum masuk ke HTML.
export type ChatReportTab = "BARU" | "SELESAI" | "DIABAIKAN" | "SEMUA";
export type ChatReportRow = {
  id: number;
  place: string;
  message: string;
  context: { name: string; text: string }[];
  reason: keyof typeof REPORT_REASONS;
  status: "BARU" | "SELESAI" | "DIABAIKAN";
  createdAt: Date | null;
  reviewedAt: Date | null;
  reporterName: string;
  reportedName: string;
  reviewerName: string | null;
  reportedTotal: number;
  reportedUserId: number;
  reportedMute: MuteState | null;
};
export type ActiveMute = { userId: number; name: string; until: number | null; byName: string | null; createdAt: Date | null };

const STATUS_STYLE: Record<ChatReportRow["status"], { label: string; cls: string }> = {
  BARU: { label: "Baru", cls: "bg-highlight text-primary" },
  SELESAI: { label: "Selesai", cls: "bg-success/15 text-success" },
  DIABAIKAN: { label: "Diabaikan", cls: "bg-slate-100 text-slate-500" },
};

const formatTime = (d: Date | null) =>
  d ? new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

const actionButton = (id: number, tab: ChatReportTab, status: string, label: string, icon: string, cls: string) => `
  <form method="post" action="/dashboard/laporan-obrolan/${id}">
    <input type="hidden" name="status" value="${status}">
    <input type="hidden" name="kembali" value="${tab}">
    <button type="submit" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors ${cls}"><i class="bi ${icon}"></i> ${label}</button>
  </form>`;

// Tombol larang (1 hari / 7 hari / selamanya) atau keterangan larangan yang sedang berlaku + tombol cabut
function muteControls(userId: number, name: string, mute: MuteState | null, tab: ChatReportTab, reportId?: number) {
  const hidden = `<input type="hidden" name="userId" value="${userId}"><input type="hidden" name="kembali" value="${tab}">`;
  if (mute) {
    return `
      <div class="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-error/5 border border-error/20 px-3 py-2">
        <span class="flex-1 min-w-[12rem] text-xs font-bold text-error"><i class="bi bi-mic-mute-fill"></i> ${escapeHtml(name)} sedang dilarang mengobrol ${escapeHtml(muteText(mute))}</span>
        <form method="post" action="/dashboard/laporan-obrolan/cabut">${hidden}
          <button type="submit" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest bg-white border border-slate-300 text-slate-600 hover:bg-slate-50"><i class="bi bi-mic-fill"></i> Cabut larangan</button>
        </form>
      </div>`;
  }
  return `
    <div class="mt-3 flex flex-wrap items-center gap-2">
      <span class="text-xs font-bold text-slate-500"><i class="bi bi-mic-mute"></i> Larang mengobrol:</span>
      ${MUTE_OPTIONS.map((o) => `
        <form method="post" action="/dashboard/laporan-obrolan/larang" onsubmit="return confirm(this.dataset.ask)" data-ask="${escapeHtml(`Larang ${name} mengobrol ${o.days ? "selama " + o.label : "tanpa batas waktu"}? Pemain tetap bisa bermain.`)}">${hidden}
          <input type="hidden" name="days" value="${o.days}">${reportId ? `<input type="hidden" name="reportId" value="${reportId}">` : ""}
          <button type="submit" class="px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest bg-white border border-error/40 text-error hover:bg-error/5">${o.label}</button>
        </form>`).join("")}
    </div>`;
}

function reportCard(r: ChatReportRow, tab: ChatReportTab) {
  const st = STATUS_STYLE[r.status];
  const contextHtml = r.context.length
    ? `<details class="mt-3 text-sm">
        <summary class="cursor-pointer text-xs font-bold text-primary hover:underline">Lihat ${r.context.length} pesan sebelumnya</summary>
        <div class="mt-2 space-y-1 rounded-xl bg-slate-50 p-3">
          ${r.context.map((c) => `<p class="text-slate-600 break-words"><b class="text-slate-800">${escapeHtml(c.name)}:</b> ${escapeHtml(c.text)}</p>`).join("")}
        </div>
      </details>`
    : "";
  const actions = r.status === "BARU"
    ? actionButton(r.id, tab, "SELESAI", "Tandai selesai", "bi-check2-circle", "bg-success hover:bg-success/90 text-white") +
      actionButton(r.id, tab, "DIABAIKAN", "Abaikan", "bi-slash-circle", "bg-white border border-slate-300 text-slate-600 hover:bg-slate-50")
    : actionButton(r.id, tab, "BARU", "Buka lagi", "bi-arrow-counterclockwise", "bg-white border border-slate-300 text-slate-600 hover:bg-slate-50");
  return `
    <article class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${st.cls}">${st.label}</span>
        <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-accent/10 text-accent"><i class="bi bi-flag-fill"></i> ${escapeHtml(REPORT_REASONS[r.reason] ?? r.reason)}</span>
        <span class="text-xs text-slate-500"><i class="bi bi-geo-alt"></i> ${escapeHtml(r.place)}</span>
        <span class="text-xs text-slate-400 sm:ml-auto">${formatTime(r.createdAt)}</span>
      </div>
      <p class="mt-3 text-sm text-slate-600">Pesan dari <b class="text-primary">${escapeHtml(r.reportedName)}</b>
        ${r.reportedTotal > 1 ? `<span class="ml-1 px-2 py-0.5 rounded-full bg-accent/10 text-accent text-[11px] font-bold">dilaporkan ${r.reportedTotal} kali</span>` : ""}</p>
      <blockquote class="mt-2 rounded-xl border-l-4 border-accent bg-slate-50 px-4 py-3 text-slate-800 font-semibold break-words">${escapeHtml(r.message)}</blockquote>
      ${contextHtml}
      <p class="mt-3 text-xs text-slate-500">Dilaporkan oleh <b>${escapeHtml(r.reporterName)}</b>${r.reviewerName ? ` · Ditinjau oleh <b>${escapeHtml(r.reviewerName)}</b> (${formatTime(r.reviewedAt)})` : ""}</p>
      <div class="mt-4 flex flex-wrap gap-2">${actions}</div>
      ${muteControls(r.reportedUserId, r.reportedName, r.reportedMute, tab, r.id)}
    </article>`;
}

export const KetuaChatReports = ({ reports, tab, counts, mutes }: { reports: ChatReportRow[]; tab: ChatReportTab; counts: Record<"BARU" | "SELESAI" | "DIABAIKAN", number>; mutes: ActiveMute[] }) => {
  const tabs: { key: ChatReportTab; label: string; total?: number }[] = [
    { key: "BARU", label: "Baru", total: counts.BARU },
    { key: "SELESAI", label: "Selesai", total: counts.SELESAI },
    { key: "DIABAIKAN", label: "Diabaikan", total: counts.DIABAIKAN },
    { key: "SEMUA", label: "Semua" },
  ];
  const empty = tab === "BARU" ? "Tidak ada laporan baru. Obrolan pemain aman terkendali." : "Belum ada laporan di bagian ini.";
  return `
    <div class="space-y-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-primary p-4 md:p-6 rounded-xl shadow-lg border-b-4 border-highlight">
        <div class="flex items-center gap-4">
          <span class="h-12 w-12 shrink-0 rounded-xl bg-white/10 text-highlight flex items-center justify-center text-2xl"><i class="bi bi-flag-fill"></i></span>
          <div>
            <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">Laporan Obrolan</h2>
            <p class="text-xs md:text-sm text-white/70 mt-1">Pesan yang dilaporkan pemain di obrolan Logos World dan ruang Menara Pantau.</p>
          </div>
        </div>
      </div>

      <p class="text-sm text-slate-500 leading-relaxed">Tinjau pesan beserta pesan sebelumnya. <b class="text-slate-700">Tandai selesai</b> jika sudah ditindaklanjuti (misalnya pemain sudah ditegur), atau <b class="text-slate-700">Abaikan</b> jika pesan tidak melanggar aturan. Untuk pelanggaran berat atau berulang, <b class="text-slate-700">larang pemain mengobrol</b> sementara; pemain itu tetap bisa bermain dan mendapat notifikasi.</p>

      ${mutes.length ? `
      <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5">
        <h3 class="text-sm font-semibold text-primary uppercase tracking-wider flex items-center gap-2"><span class="h-4 w-1.5 bg-error rounded-full"></span> Sedang dilarang mengobrol (${mutes.length})</h3>
        <ul class="mt-3 divide-y divide-slate-100">
          ${mutes.map((m) => `
          <li class="py-2.5 flex flex-wrap items-center gap-2">
            <div class="flex-1 min-w-[12rem]">
              <p class="font-bold text-slate-800">${escapeHtml(m.name)}</p>
              <p class="text-xs text-slate-500">${escapeHtml(muteText({ until: m.until }))}${m.byName ? ` · oleh ${escapeHtml(m.byName)}` : ""}</p>
            </div>
            <form method="post" action="/dashboard/laporan-obrolan/cabut">
              <input type="hidden" name="userId" value="${m.userId}"><input type="hidden" name="kembali" value="${tab}">
              <button type="submit" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest bg-white border border-slate-300 text-slate-600 hover:bg-slate-50"><i class="bi bi-mic-fill"></i> Cabut larangan</button>
            </form>
          </li>`).join("")}
        </ul>
      </section>` : ""}

      <nav class="flex gap-2 overflow-x-auto pb-1" aria-label="Status laporan">
        ${tabs.map((t) => `
          <a href="/dashboard/laporan-obrolan?status=${t.key}" class="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors ${t.key === tab ? "bg-primary text-highlight shadow" : "bg-white border border-slate-200 text-slate-500 hover:bg-slate-50"}"${t.key === tab ? ' aria-current="page"' : ""}>
            ${t.label}${t.total !== undefined ? ` <span class="min-w-5 px-1.5 rounded-full text-[10px] leading-5 text-center ${t.key === "BARU" && t.total > 0 ? "bg-accent text-white" : "bg-slate-200 text-slate-600"}">${t.total}</span>` : ""}
          </a>`).join("")}
      </nav>

      <div class="space-y-4">
        ${reports.length ? reports.map((r) => reportCard(r, tab)).join("") : `
        <div class="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <i class="bi bi-shield-check text-4xl text-success"></i>
          <p class="mt-2 text-sm font-semibold text-slate-500">${empty}</p>
        </div>`}
      </div>
    </div>`;
};
