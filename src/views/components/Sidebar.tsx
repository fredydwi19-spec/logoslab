import { Menorah, GarisHias } from "./OrnamenAlkitab";
export const Sidebar = ({ username, role }: { username: string; role: string }) => {
  const menuItems: { label: string; icon: string; link: string }[] = [
    { label: "Dashboard", icon: "<i class='bi bi-house'></i>", link: `/dashboard/${role.toLowerCase().split('_')[0]}?tab=dashboard` },
  ];

  if (role === "KETUA_TIM") {
    menuItems.push({ label: "Paket & Materi", icon: "<i class='bi bi-bar-chart'></i>", link: "/dashboard/projects" });
    menuItems.push({ label: "Acara Mingguan", icon: "<i class='bi bi-calendar-event'></i>", link: "/dashboard/acara" });
    menuItems.push({ label: "Laporan Obrolan", icon: "<i class='bi bi-flag'></i>", link: "/dashboard/laporan-obrolan" });
    menuItems.push({ label: "Masukan", icon: "<i class='bi bi-megaphone'></i>", link: "/dashboard/masukan" });
  } else if (role === "PEMBUAT_GAME") {
    menuItems.push({ label: "Paket Dikerjakan", icon: "<i class='bi bi-ui-checks'></i>", link: "/dashboard/pembuat?tab=projects" });
    menuItems.push({ label: "Paket Terbit", icon: "<i class='bi bi-patch-check'></i>", link: "/dashboard/pembuat?tab=projects&view=all" });
  } else if (role === "PEMBUAT_MATERI") {
    menuItems.push({ label: "Proyek Saya", icon: "<i class='bi bi-book'></i>", link: "/dashboard/pembuat?tab=projects" });
  } else if (role === "PAKAR") {
    menuItems.push({ label: "Proyek Dikerjakan", icon: "<i class='bi bi-clipboard-check'></i>", link: "/dashboard/pakar?tab=projects" });
    menuItems.push({ label: "Proyek Terbit", icon: "<i class='bi bi-patch-check'></i>", link: "/dashboard/pakar?tab=projects&view=all" });
  } else if (role === "USER") {
    menuItems.push({ label: "Pencapaian Saya", icon: "<i class='bi bi-trophy'></i>", link: "/dashboard/user" });
    menuItems.push({ label: "Jurnal Saya", icon: "<i class='bi bi-journal-text'></i>", link: "/dashboard/journal" });
    menuItems.push({ label: "Gedung Permainan", icon: "<i class='bi bi-buildings'></i>", link: "/dashboard/games" });
    menuItems.push({ label: "Materi Belajar", icon: "<i class='bi bi-book-half'></i>", link: "/dashboard/materials" });
    menuItems.push({ label: "Arena Duel", icon: "<i class='bi bi-lightning-charge'></i>", link: "/dashboard/duels" });
  }
  // Panduan kerja (tahap 12) untuk semua peran tim
  if (role !== "USER") {
    menuItems.push({ label: "Panduan", icon: "<i class='bi bi-signpost-split'></i>", link: "/dashboard/panduan" });
  }

  return `
    <!-- Di layar kecil sidebar tersembunyi dan dibuka lewat tombol menu di header (mobileNavOpen di Layout) -->
    <div class="sidebar w-48 bg-gradient-to-b from-primary to-primary-dark h-screen fixed left-0 top-0 flex flex-col shadow-2xl z-[100] transition-transform duration-300 max-lg:-translate-x-full" :class="{ 'max-lg:!translate-x-0': mobileNavOpen }">
      <!-- Brand Area -->
      <div class="p-5 border-b border-white/10 flex flex-col items-center relative">
        <button type="button" @click="mobileNavOpen = false" class="lg:hidden absolute top-2 right-3 text-white/60 hover:text-white text-2xl leading-none" aria-label="Tutup menu">&times;</button>
        <img src="/public/assets/Logo-LogosLAB.png" alt="Logos LAB" class="h-10 w-auto mb-3 bg-white p-2 rounded-lg shadow-lg"/>
        <div class="text-center">
          <span class="inline-flex items-center gap-1.5 text-base font-bold text-white tracking-widest uppercase">${Menorah("w-5 h-5")}LOGOS LAB</span>
          <p class="text-[8px] text-highlight font-bold tracking-[0.2em] uppercase mt-1">Dashboard Portal</p>
          <div class="mt-2 flex justify-center">${GarisHias("w-28 h-3")}</div>
        </div>
      </div>
      
      <!-- Menu Navigation -->
      <!-- Menu aktif (pil kuning) ditandai di browser: tautan yang paling cocok dengan alamat halaman saat ini -->
      <div class="flex-1 mt-5 space-y-1 w-full overflow-y-auto" x-data="{ openBankSoal: location.pathname.startsWith('/dashboard/bank-soal') }" x-init="$nextTick(() => tandaiMenuAktif($el))">
        <p class="px-5 text-[8px] font-medium text-blue-300 uppercase tracking-[0.2em] mb-2 opacity-50">Navigasi Utama</p>
        ${menuItems.map(item => `
          <a href="${item.link}" data-nav class="flex items-center mx-2 px-2.5 py-2 text-sm rounded-xl text-blue-100 hover:bg-white/10 hover:text-highlight transition-all group">
            <span class="mr-2.5 text-lg transition-transform group-hover:scale-110">${item.icon}</span>
            <span class="font-semibold uppercase tracking-wide text-[11px] whitespace-nowrap">${item.label}</span>
          </a>
        `).join('')}

        ${(role === "KETUA_TIM" || role === "PEMBUAT_GAME") ? `
        <!-- Dropdown Bank Soal -->
        <div class="w-full">
          <button @click="openBankSoal = !openBankSoal" class="w-[calc(100%-1rem)] mx-2 flex items-center justify-between px-2.5 py-2 text-sm rounded-xl text-blue-100 hover:bg-white/10 hover:text-highlight transition-all group">
            <div class="flex items-center">
              <span class="mr-2.5 text-lg transition-transform group-hover:scale-110"><i class="bi bi-bank"></i></span>
              <span class="font-semibold uppercase tracking-wide text-[11px]">Bank Soal</span>
            </div>
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 transition-transform duration-200" :class="{'rotate-180': openBankSoal}" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" /></svg>
          </button>
          
          <div x-show="openBankSoal" x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0 -translate-y-1" x-transition:enter-end="opacity-100 translate-y-0" x-transition:leave="transition ease-in duration-150" x-transition:leave-start="opacity-100" x-transition:leave-end="opacity-0" class="bg-black/20 mx-2 rounded-xl pl-2 py-1 space-y-1" style="display: none;">
            <a href="/dashboard/bank-soal/quiz" data-nav class="flex items-center mx-1 px-3 py-2 rounded-lg text-blue-200 hover:text-highlight transition-all group">
              <span class="mr-2 text-sm transition-transform group-hover:scale-110"><i class="bi bi-pencil-square"></i></span>
              <span class="text-xs tracking-wide">Bank Soal Quiz</span>
            </a>
            <a href="/dashboard/bank-soal/ftb" data-nav class="flex items-center mx-1 px-3 py-2 rounded-lg text-blue-200 hover:text-highlight transition-all group">
              <span class="mr-2 text-sm transition-transform group-hover:scale-110"><i class="bi bi-fonts"></i></span>
              <span class="text-xs tracking-wide">Bank Soal FTB</span>
            </a>
            <a href="/dashboard/bank-soal/tts" data-nav class="flex items-center mx-1 px-3 py-2 rounded-lg text-blue-200 hover:text-highlight transition-all group">
              <span class="mr-2 text-sm transition-transform group-hover:scale-110"><i class="bi bi-puzzle"></i></span>
              <span class="text-xs tracking-wide">Bank Soal TTS</span>
            </a>
            <a href="/dashboard/bank-soal/word-search" data-nav class="flex items-center mx-1 px-3 py-2 rounded-lg text-blue-200 hover:text-highlight transition-all group">
              <span class="mr-2 text-sm transition-transform group-hover:scale-110"><i class="bi bi-grid-3x3"></i></span>
              <span class="text-xs tracking-wide">Bank Soal Word Search</span>
            </a>
          </div>
        </div>
        ` : ''}
      </div>

      <script>
        // Pilih satu tautan [data-nav] yang paling cocok: alamat sama persis (termasuk ?tab=...) menang,
        // lalu alamat tanpa query yang sama, lalu awalan alamat terpanjang.
        function tandaiMenuAktif(root) {
          var here = location.pathname.replace(/[/]$/, '') || '/';
          var q = new URLSearchParams(location.search);
          var best = null, bestScore = 0;
          root.querySelectorAll('a[data-nav]').forEach(function (a) {
            var u = new URL(a.getAttribute('href'), location.origin);
            var path = u.pathname.replace(/[/]$/, '') || '/';
            if (here !== path && here.indexOf(path + '/') !== 0) return;
            var score = path.length * 10;
            if (here === path) score += 5;
            var cocok = true;
            u.searchParams.forEach(function (v, k) { if ((q.get(k) || (k === 'tab' ? 'dashboard' : '')) !== v) cocok = false; });
            if (!cocok) return;
            score += Array.from(u.searchParams.keys()).length;
            if (score > bestScore) { best = a; bestScore = score; }
          });
          if (best) {
            best.classList.remove('text-blue-100', 'text-blue-200', 'hover:bg-white/10', 'hover:text-highlight');
            best.classList.add('bg-highlight', 'text-primary', 'shadow-md');
            best.setAttribute('aria-current', 'page');
          }
        }
      </script>

      <!-- Action Footer -->
      <div class="p-4 space-y-2 bg-black/20 border-t border-white/5">
        <a href="/" class="flex items-center justify-center gap-2 w-full py-2.5 text-[10px] font-bold text-white bg-accent hover:bg-accent-hover rounded-lg transition-all shadow-lg uppercase tracking-widest">
           <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
           KE BERANDA
        </a>
      </div>
    </div>
  `;
};
