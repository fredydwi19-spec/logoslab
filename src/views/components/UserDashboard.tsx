import { escapeHtml } from "../../utils/html";
import { MIN_GRAFIK } from "../../utils/kemampuan";

export const UserDashboard = ({ username }: { username: string }) => {
  return `
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
    <script>
      document.addEventListener('alpine:init', function() {
        Alpine.data('userDashboard', function() {
          return {
            loading: true,
            error: '',
            stats: { totalPlayed: 0, completedCount: 0, totalXp: 0, dailyStreak: 0, hariLibur: 0, terlindungi: false },
            resumeProject: null,
            recommendedProjects: [],
            leaderboard: [],
            weeklyLeaderboard: [],
            myWeek: { xp: 0, rank: null, sinceLabel: '' },
            lbTab: 'week',
            unlockedBadges: [],
            championBadges: [],
            kotaBadges: [],
            acaraBadges: [],
            lastWeek: { weekLabel: '', champions: [] },
            xpHistory: { bySource: [], items: [], hasMore: false },
            missions: null,
            kemampuan: null,
            xpLoadingMore: false,
            xpMoreError: '',

            init: async function() {
              try {
                var res = await fetch('/api/user/dashboard', { credentials: 'include' });
                if (!res.ok) throw new Error('Failed to load user dashboard data');
                var data = await res.json();
                this.stats = data.stats;
                this.resumeProject = data.resumeProject;
                this.recommendedProjects = data.recommendedProjects;
                this.leaderboard = data.leaderboard;
                this.weeklyLeaderboard = data.weeklyLeaderboard || [];
                if (data.myWeek) this.myWeek = data.myWeek;
                this.unlockedBadges = data.unlockedBadges;
                this.championBadges = data.championBadges || [];
                this.kotaBadges = data.kotaBadges || [];
                this.acaraBadges = data.acaraBadges || [];
                if (data.lastWeek) this.lastWeek = data.lastWeek;
                if (data.xpHistory) this.xpHistory = data.xpHistory;
                this.missions = data.missions || null;
                this.kemampuan = data.kemampuan || null;
                this.loading = false;
                var self = this;
                this.$nextTick(function() { self.drawKemampuan(); });
                // Tautan seperti /dashboard/user#koleksi-lencana: gulir ke bagiannya setelah isi dashboard tampil
                var hash = location.hash.slice(1);
                if (/^[a-z-]+$/.test(hash)) this.$nextTick(function() { var el = document.getElementById(hash); if (el) el.scrollIntoView({ behavior: 'smooth' }); });
              } catch (err) {
                this.error = err.message;
                this.loading = false;
              }
            },

            // Grafik radar Kemampuanku (Chart.js, sama dengan grafik dashboard Ketua). Bentuk yang belum dicoba = 0.
            drawKemampuan: function() {
              try {
                var k = this.kemampuan;
                var canvas = document.getElementById('kemampuanCanvas');
                if (!k || !k.cukup || !canvas || typeof Chart === 'undefined') return;
                if (this._kemampuanChart) this._kemampuanChart.destroy();
                this._kemampuanChart = new Chart(canvas, {
                  type: 'radar',
                  data: {
                    labels: k.perBentuk.map(function(b) { return b.label; }),
                    datasets: [{
                      label: 'Persen benar',
                      data: k.perBentuk.map(function(b) { return b.persen || 0; }),
                      backgroundColor: 'rgba(26,35,126,0.15)', borderColor: '#1A237E', borderWidth: 2.5,
                      pointBackgroundColor: '#FFC107', pointBorderColor: '#1A237E', pointRadius: 5, pointHoverRadius: 7, fill: true
                    }]
                  },
                  options: {
                    responsive: true, maintainAspectRatio: false,
                    scales: { r: { beginAtZero: true, max: 100,
                      ticks: { stepSize: 25, color: '#94a3b8', font: { size: 10 }, backdropColor: 'transparent' },
                      grid: { color: 'rgba(148,163,184,0.25)' }, angleLines: { color: 'rgba(148,163,184,0.3)' },
                      pointLabels: { color: '#1A237E', font: { size: 11, weight: 'bold' } } } },
                    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1A237E', titleColor: '#FFC107', bodyColor: '#fff', padding: 10, cornerRadius: 8,
                      callbacks: { label: function(c) { var b = k.perBentuk[c.dataIndex]; return b.dijawab ? b.persen + '% benar dari ' + b.dijawab + ' soal' : 'Belum dicoba'; } } } }
                  }
                });
              } catch (e) { console.error('[Kemampuan]', e); }
            },

            // Warna batang persen benar: hijau >=70, kuning 40-69, merah <40 (sama dengan statistik soal tim)
            warnaPersen: function(p) {
              if (p === null) return 'bg-slate-200';
              return p >= 70 ? 'bg-success' : p >= 40 ? 'bg-highlight' : 'bg-error';
            },

            // Leaderboard yang sedang dipilih: minggu ini atau total
            lbRows: function() {
              return this.lbTab === 'week' ? this.weeklyLeaderboard : this.leaderboard;
            },

            // Misi harian: jumlah misi yang sudah selesai
            missionsDone: function() {
              return this.missions ? this.missions.missions.filter(function(m) { return m.done; }).length : 0;
            },

            // Riwayat XP: muat 10 baris berikutnya
            loadMoreXp: async function() {
              this.xpLoadingMore = true; this.xpMoreError = '';
              try {
                var res = await fetch('/api/user/xp-history?offset=' + this.xpHistory.items.length, { credentials: 'include' });
                if (!res.ok) throw new Error();
                var page = await res.json();
                this.xpHistory.items = this.xpHistory.items.concat(page.items);
                this.xpHistory.hasMore = page.hasMore;
              } catch (err) {
                this.xpMoreError = 'Riwayat gagal dimuat. Coba lagi.';
              }
              this.xpLoadingMore = false;
            },

            // Nama, ikon, dan warna tiap sumber XP
            xpSource: function(source) {
              switch(source) {
                case 'GAME': return { label: 'Game', icon: 'bi-controller', color: 'bg-primary/10 text-primary', bar: 'bg-primary' };
                case 'JURNAL': return { label: 'Jurnal', icon: 'bi-journal-text', color: 'bg-success/10 text-success', bar: 'bg-success' };
                case 'DUEL': return { label: 'Quiz Duel', icon: 'bi-trophy-fill', color: 'bg-accent/10 text-accent', bar: 'bg-accent' };
                case 'MISI': return { label: 'Misi harian', icon: 'bi-bullseye', color: 'bg-highlight/30 text-primary', bar: 'bg-highlight' };
                default: return { label: 'Sebelumnya', icon: 'bi-clock-history', color: 'bg-slate-100 text-slate-500', bar: 'bg-slate-300' };
              }
            },

            xpPercent: function(total) {
              var sum = this.xpHistory.bySource.reduce(function(a, r) { return a + r.total; }, 0);
              return sum > 0 ? Math.max(2, Math.round(total * 100 / sum)) : 0;
            },

            formatDateTime: function(dateStr) {
              if (!dateStr) return '';
              return new Date(dateStr).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            },

            kotaBadgeInfo: function(badge) {
              var info = {
                SAHABAT_WARGA: { title: 'Sahabat Warga', icon: 'bi-people-fill', detail: 'Bicara dengan semua warga Logos World' },
                PEZIARAH: { title: 'Peziarah', icon: 'bi-geo-alt-fill', detail: 'Mengunjungi semua tempat di Logos World' },
                PEZIARAH_GERBANG: { title: 'Peziarah Gerbang', icon: 'bi-shield-check', detail: 'Mendapat cap di keempat gerbang Logos World' },
                PENJAGA_GULUNGAN: { title: 'Penjaga Gulungan', icon: 'bi-journal-bookmark-fill', detail: 'Mengumpulkan semua potongan Koleksi Gulungan di Logos World' }
              };
              return info[badge] || { title: badge, icon: 'bi-award-fill', detail: 'Lencana Logos World' };
            },
            formatShortDate: function(dateStr) {
              if (!dateStr) return '';
              return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
            },

            formatDate: function(dateStr) {
              if (!dateStr) return '';
              return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
            },

            // Nama lencana yang ramah (bukan kode dari database)
            getBadgeName: function(type) {
              switch(type) {
                case 'MATERI_TEKS_SELESAI': return 'Selesai Membaca';
                case 'MATERI_VIDEO_SELESAI': return 'Selesai Menonton';
                default: return 'Lencana';
              }
            },

            // Ikon lencana (Bootstrap Icons, bukan emoji — lihat DESIGN_SYSTEM.md §07)
            getBadgeIcon: function(type) {
              switch(type) {
                case 'MATERI_TEKS_SELESAI': return 'bi-journal-check';
                case 'MATERI_VIDEO_SELESAI': return 'bi-camera-video-fill';
                default: return 'bi-trophy-fill';
              }
            }
          }
        });
      });
    </script>

    <div x-data="userDashboard()" class="space-y-8 pb-12">
      <!-- Header -->
      <div class="bg-gradient-to-r from-primary to-blue-800 rounded-3xl p-8 shadow-xl text-white relative overflow-hidden">
        <div class="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <div class="relative z-10">
          <h1 class="text-3xl font-black mb-2">Halo, ${escapeHtml(username)}! 👋</h1>
          <p class="text-blue-100 font-medium">Siap melanjutkan petualangan Alkitab hari ini?</p>
        </div>
      </div>

      <!-- Loading State -->
      <template x-if="loading">
        <div class="flex justify-center items-center py-20">
          <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </template>

      <template x-if="!loading && !error">
        <div class="space-y-8">
          <!-- Gamification Cards -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <!-- Card 1 -->
            <div class="bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all flex items-center gap-4">
              <div class="bg-primary/10 p-3 rounded-xl text-primary text-2xl"><i class="bi bi-controller"></i></div>
              <div>
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Dimainkan</p>
                <p class="text-xl font-black text-primary" x-text="stats.totalPlayed"></p>
              </div>
            </div>
            <!-- Card 2 -->
            <div class="bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all flex items-center gap-4">
              <div class="bg-green-100 p-3 rounded-xl text-green-600 text-2xl"><i class="bi bi-patch-check-fill"></i></div>
              <div>
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Selesai</p>
                <p class="text-xl font-black text-primary" x-text="stats.completedCount"></p>
              </div>
            </div>
            <!-- Card 3 -->
            <div class="bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all flex items-center gap-4">
              <div class="bg-highlight p-3 rounded-xl text-primary text-2xl"><i class="bi bi-lightning-charge-fill"></i></div>
              <div>
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Total XP</p>
                <p class="text-xl font-black text-primary" x-text="stats.totalXp + ' XP'"></p>
                <a href="#riwayat-xp" class="text-[10px] font-bold text-accent hover:underline">Lihat riwayat</a>
              </div>
            </div>
            <!-- Card 4 -->
            <div class="bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all flex items-center gap-4">
              <div class="bg-accent/10 p-3 rounded-xl text-accent text-2xl"><i class="bi bi-fire"></i></div>
              <div>
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Beruntun</p>
                <p class="text-xl font-black text-primary" x-text="stats.dailyStreak + ' Hari'"></p>
                <!-- Hari libur streak: didapat setiap kelipatan 7 hari beruntun (maks. 2), terpakai otomatis bila bolos -->
                <p class="text-[10px] font-bold cursor-help" :class="stats.terlindungi ? 'text-accent' : 'text-success'" x-show="stats.hariLibur > 0 || stats.terlindungi"
                  :title="'Hari libur didapat setiap 7 hari beruntun (paling banyak 2). Bila suatu hari tidak bermain, hari libur terpakai otomatis dan streak tidak putus.'">
                  <i class="bi bi-shield-check"></i> <span x-text="stats.terlindungi ? 'Main hari ini, hari libur menjaga streak' : stats.hariLibur + ' hari libur'"></span>
                </p>
                <p class="text-[10px] font-bold text-slate-400" x-show="stats.hariLibur === 0 && !stats.terlindungi && stats.dailyStreak > 0"
                  x-text="'Hari libur di ' + (Math.floor(stats.dailyStreak / 7) + 1) * 7 + ' hari'"></p>
              </div>
            </div>
          </div>

          <!-- Misi harian Logos World (sama dengan panel Misi di Kota) -->
          <template x-if="missions">
            <section class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100" aria-labelledby="misi-dashboard-title">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
                <h3 id="misi-dashboard-title" class="text-sm font-black text-primary uppercase tracking-widest flex items-center gap-2">
                  <div class="w-1.5 h-4 bg-highlight rounded-full"></div> Misi Hari Ini
                </h3>
                <span class="text-xs font-black px-3 py-1 rounded-full" :class="missions.bonus ? 'bg-success/10 text-success' : 'bg-highlight/30 text-primary'"
                      x-text="missions.bonus ? 'Semua selesai · ' + missions.xpToday + ' XP hari ini' : missionsDone() + ' dari ' + missions.missions.length + ' selesai · ' + missions.xpToday + ' XP hari ini'"></span>
              </div>
              <template x-if="missions.finished && missions.finished.length">
                <p class="mb-4 rounded-xl bg-success/10 text-success text-xs font-bold px-4 py-2.5" role="status">
                  <i class="bi bi-check-circle-fill"></i> <span x-text="'Misi selesai: ' + missions.finished.join(', ')"></span>
                </p>
              </template>
              <ol class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <template x-for="(m, i) in missions.missions" :key="m.key">
                  <li class="flex gap-3 rounded-xl border p-4" :class="m.done ? 'bg-success/5 border-success/30' : 'bg-slate-50/50 border-slate-100'">
                    <span class="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black" :class="m.done ? 'bg-success text-white' : 'bg-primary/10 text-primary'">
                      <template x-if="m.done"><i class="bi bi-check-lg"></i></template>
                      <template x-if="!m.done"><span x-text="i + 1"></span></template>
                    </span>
                    <div class="flex-1 min-w-0">
                      <div class="flex items-baseline justify-between gap-2">
                        <p class="text-sm font-bold" :class="m.done ? 'text-slate-500 line-through' : 'text-slate-800'" x-text="m.title"></p>
                        <span class="shrink-0 text-[11px] font-black" :class="m.done ? 'text-success' : 'text-accent'" x-text="m.done ? 'Selesai' : m.progress + '/' + m.target"></span>
                      </div>
                      <p class="text-xs text-slate-500 mt-1 leading-snug" x-text="m.hint"></p>
                    </div>
                  </li>
                </template>
              </ol>
              <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p class="text-xs text-slate-500">Setiap misi <b class="text-primary" x-text="'+' + missions.missionXp + ' XP'"></b>, bonus <b class="text-primary" x-text="'+' + missions.bonusXp + ' XP'"></b> bila ketiganya selesai. Misi berganti setiap hari.</p>
                <a href="/kota" class="inline-flex items-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent-hover text-white font-black text-xs rounded-xl transition-colors shadow-md">
                  <i class="bi bi-buildings"></i> <span x-text="missions.bonus ? 'Jelajahi Logos World' : 'Kerjakan di Logos World'"></span>
                </a>
              </div>
            </section>
          </template>

          <!-- Kemampuanku (tahap 11): persen benar per bentuk soal, tema terkuat/terlemah, saran gedung -->
          <template x-if="kemampuan">
            <section id="kemampuan" class="scroll-mt-24 bg-white rounded-2xl p-6 shadow-lg border border-slate-100" aria-labelledby="kemampuan-title">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
                <h3 id="kemampuan-title" class="text-sm font-black text-primary uppercase tracking-widest flex items-center gap-2">
                  <div class="w-1.5 h-4 bg-highlight rounded-full"></div> Kemampuanku
                </h3>
                <span class="text-xs font-black px-3 py-1 rounded-full bg-primary/10 text-primary" x-text="kemampuan.total + ' soal dijawab di gedung Kota'"></span>
              </div>

              <template x-if="!kemampuan.cukup">
                <div class="text-center py-6 max-w-md mx-auto">
                  <div class="mx-auto h-14 w-14 rounded-2xl bg-highlight text-primary flex items-center justify-center text-3xl"><i class="bi bi-radar"></i></div>
                  <p class="mt-3 font-bold text-slate-700">Grafik kemampuanmu muncul setelah menjawab ${MIN_GRAFIK} soal di gedung Kota.</p>
                  <div class="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full bg-accent rounded-full" :style="'width:' + Math.min(100, kemampuan.total * ${100 / MIN_GRAFIK}) + '%'"></div></div>
                  <p class="mt-1 text-xs text-slate-500" x-text="kemampuan.total + ' dari ${MIN_GRAFIK} soal'"></p>
                  <a href="/kota?ke=GERBANG" class="mt-4 inline-flex items-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent-hover text-white font-black text-xs rounded-xl transition-colors shadow-md"><i class="bi bi-play-fill"></i> Mulai di Penjaga Gerbang</a>
                </div>
              </template>

              <template x-if="kemampuan.cukup">
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  <div class="relative h-64 sm:h-72">
                    <canvas id="kemampuanCanvas" role="img" aria-label="Grafik radar persen jawaban benar per bentuk soal. Angkanya juga tertulis di daftar sebelah."></canvas>
                  </div>
                  <div class="space-y-5">
                    <ul class="space-y-3">
                      <template x-for="b in kemampuan.perBentuk" :key="b.bentuk">
                        <li>
                          <div class="flex items-baseline justify-between gap-2">
                            <p class="text-sm font-bold text-slate-800"><span x-text="b.label"></span> <span class="text-[11px] font-semibold text-slate-400" x-text="'· ' + b.gedung"></span></p>
                            <span class="shrink-0 text-xs font-black" :class="b.persen === null ? 'text-slate-400' : 'text-primary'" x-text="b.persen === null ? 'Belum dicoba' : b.persen + '% benar'"></span>
                          </div>
                          <div class="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full" :class="warnaPersen(b.persen)" :style="'width:' + (b.persen || 0) + '%'"></div></div>
                          <p class="mt-0.5 text-[11px] text-slate-400" x-show="b.dijawab" x-text="b.benar + ' benar dari ' + b.dijawab + ' soal'"></p>
                        </li>
                      </template>
                    </ul>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3" x-show="kemampuan.temaKuat.length || kemampuan.temaLemah.length">
                      <div class="rounded-xl bg-success/5 border border-success/20 p-3" x-show="kemampuan.temaKuat.length">
                        <p class="text-[10px] font-black uppercase tracking-widest text-success mb-1.5"><i class="bi bi-hand-thumbs-up-fill"></i> Tema terkuat</p>
                        <ul class="space-y-1">
                          <template x-for="t in kemampuan.temaKuat" :key="t.label + t.tema">
                            <li class="flex justify-between gap-2 text-xs"><span class="text-slate-700 font-semibold truncate" :title="t.label" x-text="t.tema"></span><span class="shrink-0 font-black text-success" x-text="t.persen + '%'"></span></li>
                          </template>
                        </ul>
                      </div>
                      <div class="rounded-xl bg-error/5 border border-error/20 p-3" x-show="kemampuan.temaLemah.length">
                        <p class="text-[10px] font-black uppercase tracking-widest text-error mb-1.5"><i class="bi bi-arrow-repeat"></i> Perlu dilatih</p>
                        <ul class="space-y-1">
                          <template x-for="t in kemampuan.temaLemah" :key="t.label + t.tema">
                            <li class="flex justify-between gap-2 text-xs"><span class="text-slate-700 font-semibold truncate" :title="t.label" x-text="t.tema"></span><span class="shrink-0 font-black text-error" x-text="t.persen + '%'"></span></li>
                          </template>
                        </ul>
                      </div>
                    </div>

                    <template x-if="kemampuan.saran">
                      <div class="rounded-xl bg-highlight/20 border border-highlight p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                        <p class="flex-1 text-sm text-slate-700"><i class="bi bi-lightbulb-fill text-accent"></i>
                          <span x-text="kemampuan.saran.alasan === 'BELUM' ? 'Kamu belum pernah mencoba ' + kemampuan.saran.gedung + '. Yuk, coba!' : 'Latih lagi di ' + kemampuan.saran.gedung + ': bentuk soal ini paling sering kamu jawab salah.'"></span></p>
                        <a :href="'/kota?ke=' + kemampuan.saran.ke" class="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent-hover text-white font-black text-xs rounded-xl transition-colors shadow-md"><i class="bi bi-signpost-split-fill"></i> <span x-text="'Ke ' + kemampuan.saran.gedung"></span></a>
                      </div>
                    </template>
                  </div>
                </div>
              </template>
            </section>
          </template>

          <!-- Section 2: Activity & Recommended -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Left: Resume Project -->
            <div class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100">
              <h3 class="text-sm font-black text-primary uppercase tracking-widest mb-6 flex items-center gap-2">
                <div class="w-1.5 h-4 bg-highlight rounded-full"></div> Lanjutkan Belajar/Main
              </h3>
              
              <template x-if="resumeProject">
                <div class="border border-slate-100 rounded-xl p-5 hover:shadow-md transition-all bg-slate-50/50">
                  <div class="flex justify-between items-start mb-4">
                    <div>
                      <span class="text-[10px] font-black bg-blue-100 text-blue-700 px-2 py-1 rounded mb-2 inline-block" x-text="resumeProject.type"></span>
                      <h4 class="font-bold text-slate-800 text-lg line-clamp-1" x-text="resumeProject.title"></h4>
                    </div>
                  </div>
                  
                  <div class="space-y-2 mb-6">
                    <div class="flex justify-between text-xs font-bold text-slate-500">
                      <span>Progress</span>
                      <span x-text="resumeProject.scrollPercentage + '%'"></span>
                    </div>
                    <div class="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div class="bg-primary h-2 rounded-full transition-all duration-500" :style="'width: ' + resumeProject.scrollPercentage + '%'"></div>
                    </div>
                  </div>
                  
                  <a :href="'/materi/' + resumeProject.projectId" 
                     class="block w-full py-3 px-4 bg-primary hover:bg-blue-900 text-white font-black text-sm text-center rounded-xl transition-all shadow-md">
                    LANJUTKAN SEKARANG
                  </a>
                </div>
              </template>
              
              <template x-if="!resumeProject">
                <div class="flex flex-col items-center justify-center py-10 text-center">
                  <div class="text-4xl mb-3 text-slate-300"><i class="bi bi-bullseye"></i></div>
                  <p class="text-sm font-bold text-slate-500 mb-1">Tidak ada materi yang tertunda</p>
                  <p class="text-xs text-slate-400">Ayo mulai pelajari materi baru!</p>
                </div>
              </template>
            </div>

            <!-- Right: Recommended -->
            <div class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100">
              <h3 class="text-sm font-black text-primary uppercase tracking-widest mb-6 flex items-center gap-2">
                <div class="w-1.5 h-4 bg-emerald-500 rounded-full"></div> Rekomendasi Untukmu
              </h3>
              
              <div class="space-y-4">
                <template x-for="proj in recommendedProjects" :key="proj.id">
                  <div class="flex items-center gap-4 p-3 border border-slate-100 rounded-xl hover:bg-slate-50 transition-colors">
                    <div class="w-16 h-16 rounded-lg bg-slate-200 overflow-hidden shrink-0">
                      <div class="w-full h-full flex items-center justify-center text-slate-400 text-2xl"><i class="bi bi-book-half"></i></div>
                    </div>
                    <div class="flex-1 min-w-0">
                      <span class="text-[10px] font-black uppercase text-slate-400">#Materi</span>
                      <h4 class="font-bold text-slate-800 text-sm truncate" x-text="proj.title"></h4>
                    </div>
                    <a :href="'/materi/' + proj.id" class="px-3 py-2 bg-slate-100 hover:bg-primary hover:text-white text-primary font-black text-[10px] rounded-lg transition-colors whitespace-nowrap">
                      BACA
                    </a>
                  </div>
                </template>
                <template x-if="recommendedProjects.length === 0">
                  <p class="text-sm text-slate-500 text-center py-4">Belum ada rekomendasi saat ini.</p>
                </template>
              </div>
            </div>
          </div>

          <!-- Riwayat XP: dari mana saja XP pemain berasal -->
          <section id="riwayat-xp" class="scroll-mt-24 bg-white rounded-2xl p-6 shadow-lg border border-slate-100" aria-labelledby="riwayat-xp-title">
            <h3 id="riwayat-xp-title" class="text-sm font-black text-primary uppercase tracking-widest mb-6 flex items-center gap-2">
              <div class="w-1.5 h-4 bg-highlight rounded-full"></div> Riwayat XP
            </h3>
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <!-- Kiri: jumlah per sumber + cara mendapat XP -->
              <div class="space-y-5">
                <div class="space-y-3" x-show="xpHistory.bySource.length > 0">
                  <template x-for="row in xpHistory.bySource" :key="row.source">
                    <div>
                      <div class="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                        <span class="flex items-center gap-1.5"><i class="bi" :class="xpSource(row.source).icon"></i><span x-text="xpSource(row.source).label"></span></span>
                        <span class="text-primary font-black" x-text="row.total + ' XP'"></span>
                      </div>
                      <div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full" :class="xpSource(row.source).bar" :style="'width:' + xpPercent(row.total) + '%'"></div></div>
                    </div>
                  </template>
                </div>
                <div class="rounded-xl bg-slate-50 border border-slate-100 p-4">
                  <p class="text-xs font-black text-primary mb-2 flex items-center gap-1.5"><i class="bi bi-lightbulb-fill text-highlight"></i> Cara menambah XP</p>
                  <ul class="space-y-1.5 text-xs text-slate-600">
                    <li class="flex gap-2"><i class="bi bi-shield-check text-primary"></i><span><b>Penjaga Gerbang &amp; Tembok Nehemia:</b> +2 XP per jawaban benar; +25 XP cap pertama di setiap gerbang, +10 XP ronde tembok sempurna.</span></li>
                    <li class="flex gap-2"><i class="bi bi-puzzle text-primary"></i><span><b>Lingkaran Ahli Taurat &amp; Gulungan Rusak:</b> +5 XP per kata baru di Kamus Kata, +10 XP bila tuntas.</span></li>
                    <li class="flex gap-2"><i class="bi bi-journal-text text-success"></i><span><b>Jurnal refleksi:</b> +20 XP, sekali untuk setiap materi (minimal 50 huruf).</span></li>
                    <li class="flex gap-2"><i class="bi bi-trophy-fill text-accent"></i><span><b>Menang Quiz Duel:</b> +100 XP.</span></li>
                    <li class="flex gap-2"><i class="bi bi-bullseye text-primary"></i><span><b>Misi harian Logos World:</b> +30 XP per misi, bonus +60 XP bila ketiganya selesai.</span></li>
                    <li class="flex gap-2"><i class="bi bi-calendar-event text-accent"></i><span><b>Acara Mingguan:</b> +50 XP untuk setiap paket acara yang diselesaikan, dan lencana acara bila semua paketnya selesai (bila minggu itu ada acara).</span></li>
                  </ul>
                  <a href="/kota" class="mt-3 inline-flex items-center gap-1.5 text-xs font-black text-accent hover:underline"><i class="bi bi-buildings"></i> Lihat misi hari ini di Logos World</a>
                </div>
              </div>
              <!-- Kanan: daftar riwayat terbaru -->
              <div class="lg:col-span-2">
                <template x-if="xpHistory.items.length === 0">
                  <div class="flex flex-col items-center justify-center py-10 text-center">
                    <div class="text-4xl mb-3 text-slate-300"><i class="bi bi-lightning-charge"></i></div>
                    <p class="text-sm font-bold text-slate-500 mb-1">Belum ada XP</p>
                    <p class="text-xs text-slate-400">Mainkan game, tulis jurnal, atau selesaikan misi harian untuk mendapat XP pertamamu.</p>
                  </div>
                </template>
                <ul class="divide-y divide-slate-100" x-show="xpHistory.items.length > 0">
                  <template x-for="item in xpHistory.items" :key="item.id">
                    <li class="flex items-center gap-3 py-3">
                      <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" :class="xpSource(item.source).color"><i class="bi" :class="xpSource(item.source).icon"></i></div>
                      <div class="flex-1 min-w-0">
                        <p class="text-sm font-bold text-slate-800 truncate" x-text="item.label"></p>
                        <p class="text-[11px] text-slate-400"><span x-text="xpSource(item.source).label"></span><span x-show="item.source !== 'AWAL'"> · <span x-text="formatDateTime(item.createdAt)"></span></span></p>
                      </div>
                      <span class="shrink-0 font-black text-sm text-success" x-text="'+' + item.amount + ' XP'"></span>
                    </li>
                  </template>
                </ul>
                <div class="mt-3 text-center" x-show="xpHistory.hasMore || xpMoreError">
                  <p class="text-xs font-bold text-error mb-2" x-show="xpMoreError" x-text="xpMoreError" role="status"></p>
                  <button type="button" @click="loadMoreXp()" :disabled="xpLoadingMore" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-primary hover:text-white text-primary font-black text-xs transition-colors disabled:opacity-60">
                    <span x-show="!xpLoadingMore">Tampilkan lebih banyak</span><span x-show="xpLoadingMore">Memuat…</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- Section 3: Leaderboard & Achievements -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Left: Leaderboard -->
            <div class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h3 class="text-sm font-black text-primary uppercase tracking-widest flex items-center gap-2">
                  <div class="w-1.5 h-4 bg-accent rounded-full"></div> Top 5 Leaderboard
                </h3>
                <!-- Pilihan peringkat: minggu ini (mulai Senin) atau total sepanjang waktu -->
                <div class="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-black" role="tablist" aria-label="Jenis peringkat">
                  <button type="button" role="tab" :aria-selected="lbTab === 'week'" @click="lbTab = 'week'" class="px-3 py-1.5 rounded-lg transition-colors" :class="lbTab === 'week' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-primary'">Minggu ini</button>
                  <button type="button" role="tab" :aria-selected="lbTab === 'total'" @click="lbTab = 'total'" class="px-3 py-1.5 rounded-lg transition-colors" :class="lbTab === 'total' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-primary'">Total</button>
                </div>
              </div>

              <!-- Juara minggu lalu (ditetapkan otomatis setiap Senin), terlihat oleh semua pemain -->
              <template x-if="lastWeek.champions.length > 0">
                <div class="mb-4 rounded-xl border border-highlight/60 bg-highlight/10 px-4 py-3">
                  <p class="text-[10px] font-black uppercase tracking-widest text-primary"><i class="bi bi-award-fill text-accent"></i> Juara minggu lalu <span class="font-bold normal-case tracking-normal text-slate-500" x-text="'(' + lastWeek.weekLabel + ')'"></span></p>
                  <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
                    <template x-for="c in lastWeek.champions" :key="c.rank">
                      <li class="flex items-center gap-1.5 text-sm font-bold text-slate-800 min-w-0" :title="'Juara ' + c.rank + ' · +' + c.xp + ' XP'">
                        <i class="bi bi-trophy-fill" :class="c.rank === 1 ? 'text-highlight' : c.rank === 2 ? 'text-slate-400' : 'text-accent'"></i>
                        <span class="truncate max-w-[9rem]" x-text="c.name"></span>
                        <span x-show="c.me" class="text-[10px] font-black text-accent uppercase">Kamu</span>
                      </li>
                    </template>
                  </ul>
                </div>
              </template>

              <div class="space-y-3">
                <template x-if="lbRows().length === 0">
                  <div class="py-8 text-center">
                    <div class="text-4xl text-slate-300 mb-2"><i class="bi bi-trophy"></i></div>
                    <p class="text-sm font-bold text-slate-500" x-text="lbTab === 'week' ? 'Belum ada yang mendapat XP minggu ini.' : 'Belum ada pemain di peringkat.'"></p>
                    <p class="text-xs text-slate-400" x-show="lbTab === 'week'">Selesaikan misi harian dan jadilah yang pertama!</p>
                  </div>
                </template>
                <template x-for="(user, index) in lbRows()" :key="lbTab + index">
                  <div class="flex items-center gap-4 p-3 rounded-xl border border-slate-50 relative overflow-hidden group hover:shadow-md transition-all"
                       :class="[index === 0 ? 'bg-amber-50 border-amber-100' : index === 1 ? 'bg-slate-50' : index === 2 ? 'bg-orange-50/50' : '', user.me ? 'ring-2 ring-accent/40' : '']">
                    <div class="w-8 font-black text-center" 
                         :class="index === 0 ? 'text-highlight text-xl' : index === 1 ? 'text-slate-400 text-xl' : index === 2 ? 'text-accent text-xl' : 'text-slate-300'">
                      <!-- Peringkat 1-3: piala emas/perak/perunggu (Highlight/abu-abu/Accent); selanjutnya nomor -->
                      <template x-if="index < 3"><i class="bi bi-trophy-fill" :title="'Peringkat ' + (index + 1)"></i></template>
                      <template x-if="index >= 3"><span x-text="'#' + (index + 1)"></span></template>
                    </div>
                    <div class="w-10 h-10 rounded-full bg-slate-200 overflow-hidden shadow-sm shrink-0">
                      <template x-if="user.avatarUrl">
                        <img :src="user.avatarUrl" :alt="user.name" class="w-full h-full object-cover" />
                      </template>
                      <template x-if="!user.avatarUrl">
                        <div class="w-full h-full flex justify-center items-center bg-slate-300 text-slate-500 font-bold" x-text="user.name.charAt(0)"></div>
                      </template>
                    </div>
                    <div class="flex-1 min-w-0">
                      <h4 class="font-bold text-sm text-slate-800 truncate" x-text="user.name"></h4>
                      <p x-show="user.me" class="text-[10px] font-black text-accent uppercase tracking-wider">Kamu</p>
                    </div>
                    <div class="font-black text-primary text-sm whitespace-nowrap" x-text="(lbTab === 'week' ? '+' : '') + user.totalXp + ' XP'"></div>
                  </div>
                </template>
              </div>
              <!-- Posisi pemain sendiri minggu ini -->
              <div x-show="lbTab === 'week'" class="mt-4 rounded-xl bg-slate-50 border border-slate-100 px-4 py-3 text-xs text-slate-600">
                <p class="font-bold text-primary" x-text="myWeek.rank ? 'Peringkatmu minggu ini: #' + myWeek.rank + ' · +' + myWeek.xp + ' XP' : 'Kamu belum mendapat XP minggu ini.'"></p>
                <p class="mt-0.5 text-slate-400" x-text="'Dihitung sejak ' + myWeek.sinceLabel + ', pukul 00.00 WITA. Peringkat mingguan mulai dari nol setiap Senin.'"></p>
              </div>
            </div>

            <!-- Right: Achievements -->
            <div id="koleksi-lencana" class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100 scroll-mt-24">
              <h3 class="text-sm font-black text-primary uppercase tracking-widest mb-6 flex items-center gap-2">
                <div class="w-1.5 h-4 bg-highlight rounded-full"></div> Koleksi Lencana
              </h3>
              
              <div class="grid grid-cols-4 gap-4">
                <!-- Lencana Juara Minggu (3 besar XP mingguan): emas / perak / perunggu -->
                <template x-for="champ in championBadges" :key="champ.weekLabel">
                  <div class="flex flex-col items-center group cursor-help" :title="'Juara ' + champ.rank + ' minggu ' + champ.weekLabel + ' · +' + champ.xp + ' XP'">
                    <div class="relative w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform mb-2 border-2"
                         :class="champ.rank === 1 ? 'bg-highlight/30 border-highlight text-primary' : champ.rank === 2 ? 'bg-slate-100 border-slate-300 text-slate-500' : 'bg-accent/10 border-accent/40 text-accent'">
                      <i class="bi bi-trophy-fill"></i>
                      <span class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white" x-text="champ.rank"></span>
                    </div>
                    <p class="text-[9px] font-black text-primary text-center leading-tight" x-text="'Juara ' + champ.rank + ' Minggu'"></p>
                    <p class="text-[9px] font-bold text-slate-400 text-center leading-tight" x-text="champ.weekLabel"></p>
                  </div>
                </template>
                <!-- Lencana Logos World: Sahabat Warga (semua warga), Peziarah (semua tempat), Peziarah Gerbang (cap keempat gerbang) -->
                <template x-for="kb in kotaBadges" :key="kb.badge">
                  <div class="flex flex-col items-center group cursor-help" :title="kotaBadgeInfo(kb.badge).detail + ' · ' + formatDate(kb.createdAt)">
                    <div class="w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform mb-2 border-2 bg-primary/10 border-primary/30 text-primary">
                      <i class="bi" :class="kotaBadgeInfo(kb.badge).icon"></i>
                    </div>
                    <p class="text-[9px] font-black text-primary text-center leading-tight" x-text="kotaBadgeInfo(kb.badge).title"></p>
                    <p class="text-[9px] font-bold text-slate-500 text-center leading-tight">Logos World</p>
                    <p class="text-[9px] font-bold text-slate-400 text-center leading-tight" x-text="formatShortDate(kb.createdAt)"></p>
                  </div>
                </template>
                <!-- Lencana Acara Mingguan: semua paket satu acara diselesaikan selama minggunya -->
                <template x-for="ab in acaraBadges" :key="'acara-' + ab.minggu">
                  <div class="flex flex-col items-center group cursor-help" :title="'Menyelesaikan semua paket acara ' + ab.nama + ' · ' + formatDate(ab.createdAt)">
                    <div class="w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform mb-2 border-2 bg-accent/10 border-accent/40 text-accent">
                      <i class="bi bi-calendar-event-fill"></i>
                    </div>
                    <p class="text-[9px] font-black text-primary text-center leading-tight line-clamp-2 break-words w-full" x-text="ab.nama"></p>
                    <p class="text-[9px] font-bold text-slate-500 text-center leading-tight">Acara Mingguan</p>
                    <p class="text-[9px] font-bold text-slate-400 text-center leading-tight" x-text="formatShortDate(ab.createdAt)"></p>
                  </div>
                </template>
                <template x-for="badge in unlockedBadges" :key="badge.id">
                  <div class="flex flex-col items-center group cursor-help" :title="getBadgeName(badge.achievementType) + (badge.projectTitle ? ': ' + badge.projectTitle : '') + ' · ' + formatDate(badge.claimedAt)">
                    <div class="w-14 h-14 bg-gradient-to-br from-amber-100 to-amber-200 border-2 border-amber-300 rounded-full flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform mb-2">
                      <i class="bi text-amber-600" :class="getBadgeIcon(badge.achievementType)"></i>
                    </div>
                    <p class="text-[9px] font-black text-primary text-center leading-tight" x-text="getBadgeName(badge.achievementType)"></p>
                    <p class="text-[9px] font-bold text-slate-500 text-center leading-tight line-clamp-2 break-words w-full" x-show="badge.projectTitle" x-text="badge.projectTitle"></p>
                    <p class="text-[9px] font-bold text-slate-400 text-center leading-tight" x-text="formatShortDate(badge.claimedAt)"></p>
                  </div>
                </template>
                <template x-if="unlockedBadges.length === 0 && championBadges.length === 0 && kotaBadges.length === 0 && acaraBadges.length === 0">
                  <div class="col-span-4 py-8 text-center">
                    <div class="text-4xl text-slate-300 mb-2"><i class="bi bi-award"></i></div>
                    <p class="text-sm text-slate-400 font-medium">Belum ada lencana. Terus bermain dan belajar!</p>
                  </div>
                </template>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  `;
};
