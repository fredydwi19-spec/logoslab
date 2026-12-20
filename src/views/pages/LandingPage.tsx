import { Menorah, RantingZaitun, GarisHias } from "../components/OrnamenAlkitab";
import { MainLayout } from "../layouts/MainLayout";
import { escapeHtml, roleLabel } from "../../utils/html";
import { GEDUNG_KOTA, type GedungKota } from "../../utils/gedungKota";
import { waktuLalu } from "../../utils/ringkasanPemain";
import type { RingkasanPemain } from "../../services/ringkasanPemainService";

type LandingStats = { players: number; plays: number; soalBank: number; paketTerbit: number };

// Baris angka di halaman depan baru tampil setelah pemain terdaftar sebanyak ini, supaya angka awal yang masih kecil
// tidak terkesan sepi. Semua angka tetap asli dari database (lihat route "/" di src/index.tsx).
export const STATISTIK_MIN_PEMAIN = 20;
type HeroDemo = { id: number; token: string; sumber: { paket: string; penyusun: string; peninjau: string } | null; question: { question: string; optionA: string; optionB: string; optionC: string; optionD: string } };

const GAME_TYPE_LABELS: Record<string, string> = {
  QUIZ: "Quiz", FILL_THE_BLANK: "Fill the Blank", WORD_SEARCH: "Word Search", CROSSWORD: "Teka-Teki Silang",
};

const GAME_COVERS: Record<string, { icon: string; cover: string; iconColor: string }> = {
  QUIZ: { icon: "bi-patch-question-fill", cover: "bg-primary", iconColor: "text-highlight" },
  FILL_THE_BLANK: { icon: "bi-input-cursor-text", cover: "bg-accent", iconColor: "text-white" },
  WORD_SEARCH: { icon: "bi-search", cover: "bg-highlight", iconColor: "text-primary" },
  CROSSWORD: { icon: "bi-grid-3x3-gap-fill", cover: "bg-primary-dark", iconColor: "text-highlight" },
};
const coverOf = (type: string | null) => GAME_COVERS[type ?? ""] ?? { icon: "bi-controller", cover: "bg-primary", iconColor: "text-highlight" };

// Kartu gedung permainan Logos World (teks tetap dari src/utils/gedungKota.ts)
const renderGedungCard = (g: GedungKota, i: number) => {
  // Gaya "Disegarkan": semua sampul navy bergradasi dan bercahaya (latar-sorot di style.css); arah cahaya bergantian supaya tidak seragam
  const cover = i % 2 ? "latar-sorot latar-sorot--balik" : "latar-sorot";
  return `
                  <div class="w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] bg-white rounded-2xl shadow-md hover:shadow-2xl transition-all hover:-translate-y-1 border border-primary-soft overflow-hidden group flex flex-col">
                    <div class="h-32 relative overflow-hidden flex items-center justify-center ${cover}">
                      <i class="bi ${g.icon} text-highlight absolute -right-6 -bottom-8 text-[8rem] opacity-15"></i><i class="bi ${g.icon} text-highlight text-5xl group-hover:scale-110 transition-transform"></i>
                      <span class="absolute bottom-3 left-3 bg-white/95 text-[10px] font-black px-3 py-1 rounded-full text-primary shadow uppercase tracking-widest">${escapeHtml(g.bentuk)}</span>
                    </div>
                    <div class="p-5 flex-1 flex flex-col">
                      <h3 class="text-lg font-black text-slate-800 leading-tight">${escapeHtml(g.name)}</h3>
                      <p class="text-[11px] font-bold uppercase tracking-widest text-accent mt-1 mb-2"><i class="bi bi-geo-alt-fill"></i> ${escapeHtml(g.tempat)}</p>
                      <p class="text-slate-500 text-sm">${escapeHtml(g.desc)}</p>
                    </div>
                  </div>`;
};

// Contoh soal di hero: pengunjung langsung mencoba satu soal asli dari Bank Soal. Data dikirim sebagai JSON (tanda < di-escape)
// dan ditampilkan dengan x-text, jadi isi soal tidak bisa menyisipkan HTML. Jawaban dicek server (POST /api/kota/contoh/jawab
// dengan tanda soal ini saja).
const renderHeroDemo = (demo: HeroDemo) => `
            <div x-data="heroDemo()" class="w-full max-w-lg mx-auto lg:mx-0 lg:justify-self-end">
              <div class="bg-white text-slate-800 rounded-2xl shadow-2xl overflow-hidden ring-8 ring-white/10 text-left">
                <div class="px-5 pt-5 flex items-center justify-between gap-3">
                  <span class="inline-flex items-center gap-1 bg-highlight text-primary text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full whitespace-nowrap"><i class="bi bi-lightning-charge-fill"></i> Coba 1 soal</span>
                  <span class="text-xs font-bold text-muted truncate" x-text="game.sumber ? 'Tema: ' + game.sumber.paket : 'Bank Soal Quiz'"></span>
                </div>
                <h2 class="px-5 mt-4 text-lg md:text-xl font-bold text-primary leading-snug" x-text="game.question.question"></h2>
                <div class="p-5 grid gap-2">
                  <template x-for="opt in ['A', 'B', 'C', 'D']" :key="opt">
                    <button type="button" @click="choose(opt)" :disabled="checking || result !== null" :class="optionClass(opt)"
                            class="w-full font-[inherit] border-2 border-solid rounded-xl p-3 flex items-center gap-3 text-left transition-all active:scale-[0.98] disabled:cursor-default">
                      <span class="h-8 w-8 rounded-lg flex-shrink-0 flex items-center justify-center font-bold text-sm"
                            :class="result && opt === result.correctAnswer ? 'bg-green-500 text-white' : (result && opt === selected ? 'bg-red-500 text-white' : 'bg-slate-100 text-slate-500')">
                        <i x-show="checking && selected === opt" class="bi bi-arrow-repeat animate-spin"></i>
                        <span x-show="!(checking && selected === opt)" x-text="opt"></span>
                      </span>
                      <span class="text-sm font-semibold text-primary leading-snug" x-text="game.question['option' + opt]"></span>
                    </button>
                  </template>
                  <p x-show="error" x-text="error" class="text-sm font-bold text-error"></p>
                </div>
                <div x-show="result" x-transition class="px-5 pb-5" style="display:none">
                  <div class="rounded-xl p-4 border-2 border-dashed" :class="result?.isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'">
                    <p class="font-black text-sm flex items-center gap-2" :class="result?.isCorrect ? 'text-green-800' : 'text-red-800'">
                      <i class="bi" :class="result?.isCorrect ? 'bi-check-circle-fill' : 'bi-lightbulb-fill'"></i>
                      <span x-text="result?.isCorrect ? 'Tepat!' : 'Belum tepat. Jawabannya ' + result?.correctAnswer"></span>
                    </p>
                    <p x-show="result?.explanation" class="mt-1 text-sm text-slate-600 line-clamp-3" x-text="result?.explanation"></p>
                  </div>
                  <a href="/kota" class="mt-4 w-full bg-accent hover:bg-accent-hover text-white py-3 rounded-xl font-black uppercase tracking-widest text-xs shadow-lg transition-colors flex items-center justify-center gap-2">
                    <i class="bi bi-buildings text-base"></i> Main lebih banyak di Logos World
                  </a>
                </div>
              </div>
            </div>
            <script>
              window.heroDemo = function () {
                return {
                  game: ${JSON.stringify(demo).replace(/</g, "\\u003c")},
                  selected: null,
                  result: null,
                  checking: false,
                  error: '',
                  async choose(opt) {
                    if (this.checking || this.result) return;
                    this.checking = true;
                    this.selected = opt;
                    this.error = '';
                    try {
                      const res = await fetch('/api/kota/contoh/jawab', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: this.game.id, token: this.game.token, jawaban: opt })
                      });
                      const answer = await res.json();
                      if (!res.ok) throw new Error(answer.error);
                      this.result = answer;
                    } catch (e) {
                      this.selected = null;
                      this.error = 'Jawaban gagal dicek. Periksa koneksi lalu coba lagi.';
                    } finally {
                      this.checking = false;
                    }
                  },
                  optionClass(opt) {
                    if (this.result) {
                      if (opt === this.result.correctAnswer) return 'border-green-500 bg-green-50 anim-pop';
                      if (opt === this.selected) return 'border-red-500 bg-red-50 anim-shake';
                      return 'border-slate-100 bg-white opacity-60';
                    }
                    if (opt === this.selected) return 'border-highlight bg-yellow-50';
                    return 'border-slate-100 bg-white hover:border-primary hover:bg-slate-50 cursor-pointer';
                  }
                };
              };
            </script>
            <style>
              @keyframes lgPop { 0% { transform: scale(1); } 40% { transform: scale(1.04); } 100% { transform: scale(1); } }
              @keyframes lgShake { 0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }
              .anim-pop { animation: lgPop 0.35s ease-out; }
              .anim-shake { animation: lgShake 0.4s ease-in-out; }
              @media (prefers-reduced-motion: reduce) { .anim-pop, .anim-shake { animation: none; } }
            </style>`;

// Kotak pribadi pemain yang sudah login (pengganti contoh soal di hero). Semua angka dari database (ringkasanPemain).
const renderKotakPemain = (user: any, p: RingkasanPemain) => {
  const ikon = (nama: string) => GEDUNG_KOTA.find((g) => g.name === nama)?.icon ?? "bi-buildings";
  const tile = (icon: string, warna: string, angka: string, label: string) => `
                  <div class="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                    <i class="bi ${icon} ${warna} text-xl"></i>
                    <p class="font-black text-primary text-xl md:text-2xl leading-tight mt-1">${angka}</p>
                    <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500 leading-tight">${label}</p>
                  </div>`;
  const catatanStreak = p.streak === 0
    ? "Selesaikan satu permainan hari ini untuk memulai streak."
    : p.terlindungi
      ? `Kamu sempat tidak bermain. Main hari ini, hari liburmu akan menjaga streak ${p.streak} hari.`
      : p.aktifHariIni
        ? `Kamu sudah bermain hari ini. Datang lagi besok supaya streak jadi ${p.streak + 1} hari.`
        : `Main hari ini supaya streak ${p.streak} harimu tidak putus.`;
  // Hari libur streak (src/utils/streak.ts): didapat setiap 7 hari beruntun, terpakai otomatis bila bolos
  const catatanLibur = p.hariLibur > 0
    ? `${p.hariLibur} hari libur tersimpan: streak tetap aman bila suatu hari kamu lupa bermain.`
    : p.streak > 0 ? `Capai ${(Math.floor(p.streak / 7) + 1) * 7} hari beruntun untuk mendapat 1 hari libur.` : "";
  return `
            <div class="w-full max-w-lg mx-auto lg:mx-0 lg:justify-self-end bg-white text-slate-800 rounded-3xl shadow-2xl p-6">
              <div class="flex items-center gap-3">
                <div class="h-12 w-12 shrink-0 rounded-full bg-primary text-highlight flex items-center justify-center text-xl font-black">${escapeHtml(String(user.name || "?").trim().charAt(0).toUpperCase())}</div>
                <div class="min-w-0">
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Kemajuanmu</p>
                  <p class="font-black text-primary text-lg leading-tight truncate">${escapeHtml(user.name)}</p>
                </div>
              </div>
              <div class="grid grid-cols-3 gap-3 mt-5">
                ${tile("bi-star-fill", "text-highlight", p.xp.toLocaleString("id-ID"), "XP")}
                ${tile("bi-fire", "text-accent", String(p.streak), "hari beruntun")}
                ${tile("bi-bullseye", "text-success", `${p.misiSelesai}/${p.misiTotal}`, "misi hari ini")}
              </div>
              <p class="mt-4 text-xs font-semibold rounded-xl px-3 py-2 ${p.streak > 0 && !p.aktifHariIni ? "bg-orange-50 text-orange-800" : "bg-slate-50 text-slate-600"}"><i class="bi bi-fire"></i> ${catatanStreak}</p>
              ${catatanLibur ? `<p class="mt-2 text-xs font-semibold text-slate-500 px-1"><i class="bi bi-shield-check text-success"></i> ${catatanLibur}</p>` : ""}
              ${p.terakhir ? `
              <div class="mt-4 rounded-2xl border border-slate-100 p-4 flex items-center gap-3">
                <div class="h-11 w-11 shrink-0 rounded-xl bg-primary text-highlight flex items-center justify-center text-xl"><i class="bi ${ikon(p.terakhir.nama)}"></i></div>
                <div class="min-w-0">
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Terakhir bermain</p>
                  <p class="font-black text-primary leading-tight truncate">${escapeHtml(p.terakhir.nama)}</p>
                  <p class="text-xs text-slate-500">${waktuLalu(p.terakhir.waktu)}</p>
                </div>
              </div>` : `
              <p class="mt-4 text-sm text-slate-600 rounded-2xl border border-slate-100 p-4"><i class="bi bi-signpost-split-fill text-accent"></i> Kamu belum bermain di gedung Kota. Mulailah dari <strong class="text-primary">Penjaga Gerbang</strong>: 5 soal Quiz di gerbang kota.</p>`}
            </div>`;
};

const renderMaterialCard = (m: any) => `
                  <a href="/materi/${Number(m.id)}" class="bg-white rounded-2xl shadow-md hover:shadow-xl transition-all hover:-translate-y-1 border border-primary-soft overflow-hidden flex flex-col group">
                    <div class="h-32 latar-sorot relative flex items-center justify-center overflow-hidden">
                      <i class="bi bi-book-half text-highlight text-5xl group-hover:scale-110 transition-transform"></i>
                    </div>
                    <div class="p-5 flex-1 flex flex-col">
                      <h3 class="font-black text-slate-800 leading-tight mb-1 line-clamp-2">${escapeHtml(m.title)}</h3>
                      <p class="text-slate-500 text-sm line-clamp-2 mb-3">${escapeHtml(m.description || "")}</p>
                      <span class="mt-auto text-accent font-black text-xs uppercase tracking-widest flex items-center gap-1">Baca materi <i class="bi bi-arrow-right"></i></span>
                    </div>
                  </a>`;

// Satu kotak angka di bagian ayat. data-count dibaca public/js/main.js hanya untuk animasi dari 0 ke angka asli.
const renderAngka = (icon: string, angka: number, label: string) => `
                <div class="bg-white/10 border border-white/15 rounded-2xl p-5">
                  <i class="bi ${icon} text-highlight text-2xl"></i>
                  <p class="text-3xl md:text-4xl font-black mt-2" data-count="${angka}">${angka.toLocaleString("id-ID")}</p>
                  <p class="text-[11px] font-bold uppercase tracking-widest text-white/70 mt-1">${label}</p>
                </div>`;

export const LandingPage = ({ materials, user, stats, demo = null, pemain = null }: { materials: any[], user?: any, stats: LandingStats, demo?: HeroDemo | null, pemain?: RingkasanPemain | null }) => {
  // Kolom kanan hero: kotak pribadi untuk pemain yang login, contoh soal untuk yang lain
  const kanan = pemain ? renderKotakPemain(user, pemain) : demo ? renderHeroDemo(demo) : "";
  const lanjutKe = pemain?.terakhir ?? { ke: "GERBANG", nama: "Penjaga Gerbang" };
  return MainLayout({
    title: "Logos LAB — Edukasi Alkitab dan Berpikir Kritis",
    children: `
      <div>
        <!-- ========== HEADER ========== -->
        <header class="header bg-white/90 backdrop-blur-md border-b border-primary-soft sticky top-0 z-50 transition-all">
          <div class="container mx-auto p-2 text-sm.5 text-sm rounded-lg flex justify-between items-center">
            <a href="/" class="flex items-center gap-3">
              <img src="/public/assets/logo.png" alt="Logos LAB Logo" class="h-10 w-10">
              <span class="font-black text-2xl text-primary tracking-tight">Logos LAB</span>
            </a>
            <nav class="flex items-center">
              ${user ? `
                <div x-data="{ openProfile: false }" class="relative">
                  <button @click="openProfile = !openProfile" @click.away="openProfile = false" class="flex items-center justify-center h-10 w-10 rounded-full border border-slate-200 shadow-inner group transition-transform hover:scale-105 bg-gradient-to-br from-primary to-blue-600 text-white font-black overflow-hidden ring-2 ring-white hover:ring-highlight">
                    ${user.avatarUrl || user.profilePicture ? `<img src="${escapeHtml(user.avatarUrl || user.profilePicture)}" alt="${escapeHtml(user.name || user.username)}" class="w-full h-full object-cover">` : escapeHtml((user.name || user.username).charAt(0).toUpperCase())}
                  </button>

                  <div x-show="openProfile" style="display:none;" 
                       x-transition:enter="transition ease-out duration-200"
                       x-transition:enter-start="opacity-0 scale-95"
                       x-transition:enter-end="opacity-100 scale-100"
                       class="absolute right-0 mt-3 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    
                    <div class="p-3">
                      <div class="bg-slate-50 p-3 rounded-xl flex items-center gap-3">
                        <div class="w-12 h-12 rounded-full bg-primary text-white font-bold flex items-center justify-center text-lg shadow-sm shrink-0 overflow-hidden">
                          ${user.avatarUrl || user.profilePicture ? `<img src="${escapeHtml(user.avatarUrl || user.profilePicture)}" alt="${escapeHtml(user.name || user.username)}" class="w-full h-full object-cover">` : escapeHtml((user.name || user.username).charAt(0).toUpperCase())}
                        </div>
                        <div class="flex flex-col overflow-hidden">
                          <span class="font-bold text-slate-800 text-sm truncate">${escapeHtml(user.name || user.username)}</span>
                          ${user.email ? `<span class="text-slate-500 text-xs truncate">${escapeHtml(user.email)}</span>` : ""}
                          <span class="text-[9px] font-black text-accent mt-1 tracking-widest uppercase">${escapeHtml(roleLabel(user.role))}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div class="border-t border-slate-100 my-1"></div>
                    
                    <div class="p-2 space-y-1">
                      <a href="${getDashboardPath(user.role)}" class="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:text-primary hover:bg-slate-50 rounded-lg transition-colors font-medium">
                        <i class="bi bi-grid-1x2 text-lg"></i> Dashboard Utama
                      </a>
                      <a href="/profile" class="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:text-primary hover:bg-slate-50 rounded-lg transition-colors font-medium">
                        <i class="bi bi-person-gear text-lg"></i> Pengaturan Profil
                      </a>
                    </div>
                    
                    <div class="border-t border-slate-100 my-1"></div>
                    
                    <div class="p-2">
                      <a href="/api/auth/logout" class="flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors font-bold">
                        <i class="bi bi-box-arrow-right text-lg"></i> Keluar
                      </a>
                    </div>
                  </div>
                </div>
              ` : `
                <button id="btn-login-trigger" class="bg-accent hover:bg-accent-hover text-white border-0 font-[inherit] cursor-pointer px-4 py-2 text-sm rounded-full font-bold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
                  Masuk / Daftar
                </button>
              `}
            </nav>
          </div>
        </header>

        <!-- ========== HERO: ajakan bermain untuk mahasiswa ========== -->
        <section class="relative latar-sorot text-white py-20 lg:py-28 overflow-hidden">
          <i class="bi bi-patch-question-fill absolute -left-10 top-10 text-[12rem] text-white opacity-5"></i>
          <i class="bi bi-signpost-split-fill absolute -right-10 bottom-0 text-[14rem] text-white opacity-5"></i>
          <!-- Ada contoh soal: dua kolom di desktop (ajakan kiri, soal kanan); di HP soal tampil di bawah tombol -->
          <div class="container mx-auto px-6 relative z-10 grid gap-12 ${kanan ? "lg:grid-cols-2 lg:items-center" : ""}">
          <div class="flex flex-col items-center text-center ${kanan ? "lg:items-start lg:text-left" : ""}">
            ${Menorah("w-14 h-14 mb-4")}
            <div class="inline-flex items-center gap-2 bg-white/15 px-4 py-1.5 rounded-full text-sm font-semibold mb-6 border border-white/25">
              <i class="bi bi-controller text-highlight"></i> Game edukasi Alkitab untuk mahasiswa
            </div>
            <h1 class="text-4xl md:text-5xl font-black leading-tight mb-5">
              Uji pemahaman Alkitabmu<br><span class="text-highlight">sambil bermain</span>
            </h1>
            <p class="text-lg md:text-xl text-white/80 max-w-2xl mb-8 leading-relaxed">
              ${user
                ? `Selamat datang kembali, ${escapeHtml(user.name)}! Lanjutkan petualanganmu di Logos World dan kejar streak terbaikmu hari ini.`
                : "Jelajahi Logos World, Yerusalem 3D zaman Alkitab: jawab Quiz di gerbang kota, lengkapi ayat di Tembok Nehemia, berdiskusi dengan ahli Taurat, lalu tantang temanmu duel."}
            </p>
            <div class="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              ${user
                ? (user.role === "USER"
                  ? `<a href="/kota?ke=${lanjutKe.ke}" class="bg-accent hover:bg-accent-hover text-white px-8 py-4 rounded-full font-black text-lg shadow-xl transition-all flex items-center justify-center gap-2"><i class="bi bi-play-fill"></i> ${pemain?.terakhir ? "Lanjutkan di" : "Mulai di"} ${escapeHtml(lanjutKe.nama)}</a>
                     <a href="${getDashboardPath(user.role)}" class="bg-white/10 hover:bg-white/20 border-2 border-white/40 text-white px-8 py-4 rounded-full font-bold text-lg transition-all flex items-center justify-center gap-2"><i class="bi bi-bar-chart-fill"></i> Lihat Progres</a>`
                  : `<a href="${getDashboardPath(user.role)}" class="bg-accent hover:bg-accent-hover text-white px-8 py-4 rounded-full font-black text-lg shadow-xl transition-all flex items-center justify-center gap-2"><i class="bi bi-grid-1x2-fill"></i> Buka Dashboard</a>`)
                : `<a href="/kota" class="bg-accent hover:bg-accent-hover text-white px-8 py-4 rounded-full font-black text-lg shadow-xl transition-all flex items-center justify-center gap-2"><i class="bi bi-buildings"></i> Masuk Logos World</a>
                   <button type="button" onclick="document.getElementById('btn-login-trigger').click()" class="bg-white/10 hover:bg-white/20 border-2 border-white/40 text-white px-8 py-4 rounded-full font-bold text-lg transition-all">Daftar Gratis</button>`}
            </div>
            ${user ? "" : `<p class="mt-4 text-sm text-white/70"><i class="bi bi-check-circle-fill text-highlight"></i> Gratis: jelajahi kota tanpa daftar, lalu masuk akun untuk bermain dan mengumpulkan XP</p>`}
            <div class="mt-10 flex flex-wrap justify-center ${kanan ? "lg:justify-start" : ""} gap-2 text-xs font-bold">
              ${Object.entries(GAME_TYPE_LABELS).map(([type, label]) => `<span class="bg-white/10 border border-white/20 px-3 py-1.5 rounded-full flex items-center gap-1"><i class="bi ${coverOf(type).icon} text-highlight"></i> ${label}</span>`).join("")}
            </div>
          </div>
          ${kanan}
          </div>
        </section>

        <!-- ========== GAMBAR LOGOS WORLD ========== -->
        <section class="bg-white pt-16">
          <div class="container mx-auto px-6">
            <div class="text-center mb-8 max-w-3xl mx-auto">
              <h2 class="text-3xl md:text-4xl font-black text-primary mb-2">Begini Logos World</h2>
              <div class="flex justify-center mb-3">${GarisHias("w-48 h-4")}</div>
              <p class="text-slate-500 text-lg">Berjalan dengan tokohmu di Yerusalem zaman Alkitab, bertemu pemain lain, lalu masuk ke gedung untuk menjawab soal.</p>
            </div>
            <a href="/kota" class="block relative max-w-5xl mx-auto rounded-3xl overflow-hidden shadow-2xl group" aria-label="Masuk Logos World">
              <img src="/public/images/kota-logos.jpg" width="1280" height="640" loading="lazy" alt="Pasar Kota di Logos World: sumur, kios pasar, pohon kurma, tokoh pemain, dan papan Arena Duel" class="block w-full h-auto group-hover:scale-[1.02] transition-transform duration-500">
              <span class="absolute inset-0 bg-gradient-to-t from-primary-dark/80 via-transparent to-transparent"></span>
              <span class="absolute inset-0 flex items-center justify-center">
                <span class="h-16 w-16 md:h-20 md:w-20 rounded-full bg-accent group-hover:bg-accent-hover text-white flex items-center justify-center text-4xl md:text-5xl shadow-2xl transition-colors"><i class="bi bi-play-fill"></i></span>
              </span>
              <span class="absolute bottom-3 left-3 right-3 md:bottom-6 md:left-6 flex flex-wrap gap-2 text-[11px] md:text-xs font-bold text-white">
                <span class="bg-white/15 backdrop-blur border border-white/25 px-3 py-1.5 rounded-full"><i class="bi bi-buildings text-highlight"></i> ${GEDUNG_KOTA.length} gedung permainan</span>
                <span class="bg-white/15 backdrop-blur border border-white/25 px-3 py-1.5 rounded-full"><i class="bi bi-people-fill text-highlight"></i> Bersama pemain lain</span>
                <span class="bg-white/15 backdrop-blur border border-white/25 px-3 py-1.5 rounded-full"><i class="bi bi-phone text-highlight"></i> Bisa di HP</span>
              </span>
            </a>
          </div>
        </section>

${pemain ? "" : `        <!-- ========== CARA BERMAIN (disembunyikan untuk pemain yang sudah login) ========== -->
        <section class="py-16 bg-white">
          <div class="container mx-auto px-6">
            <h2 class="text-3xl font-black text-primary text-center mb-2">Cara bermain</h2>
            <div class="flex justify-center mb-10">${GarisHias("w-48 h-4")}</div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              ${[
                ["bi-buildings", "1. Masuk Logos World", "Jelajahi Yerusalem 3D dan datangi gedung permainan: gerbang kota, Tembok Nehemia, serambi Bait Allah, dan lainnya."],
                ["bi-stopwatch-fill", "2. Jawab dan pelajari", "Pilih tema atau tingkat soal. Setiap jawaban langsung dibahas, jadi kamu belajar dari yang salah."],
                ["bi-trophy-fill", "3. Kumpulkan XP", "Dapatkan cap gerbang, bangun tembok bersama, tulis refleksi, dan tantang temanmu di Arena Duel."],
              ].map(([icon, title, text]) => `
              <div class="bg-page rounded-2xl p-6 border border-primary-soft">
                <div class="h-12 w-12 rounded-xl bg-highlight text-primary flex items-center justify-center text-2xl mb-4"><i class="bi ${icon}"></i></div>
                <h3 class="font-black text-primary text-lg mb-2">${title}</h3>
                <p class="text-slate-600 text-sm leading-relaxed">${text}</p>
              </div>`).join("")}
            </div>
          </div>
        </section>`}

        <!-- ========== GAME PILIHAN ========== -->
        <section id="showcase" class="py-20 bg-page">
          <div class="container mx-auto px-6">
            <div class="text-center mb-12">
              <h2 class="text-3xl md:text-4xl font-black text-primary mb-2">Gedung permainan di Logos World</h2>
              <div class="flex justify-center mb-3">${GarisHias("w-48 h-4")}</div>
              <p class="text-slate-500 text-lg">Soal disusun tim dan diperiksa Pakar Teologi sebelum terbit</p>
            </div>
            <!-- flex + justify-center: kartu tampil di tengah -->
            <div class="flex flex-wrap justify-center gap-6">
              ${GEDUNG_KOTA.map(renderGedungCard).join("")}
            </div>
            <div class="mt-10 text-center">
              <a href="/kota" class="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-highlight px-8 py-4 rounded-full font-black uppercase tracking-widest text-sm shadow-lg transition-colors"><i class="bi bi-buildings"></i> Masuk Logos World</a>
            </div>
            ${user === null ? `
            <div class="mt-14 text-center bg-white p-8 rounded-2xl border border-primary-soft max-w-3xl mx-auto shadow-sm">
              <h3 class="text-xl font-black text-primary mb-2">Mau skor dan XP-mu tersimpan?</h3>
              <p class="text-slate-500 mb-5">Daftar gratis untuk bermain di gedung-gedung Logos World, mengumpulkan cap dan XP, berduel, dan menulis jurnal refleksi.</p>
              <button type="button" onclick="document.getElementById('btn-login-trigger').click()" class="bg-accent hover:bg-accent-hover text-white border-0 font-[inherit] cursor-pointer px-8 py-3 rounded-full font-bold shadow-lg transition-all">Daftar / Masuk</button>
            </div>` : ""}
          </div>
        </section>

${materials.length > 0 ? `        <!-- ========== MATERI TERBIT ========== -->
        <section class="py-20 bg-white" id="materi">
          <div class="container mx-auto px-6">
            <div class="text-center mb-12">
              <h2 class="text-3xl md:text-4xl font-black text-primary mb-2">Materi pembelajaran</h2>
              <div class="flex justify-center mb-3">${GarisHias("w-48 h-4")}</div>
              <p class="text-slate-500 text-lg">Bacaan pendamping untuk memperdalam pemahamanmu</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              ${materials.map(renderMaterialCard).join("")}
            </div>
          </div>
        </section>
` : ""}
        <!-- ========== PENJAMINAN MUTU SECTION ========== -->
        <section class="py-24 bg-white relative overflow-hidden">
          <div class="container mx-auto px-6 relative z-10">
            <div class="flex flex-col lg:flex-row items-center gap-16">
              <div class="lg:w-1/2">
                <h2 class="text-4xl font-black text-primary mb-6 leading-tight">Setiap konten diperiksa sebelum kamu mainkan</h2>
                <p class="text-slate-600 text-lg leading-relaxed mb-8">
                  Setiap konten di Logos LAB tidak diterbitkan sembarangan. Kami menerapkan sistem penjaminan mutu teologis berlapis untuk memastikan kebenaran, akurasi, dan relevansi.
                </p>
                <div class="flex flex-col gap-6">
                  <div class="flex gap-4 items-start">
                    <div class="bg-primary-soft text-primary p-3 rounded-2xl"><i class="bi bi-pencil-square text-2xl"></i></div>
                    <div>
                      <h4 class="font-bold text-slate-800 text-lg">Kreator (Pembuat Soal/Materi)</h4>
                      <p class="text-slate-500 text-sm mt-1">Merancang soal interaktif dan konten edukasi dengan bantuan AI dan import Excel.</p>
                    </div>
                  </div>
                  <div class="flex gap-4 items-start">
                    <div class="bg-highlight-soft text-primary p-3 rounded-2xl"><i class="bi bi-shield-check text-2xl"></i></div>
                    <div>
                      <h4 class="font-bold text-slate-800 text-lg">Pakar (Reviewer Teologi)</h4>
                      <p class="text-slate-500 text-sm mt-1">Menguji coba dan mengaudit setiap materi untuk memastikan tidak ada kesesatan pemahaman.</p>
                    </div>
                  </div>
                  <div class="flex gap-4 items-start">
                    <div class="bg-accent-soft text-accent-hover p-3 rounded-2xl"><i class="bi bi-check2-all text-2xl"></i></div>
                    <div>
                      <h4 class="font-bold text-slate-800 text-lg">Ketua Tim (Admin)</h4>
                      <p class="text-slate-500 text-sm mt-1">Melakukan validasi final dan menerbitkan konten untuk dapat dinikmati publik secara gratis.</p>
                    </div>
                  </div>
                </div>
              </div>
              <div class="lg:w-1/2 relative">
                <div class="absolute inset-0 bg-gradient-to-tr from-primary-soft to-highlight-soft rounded-[3rem] transform rotate-3"></div>
                <div class="bg-white p-5 rounded-[3rem] shadow-xl relative border border-primary-soft">
                  <div class="flex justify-between items-center mb-8 border-b border-slate-100 pb-6">
                    <span class="text-xs font-black uppercase text-slate-400 tracking-widest">Alur terbit konten</span>
                    <span class="bg-green-100 text-green-700 text-xs font-bold px-3 py-1 rounded-full">Terjaga</span>
                  </div>
                  <div class="flex flex-col gap-4">
                    <div class="bg-slate-50 p-4 rounded-2xl flex justify-between items-center">
                      <span class="font-bold text-slate-700">1. Ditulis kreator</span>
                      <i class="bi bi-arrow-right text-slate-300"></i>
                    </div>
                    <div class="bg-primary-soft border border-primary/10 p-4 rounded-2xl flex justify-between items-center shadow-sm">
                      <span class="font-bold text-primary">2. Diperiksa Pakar</span>
                      <span class="animate-pulse bg-accent w-2 h-2 rounded-full"></span>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-2xl flex justify-between items-center opacity-70">
                      <span class="font-bold text-slate-700">3. Disetujui Ketua</span>
                      <i class="bi bi-lock text-slate-300"></i>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-2xl flex justify-between items-center opacity-70">
                      <span class="font-bold text-slate-700">4. Terbit untukmu</span>
                      <i class="bi bi-globe text-slate-300"></i>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>


        <!-- ========== AYAT DAN ANGKA ========== -->
        <section class="latar-sorot latar-sorot--balik text-white py-16 lg:py-20">
          <div class="container mx-auto px-6 text-center">
            <h2 class="text-xs font-black uppercase tracking-widest text-white/70 mb-4">Membangun generasi berakal budi</h2>
            <p class="text-2xl md:text-3xl font-black leading-snug max-w-3xl mx-auto"><i class="bi bi-quote text-highlight"></i> Tetapi ujilah segala sesuatu dan peganglah yang baik.</p>
            <p class="mt-3 flex items-center justify-center gap-2 text-highlight font-bold uppercase tracking-widest text-sm">${RantingZaitun("w-16 h-6 hidden sm:block")}1 Tesalonika 5:21${RantingZaitun("w-16 h-6 hidden sm:block", true)}</p>
            ${stats.players >= STATISTIK_MIN_PEMAIN ? `
            <div class="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
              ${renderAngka("bi-people-fill", stats.players, "Pemain terdaftar")}
              ${renderAngka("bi-controller", stats.plays, "Permainan selesai")}
              ${renderAngka("bi-collection-fill", stats.soalBank, "Soal di Bank Soal")}
              ${renderAngka("bi-patch-check-fill", stats.paketTerbit, "Paket soal terbit")}
            </div>` : ""}
          </div>
        </section>

        <!-- ========== AJAKAN PENUTUP: isi berbeda untuk tamu, pemain, dan akun tim ========== -->
        <section class="bg-white py-16 lg:py-20">
          <div class="container mx-auto px-6">
            <div class="relative overflow-hidden max-w-4xl mx-auto bg-highlight text-primary rounded-3xl shadow-xl px-6 py-12 md:px-12 text-center">
              <i class="bi bi-buildings absolute -left-8 -bottom-10 text-[10rem] opacity-10"></i>
              <i class="bi bi-trophy-fill absolute -right-6 -top-8 text-[9rem] opacity-10"></i>
              <div class="relative">
                ${pemain ? `
                <h2 class="text-3xl md:text-4xl font-black leading-tight mb-3">${pemain.misiTotal > pemain.misiSelesai ? `Misi hari ini tinggal ${pemain.misiTotal - pemain.misiSelesai} lagi` : "Semua misi hari ini selesai!"}</h2>
                <p class="text-primary/80 text-lg max-w-2xl mx-auto mb-8">${pemain.misiTotal > pemain.misiSelesai ? "Selesaikan di Logos World untuk menambah XP dan menjaga streak-mu." : "Hebat! Tetap bermain untuk menambah XP, atau tantang temanmu di Arena Duel."}</p>
                <div class="flex flex-col sm:flex-row justify-center gap-3">
                  <a href="/kota?ke=${lanjutKe.ke}" class="bg-accent hover:bg-accent-hover text-white px-8 py-4 rounded-full font-black text-lg shadow-lg transition-colors flex items-center justify-center gap-2"><i class="bi bi-play-fill"></i> ${pemain.terakhir ? "Lanjutkan di" : "Mulai di"} ${escapeHtml(lanjutKe.nama)}</a>
                  <a href="/kota?duel=baru" class="bg-primary hover:bg-primary-dark text-white px-8 py-4 rounded-full font-bold text-lg transition-colors flex items-center justify-center gap-2"><i class="bi bi-lightning-charge-fill text-highlight"></i> Tantang Teman</a>
                </div>` : user ? `
                <h2 class="text-3xl md:text-4xl font-black leading-tight mb-3">Terima kasih sudah ikut menyusun konten</h2>
                <p class="text-primary/80 text-lg max-w-2xl mx-auto mb-8">Setiap paket yang terbit langsung dimainkan mahasiswa di gedung-gedung Logos World.</p>
                <div class="flex flex-col sm:flex-row justify-center gap-3">
                  <a href="${getDashboardPath(user.role)}" class="bg-accent hover:bg-accent-hover text-white px-8 py-4 rounded-full font-black text-lg shadow-lg transition-colors flex items-center justify-center gap-2"><i class="bi bi-grid-1x2-fill"></i> Buka Dashboard</a>
                  <a href="/kota" class="bg-primary hover:bg-primary-dark text-white px-8 py-4 rounded-full font-bold text-lg transition-colors flex items-center justify-center gap-2"><i class="bi bi-buildings text-highlight"></i> Lihat Logos World</a>
                </div>` : `
                <h2 class="text-3xl md:text-4xl font-black leading-tight mb-3">Siap menjelajah Logos World?</h2>
                <p class="text-primary/80 text-lg max-w-2xl mx-auto mb-8">Masuk kota sekarang tanpa daftar, atau buat akun gratis supaya XP, cap gerbang, dan streak-mu tersimpan.</p>
                <div class="flex flex-col sm:flex-row justify-center gap-3">
                  <a href="/kota" class="bg-accent hover:bg-accent-hover text-white px-8 py-4 rounded-full font-black text-lg shadow-lg transition-colors flex items-center justify-center gap-2"><i class="bi bi-buildings"></i> Masuk Logos World</a>
                  <button type="button" onclick="document.getElementById('btn-login-trigger').click()" class="bg-primary hover:bg-primary-dark text-white border-0 font-[inherit] cursor-pointer px-8 py-4 rounded-full font-bold text-lg transition-colors flex items-center justify-center gap-2"><i class="bi bi-person-plus-fill text-highlight"></i> Daftar Gratis</button>
                </div>`}
              </div>
            </div>
          </div>
        </section>

        <!-- ========== FOOTER ========== -->
        <footer class="bg-primary-dark text-blue-200/70 pt-12 pb-8">
          <div class="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6 text-center md:text-left">
            <div class="flex items-center gap-3">
              <img src="/public/assets/logo.png" alt="Logos LAB Logo" class="h-10 w-10 bg-white rounded-lg p-1">
              <div>
                <span class="block font-bold text-white text-xl leading-tight">Logos LAB</span>
                <span class="block text-xs">Pengetahuan Alkitab &amp; Berpikir Kritis</span>
              </div>
            </div>
            <nav class="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold" aria-label="Tautan bawah">
              <a href="/kota" class="hover:text-white transition-colors"><i class="bi bi-buildings"></i> Logos World</a>
              ${materials.length > 0 ? `<a href="#materi" class="hover:text-white transition-colors"><i class="bi bi-book-half"></i> Materi</a>` : ""}
              ${user
                ? `<a href="${getDashboardPath(user.role)}" class="hover:text-white transition-colors"><i class="bi bi-grid-1x2-fill"></i> Dashboard</a>`
                : `<button type="button" onclick="document.getElementById('btn-login-trigger').click()" class="bg-transparent border-0 p-0 font-[inherit] text-sm font-semibold text-blue-200/70 hover:text-white transition-colors cursor-pointer"><i class="bi bi-box-arrow-in-right"></i> Masuk / Daftar</button>`}
            </nav>
          </div>
          <p class="container mx-auto px-6 mt-8 pt-6 border-t border-solid border-0 border-t-white/10 text-xs text-center">© 2026 Logos LAB · Faith Meets Technology · <a href="/privasi" class="underline hover:text-white">Kebijakan Privasi</a></p>
        </footer>

        <!-- ========== UNIFIED AUTH MODAL ========== -->
        <div class="auth-modal" id="auth-modal">
          <div class="auth-container" id="auth-container">
            <button class="close-auth" id="auth-modal-close">&times;</button>
            
            <div class="form-container sign-up-container">
              <form action="#" id="signup-form">
                <h2>Buat Akun</h2>
                <div class="social-container">
                  <a href="/api/auth/google" class="social"><img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" width="20"></a>
                </div>
                <span class="catatan-google">Daftar dengan Google berarti menyetujui <a href="/privasi" target="_blank" rel="noopener">Kebijakan Privasi</a>.</span>
                <span>atau gunakan email untuk registrasi</span>
                <input type="text" name="name" placeholder="Nama Lengkap" required />
                <input type="email" name="email" placeholder="Email" required />
                <input type="password" name="password" placeholder="Password (minimal 8 karakter)" required autocomplete="new-password" />
                <input type="password" name="password_confirm" placeholder="Konfirmasi Password" required />
                <label class="setuju-privasi"><input type="checkbox" name="setuju_privasi" value="1" required> <span>Saya menyetujui <a href="/privasi" target="_blank" rel="noopener">Kebijakan Privasi</a> Logos LAB.</span></label>
                <div id="signup-error" class="form-error" style="display: none; color: red; font-size: 12px; margin-top: 5px;"></div>
                <div id="signup-success" class="form-success" style="display: none; color: green; font-size: 12px; margin-top: 5px;"></div>
                <button type="submit" class="primary-btn" id="signup-submit-btn">Daftar</button>
              </form>
            </div>
            
            <div class="form-container sign-in-container">
              <form action="#" id="login-form">
                <h2>Masuk</h2>
                <div class="social-container">
                  <a href="/api/auth/google" class="social"><img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" width="20"></a>
                </div>
                <span>atau gunakan akun email Anda</span>
                <input type="text" name="username" placeholder="Email/Username" required />
                <input type="password" name="password" placeholder="Password" required />
                <a href="/lupa-password">Lupa password?</a>
                <div id="login-success" class="form-success" style="display: none; color: green; font-size: 12px; margin-bottom: 5px;"></div>
                <div id="login-error" class="form-error" style="display: none; color: red; font-size: 12px; margin-bottom: 5px;"></div>
                <button type="button" id="kirim-ulang-verifikasi" class="tautan-kirim-ulang" style="display: none;">Kirim ulang email verifikasi</button>
                <button type="submit" class="primary-btn" id="login-submit-btn">Masuk</button>
              </form>
            </div>
            
            <div class="overlay-container">
              <div class="overlay">
                <div class="overlay-panel overlay-left">
                  <h2>Selamat Datang Kembali!</h2>
                  <p>Untuk tetap terhubung dengan kami, silakan login dengan info personal Anda</p>
                  <button class="ghost-btn" id="signIn">Masuk</button>
                </div>
                <div class="overlay-panel overlay-right">
                  <h2>Halo, Teman!</h2>
                  <p>Daftarkan data personal Anda dan mulai perjalanan bersama Logos LAB</p>
                  <button class="ghost-btn" id="signUp">Daftar</button>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    `
  });
};

function getDashboardPath(role: string) {
  if (role === 'KETUA_TIM') return '/dashboard/ketua';
  if (role === 'PEMBUAT_GAME' || role === 'PEMBUAT_MATERI') return '/dashboard/pembuat';
  if (role === 'PAKAR') return '/dashboard/pakar';
  return '/dashboard/member';
}

