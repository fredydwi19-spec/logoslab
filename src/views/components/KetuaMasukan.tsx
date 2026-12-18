import { escapeHtml, roleLabel } from "../../utils/html";
import { JENIS_MASUKAN, type JenisMasukan } from "../../utils/masukan";

// Halaman Ketua Tim: daftar masukan & lapor bug dari pemain dan tim. Semua isi berasal dari pengguna, jadi wajib di-escape.
export type MasukanTab = "BARU" | "SELESAI" | "DIABAIKAN" | "SEMUA";
export type MasukanRow = {
  id: number;
  jenis: JenisMasukan;
  pesan: string;
  halaman: string;
  status: "BARU" | "SELESAI" | "DIABAIKAN";
  createdAt: Date | null;
  reviewedAt: Date | null;
  pengirimNama: string;
  pengirimPeran: string;
  peninjauNama: string | null;
};

const STATUS_STYLE: Record<MasukanRow["status"], { label: string; cls: string }> = {
  BARU: { label: "Baru", cls: "bg-highlight text-primary" },
  SELESAI: { label: "Selesai", cls: "bg-success/15 text-success" },
  DIABAIKAN: { label: "Diabaikan", cls: "bg-slate-100 text-slate-500" },
};
const JENIS_STYLE: Record<JenisMasukan, string> = {
  BUG: "bg-error/10 text-error",
  SARAN: "bg-primary/10 text-primary",
  SOAL: "bg-accent/10 text-accent",
};

const formatTime = (d: Date | null) =>
  d ? new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

const actionButton = (id: number, tab: MasukanTab, status: string, label: string, icon: string, cls: string) => `
  <form method="post" action="/dashboard/masukan/${id}">
    <input type="hidden" name="status" value="${status}">
    <input type="hidden" name="kembali" value="${tab}">
    <button type="submit" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors ${cls}"><i class="bi ${icon}"></i> ${label}</button>
  </form>`;

function kartu(r: MasukanRow, tab: MasukanTab) {
  const st = STATUS_STYLE[r.status];
  const jenis = JENIS_MASUKAN[r.jenis];
  const actions = r.status === "BARU"
    ? actionButton(r.id, tab, "SELESAI", "Tandai selesai", "bi-check2-circle", "bg-success hover:bg-success/90 text-white") +
      actionButton(r.id, tab, "DIABAIKAN", "Abaikan", "bi-slash-circle", "bg-white border border-slate-300 text-slate-600 hover:bg-slate-50")
    : actionButton(r.id, tab, "BARU", "Buka lagi", "bi-arrow-counterclockwise", "bg-white border border-slate-300 text-slate-600 hover:bg-slate-50");
  return `
    <article class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${st.cls}">${st.label}</span>
        <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${JENIS_STYLE[r.jenis]}"><i class="bi ${jenis.icon}"></i> ${jenis.label}</span>
        <span class="text-xs text-slate-500 break-all"><i class="bi bi-link-45deg"></i> ${escapeHtml(r.halaman)}</span>
        <span class="text-xs text-slate-400 sm:ml-auto">${formatTime(r.createdAt)}</span>
      </div>
      <p class="mt-3 rounded-xl border-l-4 border-primary bg-slate-50 px-4 py-3 text-slate-800 whitespace-pre-line break-words">${escapeHtml(r.pesan)}</p>
      <p class="mt-3 text-xs text-slate-500">Dari <b>${escapeHtml(r.pengirimNama)}</b> (${escapeHtml(roleLabel(r.pengirimPeran))})${r.peninjauNama ? ` · Ditinjau oleh <b>${escapeHtml(r.peninjauNama)}</b> (${formatTime(r.reviewedAt)})` : ""}</p>
      <div class="mt-4 flex flex-wrap gap-2">${actions}</div>
    </article>`;
}

export const KetuaMasukan = ({ rows, tab, counts }: { rows: MasukanRow[]; tab: MasukanTab; counts: Record<"BARU" | "SELESAI" | "DIABAIKAN", number> }) => {
  const tabs: { key: MasukanTab; label: string; total?: number }[] = [
    { key: "BARU", label: "Baru", total: counts.BARU },
    { key: "SELESAI", label: "Selesai", total: counts.SELESAI },
    { key: "DIABAIKAN", label: "Diabaikan", total: counts.DIABAIKAN },
    { key: "SEMUA", label: "Semua" },
  ];
  const empty = tab === "BARU" ? "Belum ada masukan baru." : "Belum ada masukan di bagian ini.";
  return `
    <div class="space-y-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-primary p-4 md:p-6 rounded-xl shadow-lg border-b-4 border-highlight">
        <div class="flex items-center gap-4">
          <span class="h-12 w-12 shrink-0 rounded-xl bg-white/10 text-highlight flex items-center justify-center text-2xl"><i class="bi bi-megaphone-fill"></i></span>
          <div>
            <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">Masukan &amp; Lapor Bug</h2>
            <p class="text-xs md:text-sm text-white/70 mt-1">Dikirim pemain dan tim lewat tombol Masukan di Logos World dan dashboard.</p>
          </div>
        </div>
      </div>

      <p class="text-sm text-slate-500 leading-relaxed"><b class="text-slate-700">Tandai selesai</b> jika sudah diperbaiki atau ditindaklanjuti (misalnya soal keliru sudah diteruskan ke Pembuat Soal), atau <b class="text-slate-700">Abaikan</b> jika tidak perlu tindakan. Alamat halaman menunjukkan dari mana masukan dikirim.</p>

      <nav class="flex gap-2 overflow-x-auto pb-1" aria-label="Status masukan">
        ${tabs.map((t) => `
          <a href="/dashboard/masukan?status=${t.key}" class="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors ${t.key === tab ? "bg-primary text-highlight shadow" : "bg-white border border-slate-200 text-slate-500 hover:bg-slate-50"}"${t.key === tab ? ' aria-current="page"' : ""}>
            ${t.label}${t.total !== undefined ? ` <span class="min-w-5 px-1.5 rounded-full text-[10px] leading-5 text-center ${t.key === "BARU" && t.total > 0 ? "bg-accent text-white" : "bg-slate-200 text-slate-600"}">${t.total}</span>` : ""}
          </a>`).join("")}
      </nav>

      <div class="space-y-4">
        ${rows.length ? rows.map((r) => kartu(r, tab)).join("") : `
        <div class="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <i class="bi bi-inbox text-4xl text-slate-300"></i>
          <p class="mt-2 text-sm font-semibold text-slate-500">${empty}</p>
        </div>`}
      </div>
    </div>`;
};
