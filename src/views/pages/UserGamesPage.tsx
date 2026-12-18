import { GarisHias } from "../components/OrnamenAlkitab";
import { escapeHtml } from "../../utils/html";
import { GEDUNG_KOTA } from "../../utils/gedungKota";

// Halaman "Gedung Permainan": daftar gedung Logos World tempat semua permainan dimainkan.
// Tidak ada lagi halaman main per proyek; tombol membawa pemain ke Kota (daftar gedung di dalam Kota bisa membuka pintunya).
export const UserGamesPage = () => `
    <div class="space-y-6">
      <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary-dark p-6 sm:p-8 text-white shadow-xl">
        <i class="bi bi-buildings absolute -right-6 -bottom-10 text-[10rem] opacity-10"></i>
        <p class="text-[11px] font-black uppercase tracking-widest text-highlight mb-2">Logos World</p>
        <h2 class="text-2xl sm:text-3xl font-black mb-2">Semua permainan ada di dalam kota</h2>
        <div class="mb-3">${GarisHias("w-40 h-3")}</div>
        <p class="text-white/80 max-w-xl mb-5">Jelajahi Yerusalem 3D dan datangi gedungnya. Soal diambil dari Bank Soal: pilih tema susunan tim atau tingkat soal.</p>
        <div class="flex flex-wrap gap-3">
          <a href="/kota" class="bg-accent hover:bg-accent-hover text-white px-6 py-3 rounded-full font-black uppercase tracking-widest text-xs shadow-lg transition-colors inline-flex items-center gap-2"><i class="bi bi-play-fill text-base"></i> Masuk Logos World</a>
          <a href="/dashboard/duels" class="bg-white/10 hover:bg-white/20 text-white px-6 py-3 rounded-full font-black uppercase tracking-widest text-xs transition-colors inline-flex items-center gap-2"><i class="bi bi-lightning-charge-fill text-highlight"></i> Riwayat Duel</a>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        ${GEDUNG_KOTA.map((g) => `
        <a href="/kota" class="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all p-5 flex gap-4 group">
          <div class="w-14 h-14 shrink-0 rounded-2xl bg-primary flex items-center justify-center group-hover:bg-primary-dark transition-colors">
            <i class="bi ${g.icon} text-highlight text-2xl"></i>
          </div>
          <div class="min-w-0">
            <span class="inline-block text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded-full mb-1">${escapeHtml(g.bentuk)}</span>
            <h3 class="font-black text-slate-800 leading-tight">${escapeHtml(g.name)}</h3>
            <p class="text-xs font-bold text-muted mt-1"><i class="bi bi-geo-alt-fill"></i> ${escapeHtml(g.tempat)}</p>
            <p class="text-sm text-slate-500 mt-2">${escapeHtml(g.desc)}</p>
          </div>
        </a>`).join("")}
      </div>

      <p class="text-sm text-muted text-center"><i class="bi bi-info-circle"></i> Di dalam kota, tekan tombol <b>Daftar Gedung</b> untuk langsung menuju pintu gedung mana pun.</p>
    </div>
`;
