import { MasukanDialog } from "../components/MasukanDialog";
import { GradasiEmas, Menorah, GarisHias } from "../components/OrnamenAlkitab";
import { FAVICON_TAGS, escapeHtml } from "../../utils/html";
import { CHAT_QUICK, CHAT_MAX_LENGTH, REPORT_REASONS } from "../../utils/chat";
import type { PaketDesa } from "../../utils/paketKota";
import { appUtcOffset } from "../../utils/timezone";

// Satu gedung di Logos World = satu proyek yang sudah terbit
// progress: kemajuan pemain yang login (game: level lulus/total; materi: selesai 0/1 dan persen baca); null untuk tamu
export type KotaProgress = { done: number; total: number; percent: number };
export type KotaPlace = { id: number; title: string; kind: string; progress: KotaProgress | null; levels?: number };

// Halaman Logos World: dunia 3D (Three.js dari CDN) untuk menjelajah dan masuk ke game/materi yang terbit.
// Logika dunia ada di /public/js/kota-logos.js; halaman ini hanya menyiapkan tampilan layar (HUD) dan data.
// kota = kunci kota sekitar (betania, betfage, betlehem, emaus, yerikho) atau kosong untuk Yerusalem; kotaName = nama tampilannya
export function KotaLogosPage({ places, playerName, loggedIn, panduanSelesai = false, kota = null, kotaName = "Yerusalem", desaPaket = null }: { places: KotaPlace[]; playerName: string; loggedIn: boolean; panduanSelesai?: boolean; kota?: string | null; kotaName?: string; desaPaket?: PaketDesa | null }) {
  // JSON disisipkan di <script type="application/json">; "<" di-escape supaya judul tidak bisa menutup tag script
  // waktuServer: jam server saat halaman dibuat dan selisih zona aplikasi dari UTC (bawaan WITA, APP_TIME_ZONE;
  // sama dengan misi harian), supaya waktu dan cuaca langit sama untuk semua pemain apa pun jam perangkatnya
  const [jamZona, menitZona] = appUtcOffset().split(":").map(Number);
  const waktuServer = { ms: Date.now(), offsetMenit: Math.sign(jamZona!) * (Math.abs(jamZona!) * 60 + (menitZona || 0)) || (menitZona || 0) };
  const dataJson = JSON.stringify({ places, playerName, loggedIn, panduanSelesai, kota, desaPaket, waktuServer, chatQuick: CHAT_QUICK, reportReasons: REPORT_REASONS }).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">${FAVICON_TAGS}
  <title>${kota ? escapeHtml(kotaName) + " - " : ""}Logos World - Logos Lab</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="/public/js/tailwind-config.js?v=3"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Poppins:wght@600;700;800;900&display=swap">
  <script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>
  <style>
    html, body { overscroll-behavior: none; }
    .font-heading { font-family: Poppins, Inter, sans-serif; }
    .kota-touch { display: none; }
    @media (pointer: coarse) { .kota-touch { display: flex; } .kota-keys { display: none; } }
    /* HP mendatar (layar pendek): joystick dan tombol lompat dikecilkan supaya tidak menutupi dunia */
    @media (pointer: coarse) and (max-height: 500px) {
      #kota-joy { width: 6.5rem; height: 6.5rem; bottom: 0.75rem; }
      #kota-knob { width: 2.75rem; height: 2.75rem; }
      #kota-jump { width: 4rem; height: 4rem; bottom: 1rem; }
      #kota-enter { bottom: 1rem; max-width: 20rem; }
      #kota-progress { display: none; }
      #kota-chat { top: 0.5rem; }
      #kota-chat-log { max-height: 4.5rem; }
    }
    button, a { touch-action: manipulation; }
    /* Peta kecil: kanan bawah di layar dengan mouse; kiri atas (di bawah pil kemajuan) di HP, supaya tidak menutupi joystick dan tombol Lompat */
    .kota-mini { right: 0.75rem; bottom: 0.75rem; width: 11rem; height: 11rem; }
    @media (pointer: coarse) { .kota-mini { right: auto; bottom: auto; left: 0.75rem; top: calc(max(0.75rem, env(safe-area-inset-top)) + 8.5rem); width: 6.5rem; height: 6.5rem; } }
    /* Saat bermain Gulungan Rusak di HP, peta kecil disembunyikan supaya daftar kata terlihat */
    @media (pointer: coarse) { body.lantai-on .kota-mini { display: none; } }
    @media (pointer: coarse) and (max-height: 500px) { .kota-mini { top: calc(max(0.75rem, env(safe-area-inset-top)) + 3rem); width: 5.25rem; height: 5.25rem; } }
  </style>
</head>
<body class="bg-primary-dark font-sans antialiased h-[100dvh] overflow-hidden text-white select-none">
  ${GradasiEmas()}
  <script type="application/json" id="kota-data">${dataJson}</script>
  <div id="kota-stage" class="fixed inset-0"></div>

  <!-- Bar atas: keluar, nama wilayah, daftar gedung, kualitas grafik -->
  <div class="fixed top-0 inset-x-0 p-3 flex items-start gap-2 pointer-events-none" style="padding-top: max(0.75rem, env(safe-area-inset-top))">
    <a href="/" aria-label="Keluar dari Logos World" class="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-primary-dark/80 backdrop-blur px-3 py-2 text-sm font-bold hover:bg-primary-dark">
      <i class="bi bi-box-arrow-left"></i><span class="hidden sm:inline">Keluar</span>
    </a>
    <button type="button" id="kota-panduan-open" aria-label="Panduan bermain" aria-controls="kota-panduan" class="pointer-events-auto inline-flex items-center justify-center w-9 h-9 rounded-xl bg-primary-dark/80 backdrop-blur text-sm font-bold hover:bg-primary-dark">
      <i class="bi bi-question-lg"></i>
    </button>
    <button type="button" data-masukan-open aria-label="Kirim masukan atau lapor bug" class="pointer-events-auto inline-flex items-center justify-center w-9 h-9 rounded-xl bg-primary-dark/80 backdrop-blur text-sm font-bold hover:bg-primary-dark">
      <i class="bi bi-megaphone-fill"></i>
    </button>
    <div class="flex-1 min-w-0 flex flex-col items-center">
      <div class="max-w-full rounded-xl bg-primary-dark/80 backdrop-blur px-3 sm:px-4 py-2 text-center">
        <div class="text-[10px] font-black uppercase tracking-[0.12em] sm:tracking-[0.2em] text-highlight whitespace-nowrap">Logos World</div>
        <div id="kota-region" class="font-heading font-extrabold text-sm sm:text-base leading-tight whitespace-nowrap truncate">Alun-alun Kota</div>
      </div>
      ${loggedIn ? `
      <div id="kota-progress" class="hidden mt-1.5 mx-auto w-40 sm:w-48 rounded-full bg-primary-dark/80 backdrop-blur px-3 py-1.5" aria-live="polite">
        <div class="flex items-center justify-between text-[11px] font-bold"><span><i class="bi bi-star-fill text-highlight"></i> Gedung selesai</span><span id="kota-progress-text"></span></div>
        <div class="mt-1 h-1.5 rounded-full bg-white/15 overflow-hidden"><div id="kota-progress-bar" class="h-full bg-highlight rounded-full" style="width:0%"></div></div>
      </div>` : `
      <a id="kota-progress" href="/?auth=masuk&kembali=%2Fkota" class="pointer-events-auto mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary-dark/80 backdrop-blur px-3 py-1.5 text-[11px] font-bold hover:bg-primary-dark"><i class="bi bi-person-circle text-highlight"></i> <span class="sm:hidden whitespace-nowrap">Masuk agar tercatat</span><span class="hidden sm:inline">Masuk agar kemajuanmu tercatat dan terlihat pemain lain</span></a>`}
      <button type="button" id="kota-acara" aria-expanded="false" aria-controls="kota-acara-panel" class="hidden pointer-events-auto mt-1.5 max-w-full inline-flex items-center gap-1.5 rounded-full bg-accent hover:bg-accent-hover px-3 py-1 text-[11px] font-bold shadow-lg">
        <i class="bi bi-calendar-event-fill"></i><span id="kota-acara-text" class="truncate"></span>
      </button>
      <div id="kota-online" class="hidden mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-success/90 px-3 py-1 text-[11px] font-bold whitespace-nowrap" aria-live="polite">
        <span class="w-2 h-2 rounded-full bg-white animate-pulse motion-reduce:animate-none"></span><span id="kota-online-text"></span>
      </div>
    </div>
    <div class="pointer-events-auto flex flex-col items-end sm:flex-row gap-2">
      <button type="button" id="kota-koleksi-open" aria-label="Koleksi Gulungan" aria-expanded="false" aria-controls="kota-koleksi" class="relative inline-flex items-center gap-1.5 rounded-xl bg-primary-dark/80 backdrop-blur hover:bg-primary-dark px-3 py-2 text-sm font-bold">
        <i class="bi bi-journal-bookmark-fill text-highlight"></i><span class="hidden sm:inline">Koleksi</span>
        <span id="kota-koleksi-badge" class="hidden absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-highlight text-primary text-[10px] font-black leading-5 text-center"></span>
      </button>
      <button type="button" id="kota-missions-open" aria-label="Misi harian" aria-expanded="false" aria-controls="kota-missions" class="relative inline-flex items-center gap-1.5 rounded-xl bg-primary-dark/80 backdrop-blur hover:bg-primary-dark px-3 py-2 text-sm font-bold">
        <i class="bi bi-bullseye text-highlight"></i><span class="hidden sm:inline">Misi</span>
        <span id="kota-missions-badge" class="hidden absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-success text-[10px] font-black leading-5 text-center"></span>
      </button>
      <button type="button" id="kota-chat-open" aria-label="Obrolan" aria-expanded="false" aria-controls="kota-chat" class="relative inline-flex items-center gap-1.5 rounded-xl bg-primary-dark/80 backdrop-blur hover:bg-primary-dark px-3 py-2 text-sm font-bold">
        <i class="bi bi-chat-dots-fill text-highlight"></i><span class="hidden sm:inline">Obrolan</span>
        <span id="kota-chat-badge" class="hidden absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-accent text-[10px] font-black leading-5 text-center"></span>
      </button>
      <button type="button" id="kota-list-open" aria-label="Daftar Gedung" class="inline-flex items-center gap-1.5 rounded-xl bg-accent hover:bg-accent-hover px-3 py-2 text-sm font-bold">
        <i class="bi bi-list-ul"></i><span class="hidden sm:inline">Daftar Gedung</span>
      </button>
      <button type="button" id="kota-langit" class="inline-flex items-center gap-1.5 rounded-xl bg-primary-dark/80 backdrop-blur px-3 py-2 text-xs font-bold hover:bg-primary-dark" aria-label="Langit: waktu dan cuaca">
        <i id="kota-langit-icon" class="bi bi-sun text-highlight"></i><span id="kota-langit-text" class="hidden lg:inline">Langit</span>
      </button>
      <button type="button" id="kota-quality" class="rounded-xl bg-primary-dark/80 backdrop-blur px-3 py-2 text-xs font-bold hover:bg-primary-dark">Grafik</button>
    </div>
  </div>

  <!-- Keterangan langit (waktu dan cuaca otomatis dari jam server, kota-cuaca.js) dan tombol suara suasana -->
  <section id="kota-langit-panel" class="hidden fixed z-10 left-3 right-3 top-56 sm:left-auto sm:right-3 sm:top-16 sm:w-80 rounded-2xl bg-primary-dark/90 backdrop-blur border border-white/10 shadow-2xl p-4 text-white" aria-labelledby="kota-langit-title">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2 id="kota-langit-title" class="font-black"><i class="bi bi-cloud-sun-fill text-highlight"></i> Langit</h2>
        <p id="kota-langit-now" class="text-[11px] font-bold text-highlight"></p>
      </div>
      <button type="button" id="kota-langit-close" class="h-8 w-8 shrink-0 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup pilihan langit"><i class="bi bi-x-lg"></i></button>
    </div>
    <p class="mt-3 mb-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-highlight">Suara suasana</p>
    <button type="button" id="kota-suara-toggle" class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold bg-white/10 text-white">Suara</button>
    <p class="mt-3 text-[11px] leading-snug text-white/60">Waktu mengikuti jam server (WITA), dan cuaca berganti sendiri setiap 20 menit, sama untuk semua pemain. Suara: hujan, angin, guntur, burung, dan jangkrik.</p>
  </section>

  <!-- Obrolan kota: semua pengunjung membaca, hanya pemain yang login bisa menulis -->
  <section id="kota-chat" class="hidden fixed z-10 left-3 right-3 top-36 sm:left-auto sm:right-3 sm:top-16 sm:w-80 rounded-2xl bg-primary-dark/90 backdrop-blur border border-white/10 shadow-2xl" aria-labelledby="kota-chat-title">
    <div class="flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-white/10">
      <i class="bi bi-chat-dots-fill text-highlight"></i>
      <h2 id="kota-chat-title" class="flex-1 font-heading font-extrabold text-sm">Obrolan Kota</h2>
      <button type="button" id="kota-chat-close" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup obrolan"><i class="bi bi-x-lg text-xs"></i></button>
    </div>
    <div id="kota-chat-log" class="max-h-44 overflow-y-auto px-3 py-2 space-y-1 text-sm select-text" aria-live="polite">
      <p id="kota-chat-empty" class="text-xs text-white/60">Belum ada pesan. Sapa pemain lain!</p>
    </div>
    ${loggedIn ? `
    <div id="kota-chat-quick" class="flex gap-1.5 overflow-x-auto px-3 pb-2"></div>
    <form id="kota-chat-form" class="flex gap-2 px-3 pb-3">
      <label for="kota-chat-input" class="sr-only">Tulis pesan</label>
      <input id="kota-chat-input" maxlength="${CHAT_MAX_LENGTH}" autocomplete="off" enterkeyhint="send" placeholder="Tulis pesan…"
             class="flex-1 min-w-0 rounded-xl bg-white text-primary px-3 py-2 text-sm font-semibold placeholder:text-slate-400 disabled:opacity-60">
      <button type="submit" class="shrink-0 w-10 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50" aria-label="Kirim"><i class="bi bi-send-fill"></i></button>
    </form>
    <p id="kota-chat-muted" role="status" class="hidden px-3 pb-2 -mt-1 text-[11px] font-bold text-red-300"><i class="bi bi-mic-mute-fill"></i> <span id="kota-chat-muted-text"></span></p>` : `
    <a href="/?auth=masuk&kembali=%2Fkota" class="block px-3 pb-3 text-xs font-bold text-highlight hover:underline"><i class="bi bi-person-circle"></i> Masuk akun untuk ikut mengobrol</a>`}
    <p id="kota-chat-note" role="status" class="hidden px-3 pb-2 -mt-1 text-[11px] font-bold text-highlight"></p>
    <p id="kota-chat-hidden" class="hidden px-3 pb-1.5 text-[11px] text-white/60"><i class="bi bi-eye-slash"></i> <span id="kota-chat-hidden-text"></span> · <button type="button" id="kota-chat-unhide" class="font-bold text-highlight hover:underline">Tampilkan lagi</button></p>
    <p class="px-3 pb-2.5 text-[10px] text-white/50">Jaga sopan santun; kata kasar disaring otomatis. Tekan <i class="bi bi-three-dots"></i> pada pesan untuk melaporkan atau menyembunyikan pemain.</p>
  </section>

  <!-- Misi harian: tiga tugas yang sama untuk semua pemain, berganti setiap hari. Kemajuan dicatat server. -->
  <!-- Koleksi Gulungan: isi dibuat kota-koleksi.js dengan textContent -->
  <div id="kota-koleksi" class="hidden fixed inset-0 z-30 bg-black/50 flex items-start justify-center p-3 pt-20 sm:pt-16" role="dialog" aria-modal="true" aria-labelledby="kota-koleksi-title">
    <div class="relative w-full max-w-lg max-h-[82vh] overflow-y-auto rounded-2xl bg-primary-dark/95 backdrop-blur border border-white/10 shadow-2xl p-5 text-white">
      <button type="button" id="kota-koleksi-close" aria-label="Tutup koleksi" class="absolute top-3 right-3 w-8 h-8 rounded-lg hover:bg-white/10"><i class="bi bi-x-lg"></i></button>
      <h2 id="kota-koleksi-title" class="font-heading font-extrabold text-xl flex items-center gap-2"><i class="bi bi-journal-bookmark-fill text-highlight"></i> Koleksi Gulungan</h2>
      <p class="text-xs text-white/60 mt-1">Potongan gulungan tersebar di Yerusalem dan kota-kota sekitarnya. Dekati gulungan yang berkilau untuk mengambilnya.</p>
      <div id="kota-koleksi-body" class="mt-3"></div>
    </div>
  </div>
  <!-- Acara Mingguan: isi dibuat kota-acara.js dengan textContent -->
  <div id="kota-acara-panel" class="hidden fixed inset-0 z-30 bg-black/50 flex items-start justify-center p-3 pt-28 sm:pt-24" role="dialog" aria-modal="true" aria-label="Acara Mingguan">
    <div class="relative w-full max-w-md max-h-[75vh] overflow-y-auto rounded-2xl bg-primary-dark/95 backdrop-blur border border-white/10 shadow-2xl p-5 text-white">
      <button type="button" id="kota-acara-close" aria-label="Tutup acara" class="absolute top-3 right-3 w-8 h-8 rounded-lg hover:bg-white/10"><i class="bi bi-x-lg"></i></button>
      <div id="kota-acara-body"></div>
    </div>
  </div>
  <section id="kota-missions" class="hidden fixed z-10 left-3 right-3 top-36 sm:left-auto sm:right-3 sm:top-16 sm:w-80 rounded-2xl bg-primary-dark/90 backdrop-blur border border-white/10 shadow-2xl" aria-labelledby="kota-missions-title">
    <div class="flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-white/10">
      <i class="bi bi-bullseye text-highlight"></i>
      <h2 id="kota-missions-title" class="flex-1 font-heading font-extrabold text-sm">Misi Hari Ini</h2>
      <button type="button" id="kota-missions-close" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup misi"><i class="bi bi-x-lg text-xs"></i></button>
    </div>
    <p id="kota-missions-loading" class="px-3 py-3 text-xs text-white/60">Memuat misi…</p>
    <ol id="kota-missions-list" class="hidden max-h-[50vh] overflow-y-auto px-3 py-2 space-y-2" aria-live="polite"></ol>
    <p id="kota-missions-summary" class="hidden px-3 pb-1 text-[11px] font-bold text-highlight"></p>
    <!-- Jelajah Kota (sepanjang masa): kemajuan menuju lencana Sahabat Warga dan Peziarah; hanya pemain login -->
    <div id="kota-explore" class="hidden mx-3 mt-1.5 mb-2 rounded-xl bg-white/5 px-2.5 py-2">
      <p class="text-[10px] font-black uppercase tracking-[0.2em] text-highlight mb-1.5"><i class="bi bi-award-fill"></i> Lencana Kota</p>
      <ul id="kota-explore-list" class="space-y-1.5"></ul>
    </div>
    ${loggedIn ? "" : `
    <a href="/?auth=masuk&kembali=%2Fkota" class="block px-3 pb-2 text-xs font-bold text-highlight hover:underline"><i class="bi bi-person-circle"></i> Masuk akun agar misi tercatat dan mendapat XP</a>`}
    <p class="px-3 pb-2.5 text-[10px] text-white/50">Setiap misi +<span id="kota-missions-xp">30</span> XP. Selesaikan ketiganya untuk bonus +<span id="kota-missions-bonus">60</span> XP. Misi berganti setiap hari.</p>
  </section>

  <!-- Panduan pemain baru (public/js/kota-panduan.js): muncul sekali saat pertama masuk kota, bisa dibuka lagi lewat tombol ? -->
  <div id="kota-panduan" class="hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-labelledby="kota-panduan-title" aria-describedby="kota-panduan-text">
    <div id="kota-panduan-dim" class="absolute inset-0 bg-primary-dark/70"></div>
    <div id="kota-panduan-spot" class="hidden absolute rounded-2xl ring-4 ring-highlight pointer-events-none transition-all duration-300 motion-reduce:transition-none" style="box-shadow: 0 0 0 9999px rgba(18, 24, 88, 0.7)"></div>
    <div class="absolute inset-x-3 top-1/2 -translate-y-1/2 mx-auto max-w-md rounded-3xl bg-white text-primary-dark shadow-2xl p-5 select-text">
      <div class="flex items-center gap-2">
        <span id="kota-panduan-step" class="text-[10px] font-black uppercase tracking-[0.2em] text-accent"></span>
        <button type="button" id="kota-panduan-skip" class="ml-auto text-xs font-bold text-slate-500 hover:text-primary px-2 py-1">Lewati</button>
      </div>
      <div class="mt-3 flex items-start gap-3">
        <div class="h-12 w-12 shrink-0 rounded-2xl bg-highlight text-primary flex items-center justify-center text-2xl"><i id="kota-panduan-icon" class="bi bi-buildings"></i></div>
        <div class="min-w-0">
          <h2 id="kota-panduan-title" class="font-heading font-extrabold text-lg leading-tight text-primary"></h2>
          <p id="kota-panduan-text" class="mt-1 text-sm text-slate-600 leading-relaxed"></p>
        </div>
      </div>
      <div id="kota-panduan-dots" class="mt-4 flex justify-center gap-1.5" aria-hidden="true"></div>
      <div class="mt-4 flex gap-2">
        <button type="button" id="kota-panduan-back" class="rounded-xl bg-slate-100 hover:bg-slate-200 text-primary px-4 py-3 text-sm font-bold"><i class="bi bi-arrow-left"></i> Kembali</button>
        <button type="button" id="kota-panduan-next" class="flex-1 rounded-xl bg-accent hover:bg-accent-hover text-white px-4 py-3 text-sm font-black inline-flex items-center justify-center gap-2"><span>Lanjut</span> <i class="bi bi-arrow-right"></i></button>
      </div>
      <button type="button" id="kota-panduan-free" class="hidden mt-2 w-full rounded-xl py-2 text-sm font-bold text-slate-500 hover:text-primary">Jelajah sendiri dulu</button>
    </div>
  </div>

  ${MasukanDialog({ loggedIn, kembali: "/kota" })}

  <!-- Pesan singkat saat masuk wilayah baru -->
  <div id="kota-toast" role="status" aria-live="polite" class="hidden fixed top-32 left-1/2 -translate-x-1/2 max-w-[90vw] rounded-full bg-white/95 text-primary-dark px-4 py-2 text-sm font-bold shadow-lg text-center"></div>

  <!-- Tombol masuk gedung (muncul saat dekat pintu) -->
  <div id="kota-enter" class="hidden fixed left-1/2 -translate-x-1/2 bottom-40 sm:bottom-8 w-[92vw] max-w-sm">
    <div class="rounded-2xl bg-primary-dark/90 backdrop-blur p-3 flex items-center gap-3 shadow-xl border border-white/10">
      <div class="flex-1 min-w-0">
        <div id="kota-enter-kind" class="text-[10px] font-black uppercase tracking-[0.2em] text-highlight"></div>
        <div id="kota-enter-title" class="font-heading font-extrabold truncate"></div>
        <div id="kota-enter-progress" class="hidden text-[11px] font-bold text-white/70"></div>
      </div>
      <button type="button" id="kota-enter-btn" class="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-accent hover:bg-accent-hover px-4 py-2.5 font-black">
        <i id="kota-enter-icon" class="bi bi-door-open-fill"></i> <span id="kota-enter-label">Masuk</span> <span class="kota-keys text-[10px] font-bold opacity-80">(E)</span>
      </button>
    </div>
  </div>

  <!-- Gulungan Rusak (Word Search sambil berjalan; isi dari public/js/kota-lantai.js lewat textContent) -->
  <section id="kota-lantai-hud" class="hidden fixed z-10 left-3 right-3 top-28 sm:right-auto sm:top-20 sm:w-72 rounded-2xl bg-primary-dark/90 backdrop-blur border border-white/10 shadow-2xl p-3" aria-label="Gulungan Rusak">
    <div class="flex items-center gap-2">
      <i class="bi bi-grid-3x3-gap-fill text-highlight"></i>
      <div class="flex-1 min-w-0">
        <p class="text-[10px] font-black uppercase tracking-[0.2em] text-highlight">Gulungan Rusak</p>
        <p id="kota-lantai-hud-theme" class="font-heading font-extrabold text-sm leading-tight truncate"></p>
      </div>
      <span id="kota-lantai-hud-time" class="shrink-0 rounded-lg bg-white/10 px-2 py-1 font-black tabular-nums" aria-label="Sisa waktu"></span>
      <button type="button" id="kota-lantai-hud-stop" class="shrink-0 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20" aria-label="Akhiri permainan"><i class="bi bi-stop-fill"></i></button>
    </div>
    <p id="kota-lantai-hud-count" class="mt-1.5 text-xs font-bold text-white/80" aria-live="polite"></p>
    <div id="kota-lantai-hud-words" class="mt-1.5 flex flex-wrap gap-1 max-h-20 sm:max-h-none overflow-y-auto"></div>
    <p id="kota-lantai-hud-hint" class="mt-2 text-[11px] text-white/70"></p>
  </section>
  <button type="button" id="kota-lantai-card" class="hidden fixed z-10 left-1/2 -translate-x-1/2 bottom-64 sm:bottom-28 w-[92vw] max-w-sm rounded-2xl bg-success text-white text-left p-3 shadow-2xl" aria-live="polite">
    <span class="flex items-center gap-2"><i class="bi bi-check-circle-fill"></i><span id="kota-lantai-card-word" class="flex-1 font-heading font-extrabold tracking-wide"></span><span id="kota-lantai-card-points" class="text-xs font-black text-highlight"></span></span>
    <span id="kota-lantai-card-text" class="block mt-1 text-xs text-white/90"></span>
  </button>
  <div id="kota-lantai" class="hidden fixed z-30 inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-lantai-title">
    <div class="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-grid-3x3-gap-fill text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-lantai-title" class="font-heading font-extrabold text-lg leading-tight">Gulungan Rusak</h2>
          <p class="text-[11px] uppercase tracking-widest text-highlight">Rumah Penyalin</p>
        </div>
        <button type="button" id="kota-lantai-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-lantai-body" class="p-4 overflow-y-auto"></div>
    </div>
  </div>

  <!-- Tembok Nehemia (Fill the Blank; isi dari public/js/kota-tembok.js lewat textContent) -->
  <div id="kota-tembok" class="hidden fixed z-30 inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-tembok-title">
    <div class="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-bricks text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-tembok-title" class="font-heading font-extrabold text-lg leading-tight">Tembok Nehemia</h2>
          <p class="text-[11px] uppercase tracking-widest text-highlight">Nehemia 4:6</p>
        </div>
        <button type="button" id="kota-tembok-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-tembok-body" class="p-4 overflow-y-auto select-text"></div>
    </div>
  </div>

  <!-- Lingkaran Ahli Taurat (TTS; isi dari public/js/kota-alim.js lewat textContent) -->
  <section id="kota-alim-hud" class="hidden fixed z-10 left-3 right-3 top-28 sm:right-auto sm:top-20 sm:w-72 rounded-2xl bg-primary-dark/90 backdrop-blur border border-white/10 shadow-2xl p-3" aria-label="Lingkaran Ahli Taurat">
    <div class="flex items-center gap-2">
      <i class="bi bi-people-fill text-highlight"></i>
      <div class="flex-1 min-w-0">
        <p id="kota-alim-hud-name" class="text-[10px] font-black uppercase tracking-[0.2em] text-highlight">Lingkaran Ahli Taurat</p>
        <p id="kota-alim-hud-level" class="font-heading font-extrabold text-sm leading-tight truncate"></p>
      </div>
      <span id="kota-alim-hud-score" class="shrink-0 rounded-lg bg-white/10 px-2 py-1 text-xs font-black tabular-nums"></span>
      <button type="button" id="kota-alim-hud-stop" class="shrink-0 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20" aria-label="Akhiri diskusi"><i class="bi bi-stop-fill"></i></button>
    </div>
    <p id="kota-alim-hud-count" class="mt-1.5 text-xs font-bold text-white/80" aria-live="polite"></p>
    <p class="mt-1 text-[11px] text-white/60">Datangi tokoh bertanda <b class="text-highlight">?</b> untuk mendengar pertanyaannya, dan <span id="kota-alim-hud-head">Gamaliel</span> <b class="text-highlight">★</b> untuk topik diskusi.</p>
  </section>
  <div id="kota-alim" class="hidden fixed z-30 inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-alim-title">
    <div class="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-people-fill text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-alim-title" class="font-heading font-extrabold text-lg leading-tight">Lingkaran Ahli Taurat</h2>
          <p id="kota-alim-sub" class="text-[11px] uppercase tracking-widest text-highlight">Lukas 2:46-47</p>
        </div>
        <button type="button" id="kota-alim-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-alim-body" class="p-4 overflow-y-auto select-text" aria-live="polite"></div>
    </div>
  </div>

  <!-- Rumah Belajar di kota sekitar Yerusalem (Quiz; isi dari public/js/kota-desa-kuis.js lewat textContent) -->
  <div id="kota-belajar" class="hidden fixed z-30 inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-belajar-title">
    <div class="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-mortarboard-fill text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-belajar-title" class="font-heading font-extrabold text-lg leading-tight">Rumah Belajar</h2>
          <p id="kota-belajar-sub" class="text-[11px] uppercase tracking-widest text-highlight"></p>
        </div>
        <button type="button" id="kota-belajar-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-belajar-body" class="p-4 overflow-y-auto select-text" aria-live="polite"></div>
    </div>
  </div>

  <!-- Penjaga Gerbang (Quiz; isi dari public/js/kota-gerbang.js lewat textContent) -->
  <div id="kota-gerbang" class="hidden fixed z-30 inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-gerbang-title">
    <div class="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-shield-check text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-gerbang-title" class="font-heading font-extrabold text-lg leading-tight">Penjaga Gerbang</h2>
          <p id="kota-gerbang-sub" class="text-[11px] uppercase tracking-widest text-highlight">Nehemia 7:3</p>
        </div>
        <button type="button" id="kota-gerbang-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-gerbang-body" class="p-4 overflow-y-auto select-text" aria-live="polite"></div>
    </div>
  </div>

  <!-- Arena Duel (Quiz 1 lawan 1; isi dari public/js/kota-duel.js lewat textContent) -->
  <div id="kota-duel" class="hidden fixed z-30 inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-duel-title">
    <div class="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-lightning-charge-fill text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-duel-title" class="font-heading font-extrabold text-lg leading-tight">Arena Duel</h2>
          <p id="kota-duel-sub" class="text-[11px] uppercase tracking-widest text-highlight truncate">Pasar Kota</p>
        </div>
        <button type="button" id="kota-duel-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-duel-body" class="p-4 overflow-y-auto select-text" aria-live="polite"></div>
    </div>
  </div>

  <!-- Percakapan dengan warga kota (teks dari public/js/kota-warga.js, diisi lewat textContent) -->
  <section id="kota-talk" tabindex="-1" role="dialog" aria-labelledby="kota-talk-name" class="hidden fixed z-20 left-1/2 -translate-x-1/2 bottom-3 sm:bottom-8 w-[94vw] max-w-md outline-none" style="padding-bottom: env(safe-area-inset-bottom)">
    <div class="rounded-2xl bg-primary-dark/95 backdrop-blur border border-white/10 shadow-2xl p-4">
      <div class="flex items-start gap-3">
        <div class="shrink-0 w-10 h-10 rounded-full bg-highlight/20 text-highlight flex items-center justify-center"><i class="bi bi-person-fill text-xl"></i></div>
        <div class="flex-1 min-w-0">
          <div id="kota-talk-role" class="text-[10px] font-black uppercase tracking-[0.2em] text-highlight"></div>
          <h2 id="kota-talk-name" class="font-heading font-extrabold leading-tight"></h2>
        </div>
        <span id="kota-talk-page" class="text-[11px] font-bold text-white/50 pt-1"></span>
        <button type="button" id="kota-talk-close" class="shrink-0 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup percakapan"><i class="bi bi-x-lg text-sm"></i></button>
      </div>
      <p id="kota-talk-text" aria-live="polite" class="mt-3 text-sm leading-relaxed text-white/90 select-text"></p>
      <p id="kota-talk-ref" class="hidden mt-2 text-xs font-bold text-highlight"><i class="bi bi-book-half"></i> <span id="kota-talk-ref-text"></span></p>
      <div id="kota-talk-suggest" class="hidden mt-3 rounded-xl bg-white/10 p-3">
        <div class="text-[11px] text-white/70">Mau belajar lebih banyak? Coba rumah ini:</div>
        <div id="kota-talk-suggest-title" class="font-bold truncate"></div>
        <div id="kota-talk-suggest-kind" class="text-[10px] font-bold uppercase tracking-widest text-highlight"></div>
        <div class="mt-2 flex gap-2">
          <button type="button" id="kota-talk-go" class="flex-1 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-black uppercase tracking-widest"><i class="bi bi-signpost-2-fill"></i> Antar</button>
          <a id="kota-talk-enter" href="#" class="flex-1 text-center rounded-lg bg-accent hover:bg-accent-hover px-3 py-2 text-xs font-black uppercase tracking-widest"><i class="bi bi-door-open-fill"></i> Masuk</a>
        </div>
      </div>
      <div class="mt-3 flex justify-end">
        <button type="button" id="kota-talk-next" class="inline-flex items-center gap-1.5 rounded-xl bg-accent hover:bg-accent-hover px-4 py-2 text-sm font-black"><span>Lanjut</span> <i class="bi bi-chevron-right"></i> <span class="kota-keys text-[10px] font-bold opacity-80">(E)</span></button>
      </div>
    </div>
  </section>

  <!-- Petunjuk keyboard (layar besar) -->
  <div class="kota-keys fixed bottom-3 left-3 rounded-xl bg-primary-dark/70 px-3 py-2 text-[11px] text-white/80 leading-relaxed">
    <b class="text-white">W A S D</b> / panah: jalan · <b class="text-white">Shift</b>: lari · <b class="text-white">Spasi</b>: lompat<br>
    Klik + geser / 2 jari: putar kamera · Roda / cubit: zoom · <b class="text-white">E</b>: masuk / bicara · <b class="text-white">T</b>: obrolan · <b class="text-white">M</b>: peta
  </div>

  <!-- Peta kecil (utara selalu di atas, bergeser mengikuti pemain); ketuk untuk membuka peta besar -->
  <button type="button" id="kota-mini" aria-label="Buka peta kota" aria-controls="kota-map" class="kota-mini fixed rounded-2xl bg-primary-dark/80 border-2 border-white/20 shadow-xl overflow-hidden">
    <canvas id="kota-mini-canvas" class="block w-full h-full" aria-hidden="true"></canvas>
    <span class="absolute top-0.5 left-1/2 -translate-x-1/2 text-[9px] font-black text-highlight drop-shadow" aria-hidden="true">U</span>
    <span class="kota-keys absolute bottom-1 right-1.5 text-[9px] font-bold text-white/80 bg-primary-dark/70 rounded px-1" aria-hidden="true">M</span>
  </button>

  <!-- Peta besar Yerusalem -->
  <div id="kota-map" class="hidden fixed inset-0 z-30 bg-black/60 flex items-center justify-center p-2 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-map-title">
    <div class="w-full max-w-3xl max-h-[98dvh] flex flex-col rounded-3xl bg-primary-dark border border-white/10 shadow-2xl">
      <div class="flex items-center gap-2 px-4 py-3 border-b border-white/10">
        <i class="bi bi-map-fill text-highlight text-xl"></i>
        <h2 id="kota-map-title" class="flex-1 font-heading font-extrabold text-lg">Peta Yerusalem</h2>
        <button type="button" id="kota-map-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup peta"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-map-box" class="flex-1 min-h-0 p-2 sm:p-3 flex items-center justify-center">
        <canvas id="kota-map-canvas" class="block rounded-2xl" role="img" aria-label="Peta Yerusalem: posisimu, gedung permainan beserta namanya, warga, dan tempat-tempat penting"></canvas>
      </div>
      <ul class="flex flex-wrap gap-x-4 gap-y-1 px-4 pb-3 text-[11px] font-bold text-white/80">
        <li><i class="bi bi-caret-up-fill text-accent"></i> Kamu</li>
        <li><i class="bi bi-geo-alt-fill text-highlight"></i> Gedung permainan (nama dan bentuk soal)</li>
        <li><i class="bi bi-circle-fill text-white"></i> Pemain lain</li>
        <li><i class="bi bi-person-fill text-highlight"></i> Warga (bisa diajak bicara)</li>
        <li id="kota-map-goal" class="hidden"><i class="bi bi-bullseye text-success"></i> Tujuan misi hari ini</li>
      </ul>
    </div>
  </div>

  <!-- Kontrol sentuh (HP) -->
  <div id="kota-joy" class="kota-touch fixed left-5 bottom-6 w-32 h-32 rounded-full bg-white/15 border-2 border-white/30 touch-none" style="margin-bottom: env(safe-area-inset-bottom)" aria-label="Joystick untuk berjalan">
    <div id="kota-knob" class="absolute left-1/2 top-1/2 w-14 h-14 rounded-full bg-white/80 shadow-lg" style="transform: translate(-50%, -50%)"></div>
  </div>
  <button type="button" id="kota-jump" class="kota-touch fixed right-5 bottom-10 w-20 h-20 rounded-full bg-accent/90 items-center justify-center text-sm font-black shadow-lg touch-none" style="margin-bottom: env(safe-area-inset-bottom)">
    <span class="flex flex-col items-center"><i class="bi bi-arrow-up-circle-fill text-2xl"></i>Lompat</span>
  </button>

  <!-- Sedang menunggang keledai: tombol turun -->
  <button type="button" id="kota-turun" class="hidden fixed left-1/2 -translate-x-1/2 rounded-full bg-primary-dark/85 backdrop-blur px-4 py-2 text-xs font-bold shadow-lg" style="bottom: calc(env(safe-area-inset-bottom) + 6.5rem)">
    <i class="bi bi-arrow-down-circle-fill text-highlight mr-1"></i>Turun dari keledai
  </button>

  <!-- Tempat kisah di kota sekitar: kisah, kutipan ayat, dan rujukan (diisi kota-logos.js dengan textContent) -->
  <div id="kota-kisah" class="hidden fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-kisah-title">
    <div class="w-full sm:max-w-md max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-book-half text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-kisah-title" class="font-heading font-extrabold text-lg leading-tight"></h2>
          <p id="kota-kisah-town" class="text-[11px] uppercase tracking-widest text-highlight"></p>
        </div>
        <button type="button" id="kota-kisah-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-kisah-body" class="p-4 overflow-y-auto space-y-3 text-sm text-white/90"></div>
    </div>
  </div>

  <!-- Jalan ke kota lain: pilih berjalan kaki atau naik keledai -->
  <div id="kota-jalan" class="hidden fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-jalan-title">
    <div class="w-full sm:max-w-md max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-signpost-split-fill text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-jalan-title" class="font-heading font-extrabold text-lg leading-tight"></h2>
          <p id="kota-jalan-sub" class="text-[11px] uppercase tracking-widest text-highlight"></p>
        </div>
        <button type="button" id="kota-jalan-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div class="p-4 overflow-y-auto space-y-3 text-sm text-white/90">
        <p id="kota-jalan-text"></p>
        <button type="button" id="kota-jalan-kaki" class="w-full flex items-center gap-3 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-3 text-left">
          <i class="bi bi-person-walking text-2xl text-highlight"></i>
          <span class="flex-1"><span class="block font-bold">Jalan kaki</span><span id="kota-jalan-kaki-time" class="block text-[11px] text-white/60"></span></span>
          <i class="bi bi-chevron-right"></i>
        </button>
        <button type="button" id="kota-jalan-keledai" class="w-full flex items-center gap-3 rounded-xl bg-accent hover:bg-accent-hover px-4 py-3 text-left">
          <i class="bi bi-chevron-double-right text-2xl"></i>
          <span class="flex-1"><span class="block font-bold">Naik keledai</span><span id="kota-jalan-keledai-time" class="block text-[11px] text-white/80"></span></span>
          <i class="bi bi-chevron-right"></i>
        </button>
      </div>
    </div>
  </div>

  <!-- Sedang dalam perjalanan ke kota lain -->
  <div id="kota-pergi" class="hidden fixed inset-0 bg-primary-dark flex flex-col items-center justify-center gap-3 p-6 text-center" role="status" aria-live="polite">
    <i id="kota-pergi-icon" class="bi bi-person-walking text-highlight text-5xl"></i>
    <p id="kota-pergi-title" class="font-heading font-extrabold text-xl"></p>
    ${GarisHias("w-48 h-4")}
    <p id="kota-pergi-text" class="text-sm text-white/70 max-w-sm"></p>
    <div class="w-56 h-2 rounded-full bg-white/15 overflow-hidden"><div id="kota-pergi-bar" class="h-full w-0 bg-highlight"></div></div>
  </div>

  <!-- Daftar gedung: cara lain untuk masuk tanpa berjalan -->
  <div id="kota-list" class="hidden fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-list-title">
    <div class="w-full sm:max-w-md max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-buildings text-highlight text-xl"></i>
        <h2 id="kota-list-title" class="flex-1 font-heading font-extrabold text-lg">Daftar Gedung</h2>
        <button type="button" id="kota-list-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-list-body" class="p-4 overflow-y-auto space-y-2"></div>
    </div>
  </div>

  <!-- Rak gulungan kitab di Rumah Ibadat: satu gulungan = satu materi terbit -->
  <div id="kota-ibadat" class="hidden fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-ibadat-title">
    <div class="w-full sm:max-w-md max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        ${Menorah("w-8 h-8 shrink-0")}
        <h2 id="kota-ibadat-title" class="flex-1 font-heading font-extrabold text-lg">Rumah Ibadat</h2>
        <button type="button" id="kota-ibadat-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <p class="px-4 pt-3 text-sm text-white/70">Pilih gulungan kitab untuk dibaca. Setiap gulungan adalah materi belajar dari tim Logos LAB.</p>
      <p class="px-4 pt-1 text-xs text-emas-muda"><i class="bi bi-quote"></i> Yesus masuk ke rumah ibadat, lalu kepada-Nya diberikan kitab nabi Yesaya (Lukas 4:16-17)</p>
      <div class="flex justify-center pt-2">${GarisHias("w-48 h-3")}</div>
      <div id="kota-ibadat-list" class="p-4 overflow-y-auto space-y-2"></div>
    </div>
  </div>

  <!-- Bertanya kepada Asaf, pejabat Rumah Ibadat: jawaban dari bank tanya-jawab public/js/kota-asaf.js (tanpa AI) -->
  <div id="kota-ask" class="hidden fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-ask-title">
    <div class="w-full sm:max-w-md h-[80dvh] sm:h-[70vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-chat-quote-fill text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-ask-title" class="font-heading font-extrabold text-lg leading-tight">Asaf</h2>
          <p class="text-[11px] uppercase tracking-widest text-highlight">Pejabat Rumah Ibadat</p>
        </div>
        <button type="button" id="kota-ask-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div id="kota-ask-log" class="flex-1 overflow-y-auto p-4 space-y-3" aria-live="polite"></div>
      <div id="kota-ask-chips" class="flex gap-2 overflow-x-auto px-4 pb-2" aria-label="Pilihan pertanyaan"></div>
      <form id="kota-ask-form" class="flex gap-2 px-4 pb-2">
        <label for="kota-ask-input" class="sr-only">Pertanyaan untuk Asaf</label>
        <input id="kota-ask-input" type="text" maxlength="200" autocomplete="off" placeholder="Ketik pertanyaan..." class="flex-1 min-w-0 rounded-xl bg-white/10 border border-white/10 px-3 py-2 text-sm placeholder-white/40 focus:outline-none focus:border-highlight">
        <button type="submit" class="shrink-0 rounded-xl bg-accent hover:bg-accent-hover px-4 font-black" aria-label="Kirim"><i class="bi bi-send-fill"></i></button>
      </form>
      <p class="px-4 pb-4 text-[11px] text-white/50">Asaf menjawab tentang rumah ibadat, gulungan, dan isi Alkitab (Terjemahan Baru). Bacalah juga ayatnya langsung di Alkitab.</p>
    </div>
  </div>

  <!-- Batu Doa di Taman Getsemani: kisah doa Yesus (Lukas 22:39-46) -->
  <div id="kota-batu" class="hidden fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-batu-title">
    <div class="w-full sm:max-w-md max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-book-half text-highlight text-xl"></i>
        <div class="flex-1 min-w-0">
          <h2 id="kota-batu-title" class="font-heading font-extrabold text-lg leading-tight">Batu Doa</h2>
          <p class="text-[11px] uppercase tracking-widest text-highlight">Taman Getsemani</p>
        </div>
        <button type="button" id="kota-batu-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <div class="p-4 overflow-y-auto space-y-3 text-sm text-white/90">
        <p>Sesudah perjamuan malam, Yesus pergi ke Bukit Zaitun bersama murid-murid-Nya, ke taman yang bernama Getsemani. Ia menjauhkan diri dari mereka kira-kira sepelempar batu jauhnya, lalu berlutut dan berdoa:</p>
        <blockquote class="rounded-2xl bg-white/10 px-4 py-3 font-semibold">"Ya Bapa-Ku, jikalau Engkau mau, ambillah cawan ini dari pada-Ku; tetapi bukanlah kehendak-Ku, melainkan kehendak-Mulah yang terjadi."</blockquote>
        <p>Seorang malaikat dari langit menampakkan diri untuk memberi kekuatan kepada-Nya. Yesus sangat ketakutan dan makin bersungguh-sungguh berdoa; peluh-Nya menjadi seperti titik-titik darah yang bertetesan ke tanah.</p>
        <p>Ketika kembali, Ia mendapati murid-murid-Nya sedang tidur karena dukacita, lalu berkata: "Bangunlah dan berdoalah, supaya kamu jangan jatuh ke dalam pencobaan."</p>
        <p class="text-xs font-semibold text-highlight"><i class="bi bi-book-half mr-1"></i>Lukas 22:39-46; Matius 26:36-46</p>
      </div>
    </div>
  </div>

  <!-- Pintu Menara Pantau: masuk menara atau gabung ruang teman -->
  <div id="kota-tangga" class="hidden fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="kota-tangga-title">
    <div class="w-full sm:max-w-md max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-primary-dark border border-emas/40 shadow-2xl">
      <div class="flex items-center gap-2 p-4 border-b border-emas/30">
        <i class="bi bi-bar-chart-steps text-highlight text-xl"></i>
        <h2 id="kota-tangga-title" class="flex-1 font-heading font-extrabold text-lg">Menara Pantau</h2>
        <button type="button" id="kota-tangga-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      <p class="px-4 pt-3 text-sm text-white/70">Daki menara dengan menjawab soal Quiz: pilih tema paket atau soal acak dari Bank, lalu main sendiri melawan bot atau buat ruang bersama teman. Wajib masuk akun.</p>
      <div class="p-4">
        <a href="/kota/menara" class="flex items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-4 py-3 font-black uppercase tracking-widest text-sm transition-colors"><i class="bi bi-door-open-fill"></i> Masuk Menara</a>
      </div>
      <form id="kota-tangga-join" class="px-4 pb-4 pt-1 border-t border-white/10">
        <label for="kota-tangga-code" class="block pt-3 text-xs font-black uppercase tracking-widest text-highlight"><i class="bi bi-people-fill"></i> Gabung ruang teman</label>
        <div class="mt-2 flex gap-2">
          <input id="kota-tangga-code" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="KODE RUANG"
                 class="flex-1 min-w-0 rounded-xl bg-white text-primary px-3 py-3 font-black tracking-[0.3em] uppercase placeholder:tracking-widest placeholder:text-slate-400 placeholder:font-bold text-sm">
          <button type="submit" class="shrink-0 bg-accent hover:bg-accent-hover px-4 rounded-xl font-black uppercase tracking-widest text-xs">Gabung</button>
        </div>
        <p id="kota-tangga-code-error" class="hidden mt-2 text-xs font-bold text-red-300">Kode ruang terdiri dari 5 huruf/angka.</p>
      </form>
    </div>
  </div>

  <!-- Sedang memuat -->
  <div id="kota-loading" class="fixed inset-0 bg-primary-dark flex flex-col items-center justify-center gap-3">
    <div class="animate-pulse">${Menorah("w-16 h-16")}</div>
    <p class="font-heading font-extrabold text-xl">Menuju ${escapeHtml(kotaName)}...</p>
    ${GarisHias("w-48 h-4")}
    <p id="kota-loading-text" class="text-sm text-white/60">Sebentar ya, dunia 3D sedang disiapkan.</p>
  </div>

  <!-- Gagal: perangkat tidak mendukung 3D atau pustaka gagal dimuat -->
  <div id="kota-error" class="hidden fixed inset-0 bg-primary-dark flex flex-col items-center justify-center gap-3 p-6 text-center">
    <i class="bi bi-exclamation-triangle text-highlight text-5xl"></i>
    <p class="font-heading font-extrabold text-xl">Logos World tidak bisa dibuka di perangkat ini</p>
    <p class="text-sm text-white/70 max-w-sm">Browser kamu belum mendukung grafik 3D, atau koneksi sedang lambat. Coba buka lagi dengan browser terbaru (Chrome, Edge, Safari) atau perangkat lain. Menara Pantau tetap bisa dimainkan tanpa 3D.</p>
    <div class="flex flex-wrap justify-center gap-2 mt-2">
      <a href="/kota/menara" class="rounded-xl bg-accent hover:bg-accent-hover px-4 py-2.5 font-bold">Buka Menara Pantau</a>
      <a href="/" class="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 font-bold">Kembali ke Beranda</a>
    </div>
  </div>
  <noscript><div class="fixed inset-0 bg-primary-dark flex items-center justify-center p-6 text-center">Aktifkan JavaScript untuk membuka Logos World.</div></noscript>

  <script>
    // Jika pustaka 3D belum berjalan dalam 20 detik (gagal dimuat), tampilkan pesan gagal.
    // Model dan tekstur boleh lebih lama dimuat; kemajuannya tampil di layar memuat.
    setTimeout(function () {
      var loading = document.getElementById('kota-loading');
      if (loading && !loading.classList.contains('hidden') && !window.__kotaStarted) {
        loading.classList.add('hidden');
        document.getElementById('kota-error').classList.remove('hidden');
      }
    }, 20000);
  </script>
  <script type="module" src="/public/js/kota-logos.js?v=85"></script>
</body>
</html>`;
}

