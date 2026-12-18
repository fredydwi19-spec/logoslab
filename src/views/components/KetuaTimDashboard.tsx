import { PaginasiBar } from "./Paginasi";
export const KetuaTimDashboard = () => {
  return `
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
    <script>
      document.addEventListener('alpine:init', function() {
        Alpine.data('kpiDash', function() {
          return {
            kpiLoading: true,
            kpiError: '',
            kpi: {},
            funnel: [],
            heatmap: [],
            trial: null,
            kolab: null,
            _chart: null,

            init: async function() {
              try {
                var res = await fetch('/api/dashboard/kpi-summary', { credentials: 'include' });
                if (!res.ok) throw new Error('HTTP ' + res.status + ' — Cek apakah Anda sudah login sebagai Ketua Tim');
                var json = await res.json();
                if (!json.success) throw new Error(json.error || 'Server error');
                var d = json.data;
                this.kpi     = d.kpiCards    || {};
                this.funnel  = d.funnelChart || [];
                this.heatmap = d.heatmap     || [];
                this.trial   = d.trial       || null;
                this.kolab   = d.kolaborasi  || null;
                this.kpiLoading = false;
                var self = this;
                this.$nextTick(function() { self.drawSpider(d.spiderChart || {}); });
              } catch(e) {
                console.error('[KPI Dashboard Error]', e.message);
                this.kpiError = e.message;
                this.kpiLoading = false;
              }
            },

            drawSpider: function(sd) {
              try {
                if (typeof Chart === 'undefined') { console.warn('Chart.js not ready'); return; }
                var canvas = document.getElementById('kpiSpiderCanvas');
                if (!canvas) return;
                if (this._chart) { this._chart.destroy(); this._chart = null; }
                var labels = sd.labels || ['Content Velocity','Expert Responsiveness','User Engagement','Passing Rate','Ragam Bentuk Soal'];
                var data   = sd.data   || [0,0,0,0,0];
                // Di layar HP label panjang dipecah per kata agar tidak terpotong di tepi grafik
                var isNarrow = window.innerWidth < 640;
                var chartLabels = isNarrow ? labels.map(function (l) { return String(l).split(' '); }) : labels;
                this._chart = new Chart(canvas, {
                  type: 'radar',
                  data: {
                    labels: chartLabels,
                    datasets: [{
                      label: 'Kinerja Platform',
                      data: data,
                      backgroundColor: 'rgba(26,35,126,0.15)',
                      borderColor: '#1A237E',
                      borderWidth: 2.5,
                      pointBackgroundColor: '#FFC107',
                      pointBorderColor: '#1A237E',
                      pointHoverBackgroundColor: '#FF5722',
                      pointRadius: 5,
                      pointHoverRadius: 7,
                      fill: true
                    }]
                  },
                  options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      r: {
                        beginAtZero: true,
                        max: 100,
                        ticks: { stepSize: 25, color: '#94a3b8', font: { size: 10 }, backdropColor: 'transparent' },
                        grid: { color: 'rgba(148,163,184,0.25)' },
                        angleLines: { color: 'rgba(148,163,184,0.3)' },
                        pointLabels: { color: '#1A237E', font: { size: isNarrow ? 10 : 11 } }
                      }
                    },
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        backgroundColor: '#1A237E',
                        titleColor: '#FFC107',
                        bodyColor: '#fff',
                        padding: 10,
                        cornerRadius: 8
                      }
                    }
                  }
                });
              } catch(e) { console.error('[Spider]', e); }
            },

            funnelPct: function(val) {
              if (!this.funnel || !this.funnel.length) return 0;
              var max = this.funnel[0] ? this.funnel[0].value : 0;
              return max > 0 ? Math.round((val / max) * 100) : 0;
            },

            // Batang per bulan: tinggi relatif terhadap bulan terbanyak
            monthPct: function(n) {
              var max = (this.trial && this.trial.perMonth || []).reduce(function(m, x) { return Math.max(m, x.count); }, 0);
              return max > 0 ? Math.max(6, Math.round((n / max) * 100)) : 0;
            },

            heatMax: function() {
              return this.heatmap.reduce(function(m, d) { return Math.max(m, d.count); }, 0);
            },

            heatColor: function(count) {
              var max = this.heatMax();
              if (max === 0 || count === 0) return '#EFF6FF';
              var r = count / max;
              if (r < 0.2) return '#DBEAFE';
              if (r < 0.4) return '#93C5FD';
              if (r < 0.6) return '#60A5FA';
              if (r < 0.8) return '#1D4ED8';
              return '#1A237E';
            },

            heatH: function(count) {
              var max = this.heatMax();
              if (max === 0) return 20;
              return Math.round((count / max) * 80) + 20;
            },

            fmtDate: function(s) {
              var days = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
              var d = new Date(s);
              return days[d.getDay()] + ' ' + d.getDate();
            }
          };
        });
      });
    </script>

    <div x-data="kpiDash()" class="space-y-6">

      <!-- SKELETON -->
      <template x-if="kpiLoading">
        <div class="space-y-6">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <template x-for="i in [1,2,3,4]" :key="i">
              <div class="bg-white rounded-2xl p-6 shadow-md border border-slate-100 animate-pulse h-28">
                <div class="h-3 bg-slate-200 rounded w-1/2 mb-4"></div>
                <div class="h-8 bg-slate-200 rounded w-1/3"></div>
              </div>
            </template>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="bg-white rounded-2xl p-6 shadow-md border border-slate-100 animate-pulse h-72"></div>
            <div class="bg-white rounded-2xl p-6 shadow-md border border-slate-100 animate-pulse h-72"></div>
          </div>
          <div class="bg-white rounded-2xl p-6 shadow-md border border-slate-100 animate-pulse h-40"></div>
        </div>
      </template>

      <!-- ERROR STATE -->
      <template x-if="!kpiLoading && kpiError">
        <div class="bg-red-50 border border-red-200 rounded-2xl p-5 text-center">
          <div class="text-lg mb-3 text-red-500"><i class="bi bi-exclamation-triangle"></i></div>
          <h3 class="text-base font-black text-red-700 mb-2">Gagal Memuat Dashboard</h3>
          <p class="text-sm text-red-500 font-medium" x-text="kpiError"></p>
          <button @click="kpiLoading=true; kpiError=''; init()" class="mt-4 bg-primary text-white text-xs font-black uppercase tracking-widest px-6 py-2 rounded-lg hover:bg-blue-900 transition-colors">Coba Lagi</button>
        </div>
      </template>

      <!-- DASHBOARD CONTENT -->
      <template x-if="!kpiLoading && !kpiError">
        <div class="space-y-6">

          <!-- KPI Cards -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">

            <div class="group bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden relative">
              <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-blue-400 rounded-t-2xl"></div>
              <div class="flex items-start justify-between">
                <div>
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Proyek Berjalan</p>
                  <p class="text-lg font-black text-primary leading-none" x-text="kpi.totalActiveProjects || 0"></p>
                  <p class="text-[10px] text-slate-400 mt-2 font-medium">Aktif saat ini</p>
                </div>
                <div class="bg-primary/10 p-3 rounded-xl group-hover:bg-primary transition-colors">
                  <svg class="h-6 w-6 text-primary group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                </div>
              </div>
            </div>

            <div class="group bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden relative">
              <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-accent to-orange-300 rounded-t-2xl"></div>
              <div class="flex items-start justify-between">
                <div>
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Revisi Kritis</p>
                  <p class="text-lg font-black leading-none"
                     :class="(kpi.criticalRevisionCount || 0) > 0 ? 'text-accent' : 'text-green-500'"
                     x-text="kpi.criticalRevisionCount || 0"></p>
                  <p class="text-[10px] text-slate-400 mt-2 font-medium">Belum direspons</p>
                </div>
                <div class="bg-orange-50 p-3 rounded-xl group-hover:bg-accent transition-colors">
                  <svg class="h-6 w-6 text-accent group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                </div>
              </div>
            </div>

            <div class="group bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden relative">
              <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-highlight to-yellow-300 rounded-t-2xl"></div>
              <div class="flex items-start justify-between">
                <div>
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Total Pengguna</p>
                  <p class="text-lg font-black text-highlight leading-none" x-text="kpi.totalUsers || 0"></p>
                  <p class="text-[10px] text-slate-400 mt-2 font-medium">Terdaftar di platform</p>
                </div>
                <div class="bg-yellow-50 p-3 rounded-xl group-hover:bg-highlight transition-colors">
                  <svg class="h-6 w-6 text-highlight group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                </div>
              </div>
            </div>

            <div class="group bg-white rounded-2xl p-5 shadow-lg border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden relative">
              <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-green-300 rounded-t-2xl"></div>
              <div class="flex items-start justify-between">
                <div>
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Live Online</p>
                  <div class="flex items-center gap-2">
                    <p class="text-lg font-black text-emerald-500 leading-none" x-text="kpi.liveUsers || 0"></p>
                    <span class="relative flex h-3 w-3 mt-1">
                      <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span class="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </span>
                  </div>
                  <p class="text-[10px] text-slate-400 mt-2 font-medium">15 menit terakhir</p>
                </div>
                <div class="bg-emerald-50 p-3 rounded-xl group-hover:bg-emerald-500 transition-colors">
                  <svg class="h-6 w-6 text-emerald-500 group-hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-9.9-2.829a5 5 0 010-7.07m7.072 0a5 5 0 010 7.07M13 12a1 1 0 11-2 0 1 1 0 012 0z"/></svg>
                </div>
              </div>
            </div>
          </div>

          <!-- Target uji coba (docs/PRD.md bagian 07) -->
          <section x-show="trial" class="bg-white rounded-2xl p-5 sm:p-6 shadow-lg border border-slate-100" aria-labelledby="trial-title">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1">
              <div class="h-6 w-1.5 bg-success rounded-full"></div>
              <h3 id="trial-title" class="text-sm font-black text-primary uppercase tracking-widest">Target Uji Coba</h3>
              <span class="text-[10px] font-black uppercase tracking-widest text-slate-400">Sampai <span x-text="trial && trial.deadlineLabel"></span></span>
            </div>
            <p class="text-xs text-slate-500 mb-5">Dihitung otomatis dari data yang tercatat di sistem. Minggu dihitung mulai Senin pukul 00.00 WITA.</p>

            <div class="grid grid-cols-1 md:grid-cols-2 md:items-start gap-4">
              <!-- Konten terbit -->
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div class="flex items-center gap-3">
                  <div class="shrink-0 w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><i class="bi bi-collection-play-fill"></i></div>
                  <div class="flex-1 min-w-0">
                    <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Paket soal &amp; materi terbit</p>
                    <p class="text-lg font-black text-primary leading-tight"><span x-text="trial && trial.published.value"></span><span class="text-sm text-slate-400"> / <span x-text="trial && trial.published.target"></span></span></p>
                  </div>
                  <template x-if="trial && trial.published.percent >= 100"><span class="shrink-0 rounded-full bg-success/10 text-success text-[10px] font-black uppercase tracking-widest px-2 py-1"><i class="bi bi-check-circle-fill"></i> Tercapai</span></template>
                </div>
                <div class="mt-3 h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label="Kemajuan konten terbit" :aria-valuenow="trial && trial.published.percent" aria-valuemin="0" aria-valuemax="100">
                  <div class="h-full rounded-full" :class="trial && trial.published.percent >= 100 ? 'bg-success' : 'bg-highlight'" :style="'width:' + (trial ? trial.published.percent : 0) + '%'"></div>
                </div>
                <p class="mt-2 text-[11px] text-slate-500"><span x-text="trial && trial.published.games"></span> paket soal · <span x-text="trial && trial.published.materi"></span> materi · lewat review Pakar dan Ketua</p>
              </div>

              <!-- Pemain terdaftar -->
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div class="flex items-center gap-3">
                  <div class="shrink-0 w-10 h-10 rounded-xl bg-yellow-50 text-highlight flex items-center justify-center"><i class="bi bi-people-fill"></i></div>
                  <div class="flex-1 min-w-0">
                    <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Pemain terdaftar</p>
                    <p class="text-lg font-black text-primary leading-tight"><span x-text="trial && trial.players.value"></span><span class="text-sm text-slate-400"> / <span x-text="trial && trial.players.target"></span></span></p>
                  </div>
                  <template x-if="trial && trial.players.percent >= 100"><span class="shrink-0 rounded-full bg-success/10 text-success text-[10px] font-black uppercase tracking-widest px-2 py-1"><i class="bi bi-check-circle-fill"></i> Tercapai</span></template>
                </div>
                <div class="mt-3 h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label="Kemajuan pemain terdaftar" :aria-valuenow="trial && trial.players.percent" aria-valuemin="0" aria-valuemax="100">
                  <div class="h-full rounded-full" :class="trial && trial.players.percent >= 100 ? 'bg-success' : 'bg-highlight'" :style="'width:' + (trial ? trial.players.percent : 0) + '%'"></div>
                </div>
                <p class="mt-2 text-[11px] text-slate-500">Akun Pengguna (bukan akun tim) · <span class="font-bold text-primary">+<span x-text="trial && trial.players.newThisWeek"></span></span> minggu ini</p>
              </div>

              <!-- Pemain aktif minggu ini -->
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div class="flex items-center gap-3">
                  <div class="shrink-0 w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center"><i class="bi bi-activity"></i></div>
                  <div class="flex-1 min-w-0">
                    <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Pemain aktif minggu ini</p>
                    <p class="text-lg font-black text-primary leading-tight"><span x-text="trial && trial.weeklyActive.value"></span><span class="text-sm text-slate-400"> / <span x-text="trial && trial.weeklyActive.target"></span></span></p>
                  </div>
                  <template x-if="trial && trial.weeklyActive.percent >= 100"><span class="shrink-0 rounded-full bg-success/10 text-success text-[10px] font-black uppercase tracking-widest px-2 py-1"><i class="bi bi-check-circle-fill"></i> Tercapai</span></template>
                </div>
                <div class="mt-3 h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label="Kemajuan pemain aktif minggu ini" :aria-valuenow="trial && trial.weeklyActive.percent" aria-valuemin="0" aria-valuemax="100">
                  <div class="h-full rounded-full" :class="trial && trial.weeklyActive.percent >= 100 ? 'bg-success' : 'bg-highlight'" :style="'width:' + (trial ? trial.weeklyActive.percent : 0) + '%'"></div>
                </div>
                <p class="mt-2 text-[11px] text-slate-500">Menyelesaikan minimal 1 permainan di gedung Kota atau 1 materi · minggu lalu: <span class="font-bold text-primary" x-text="trial && trial.weeklyActive.lastWeek"></span> pemain</p>
              </div>

              <!-- Semua konten lewat Pakar -->
              <div class="rounded-xl border p-4" :class="trial && trial.withoutPakar.count > 0 ? 'border-red-200 bg-red-50' : 'border-slate-100 bg-slate-50'">
                <div class="flex items-center gap-3">
                  <div class="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center" :class="trial && trial.withoutPakar.count > 0 ? 'bg-red-100 text-red-600' : 'bg-success/10 text-success'"><i class="bi bi-shield-check"></i></div>
                  <div class="flex-1 min-w-0">
                    <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Terbit tanpa persetujuan Pakar</p>
                    <p class="text-lg font-black leading-tight" :class="trial && trial.withoutPakar.count > 0 ? 'text-red-600' : 'text-success'" x-text="trial && trial.withoutPakar.count > 0 ? trial.withoutPakar.count + ' konten' : 'Tidak ada'"></p>
                  </div>
                  <template x-if="trial && trial.withoutPakar.count === 0"><span class="shrink-0 rounded-full bg-success/10 text-success text-[10px] font-black uppercase tracking-widest px-2 py-1"><i class="bi bi-check-circle-fill"></i> Aman</span></template>
                </div>
                <p x-show="trial && trial.withoutPakar.count === 0" class="mt-3 text-[11px] text-slate-500">Target: semua konten terbit sudah disetujui Pakar.</p>
                <div x-show="trial && trial.withoutPakar.count > 0" class="mt-3">
                  <p class="text-[11px] text-red-700">Konten ini terbit tanpa catatan persetujuan Pakar di riwayat review (bisa juga data lama sebelum riwayat dicatat). Mohon periksa:</p>
                  <ul class="mt-1.5 space-y-1">
                    <template x-for="item in (trial ? trial.withoutPakar.items : [])" :key="item.id">
                      <li class="text-xs font-bold text-red-700 truncate"><i class="bi bi-dot"></i><span x-text="item.title"></span></li>
                    </template>
                  </ul>
                  <p x-show="trial && trial.withoutPakar.count > trial.withoutPakar.items.length" class="mt-1 text-[11px] text-red-600">dan <span x-text="trial ? trial.withoutPakar.count - trial.withoutPakar.items.length : 0"></span> lainnya</p>
                </div>
              </div>
            </div>

            <!-- Dipantau: terbit per bulan dan lama pengerjaan -->
            <div class="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="md:col-span-2 rounded-xl border border-slate-100 p-4">
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Konten terbit per bulan (6 bulan terakhir)</p>
                <div class="flex items-end gap-2 h-28">
                  <template x-for="m in (trial ? trial.perMonth : [])" :key="m.key">
                    <div class="flex-1 h-full flex flex-col items-center justify-end gap-1">
                      <span class="text-[10px] font-black text-primary" x-text="m.count"></span>
                      <div class="w-full max-w-[2.5rem] rounded-t-md" :class="m.count > 0 ? 'bg-primary' : 'bg-slate-100'" :style="'height:' + (m.count > 0 ? monthPct(m.count) : 4) + '%'"></div>
                      <span class="text-[9px] font-bold text-slate-400 whitespace-nowrap" x-text="m.label"></span>
                    </div>
                  </template>
                </div>
              </div>
              <div class="rounded-xl border border-slate-100 p-4 flex flex-col">
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Rata-rata lama pengerjaan</p>
                <p class="mt-2 text-2xl font-black text-primary leading-none">
                  <span x-text="trial && trial.averageDays !== null ? (trial.averageDays < 1 ? '< 1' : String(trial.averageDays).replace('.', ',')) : '–'"></span>
                  <span class="text-sm font-bold text-slate-400" x-show="trial && trial.averageDays !== null">hari</span>
                </p>
                <p class="mt-2 text-[11px] text-slate-500 leading-snug">Dari penugasan dibuat sampai pertama kali terbit<span x-show="trial && trial.averageBasis > 0">, rata-rata dari <span x-text="trial && trial.averageBasis"></span> paket/materi</span>.</p>
                <p x-show="trial && trial.averageBasis === 0" class="mt-1 text-[11px] text-slate-500">Belum ada paket atau materi yang terbit lewat persetujuan Ketua.</p>
                <p x-show="trial && trial.undated > 0" class="mt-auto pt-2 text-[10px] text-slate-400"><span x-text="trial && trial.undated"></span> konten terbit tanpa catatan tanggal (data lama) tidak ikut dihitung.</p>
              </div>
            </div>
          </section>

          <!-- Kolaborasi tim (dari riwayat review): status paket, soal terbit, lama tiap tahap, kontribusi anggota -->
          <section x-show="kolab" class="bg-white rounded-2xl p-5 sm:p-6 shadow-lg border border-slate-100" aria-labelledby="kolab-title">
            <div class="flex flex-col md:flex-row md:items-center gap-3 mb-1">
              <div class="flex items-center gap-3 flex-1">
                <div class="h-6 w-1.5 bg-primary rounded-full"></div>
                <h3 id="kolab-title" class="text-sm font-black text-primary uppercase tracking-widest">Kolaborasi Tim</h3>
              </div>
              <div class="flex flex-wrap gap-2">
                <a href="/api/dashboard/kolaborasi.csv?jenis=paket" download class="inline-flex items-center gap-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white px-3 py-2 text-[11px] font-black uppercase tracking-widest transition-colors"><i class="bi bi-download"></i> CSV per paket</a>
                <a href="/api/dashboard/kolaborasi.csv?jenis=riwayat" download class="inline-flex items-center gap-1.5 rounded-lg border border-primary text-primary hover:bg-primary hover:text-white px-3 py-2 text-[11px] font-black uppercase tracking-widest transition-colors"><i class="bi bi-download"></i> CSV riwayat review</a>
                <a href="/api/dashboard/kolaborasi.csv?jenis=soal" download class="inline-flex items-center gap-1.5 rounded-lg border border-primary text-primary hover:bg-primary hover:text-white px-3 py-2 text-[11px] font-black uppercase tracking-widest transition-colors"><i class="bi bi-download"></i> CSV statistik soal</a>
                <a href="/api/dashboard/kolaborasi.csv?jenis=jawaban" download class="inline-flex items-center gap-1.5 rounded-lg border border-primary text-primary hover:bg-primary hover:text-white px-3 py-2 text-[11px] font-black uppercase tracking-widest transition-colors"><i class="bi bi-download"></i> CSV jawaban pemain</a>
              </div>
            </div>
            <p class="text-xs text-slate-500 mb-5">Dihitung dari riwayat review (kirim, revisi, setuju, terbit) dan jawaban pemain di gedung Kota. File CSV bisa dibuka di Excel atau Google Spreadsheet untuk bahan penelitian; di CSV jawaban pemain, nama pemain diganti kode.</p>

            <!-- Status paket dan materi -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <template x-for="grp in [{ key: 'paket', label: 'Paket Soal', icon: 'bi-collection' }, { key: 'materi', label: 'Materi', icon: 'bi-book-half' }]" :key="grp.key">
                <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3"><i class="bi" :class="grp.icon"></i> <span x-text="grp.label"></span> · <span x-text="kolab ? kolab[grp.key].total : 0"></span> total</p>
                  <div class="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                    <template x-for="st in [['draf','Draf','text-slate-500'],['reviewPakar','Di Pakar','text-primary'],['revisi','Revisi','text-accent'],['menungguKetua','Di Ketua','text-primary'],['terbit','Terbit','text-success'],['ditarik','Ditarik','text-error']]" :key="st[0]">
                      <div class="rounded-lg bg-white border border-slate-100 py-2">
                        <p class="text-lg font-black leading-none" :class="st[2]" x-text="kolab ? kolab[grp.key][st[0]] : 0"></p>
                        <p class="mt-1 text-[9px] font-bold uppercase tracking-wide text-slate-400" x-text="st[1]"></p>
                      </div>
                    </template>
                  </div>
                  <p x-show="kolab && kolab[grp.key].paketAwal" class="mt-2 text-[10px] text-slate-500"><i class="bi bi-archive"></i> Termasuk <span class="font-black" x-text="kolab ? kolab[grp.key].paketAwal : 0"></span> <span x-text="grp.key === 'materi' ? 'materi awal (draf yang disiapkan untuk ditinjau)' : 'paket awal dari soal Bank lama'"></span> (<span x-text="kolab ? kolab[grp.key].paketAwalTerbit : 0"></span> terbit). Konten awal tidak dihitung untuk target uji coba dan rata-rata penyusunan.</p>
                </div>
              </template>
            </div>

            <!-- Soal terbit di Bank per bentuk -->
            <p class="mt-5 text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Soal terbit di Bank Soal per bentuk</p>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <template x-for="b in (kolab ? kolab.soal : [])" :key="b.bentuk">
                <div class="rounded-xl border border-slate-100 p-3">
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400" x-text="b.label"></p>
                  <p class="text-xl font-black text-primary leading-tight"><span x-text="b.terbit"></span> <span class="text-xs font-bold text-slate-400" x-text="b.satuan"></span></p>
                  <p class="text-[10px] text-slate-400 mt-1">+ <span x-text="b.lama"></span> <span x-text="b.satuan"></span> lama, belum ditinjau</p>
                  <p class="text-[10px] font-bold text-primary mt-1"><i class="bi bi-controller"></i> <span x-text="b.dijawab ? 'Dijawab ' + b.dijawab + ' kali · ' + b.persenBenar + '% benar' : 'Belum dijawab pemain'"></span></p>
                </div>
              </template>
            </div>

            <!-- Lama tiap tahap -->
            <p class="mt-5 text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Rata-rata lama tiap tahap</p>
            <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <template x-for="t in (kolab ? [
                ['Penyusunan', kolab.tahap.penyusunan, 'penugasan sampai dikirim'],
                ['Review Pakar', kolab.tahap.reviewPakar, 'per kiriman'],
                ['Perbaikan', kolab.tahap.perbaikan, 'revisi sampai kirim lagi'],
                ['Review Ketua', kolab.tahap.reviewKetua, 'setelah Pakar setuju'],
                ['Sampai terbit', kolab.tahap.hariSampaiTerbit === null ? '–' : String(kolab.tahap.hariSampaiTerbit).replace('.', ',') + ' hari', kolab.tahap.jumlahTerbit + ' terbit'],
                ['Revisi / terbit', kolab.tahap.revisiPerTerbit === null ? '–' : String(kolab.tahap.revisiPerTerbit).replace('.', ',') + ' kali', 'Pakar + Ketua']
              ] : [])" :key="t[0]">
                <div class="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <p class="text-[10px] font-black uppercase tracking-widest text-slate-400" x-text="t[0]"></p>
                  <p class="text-base font-black text-primary leading-tight mt-1" x-text="t[1]"></p>
                  <p class="text-[10px] text-slate-400 mt-1" x-text="t[2]"></p>
                </div>
              </template>
            </div>

            <!-- Kontribusi per anggota tim -->
            <div class="mt-5 flex flex-wrap items-baseline gap-x-3 mb-2">
              <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Kontribusi anggota tim</p>
              <p class="text-[11px] text-slate-500"><span class="font-black text-primary" x-text="kolab ? kolab.kontributorAktif : 0"></span> dari <span x-text="kolab ? kolab.jumlahAnggota : 0"></span> anggota aktif 30 hari terakhir</p>
            </div>
            <div x-data="paginasi('ketua-kontribusi')">
            <div class="overflow-x-auto rounded-xl border border-slate-100">
              <table class="w-full min-w-[640px] text-left text-xs">
                <thead class="bg-slate-50 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  <tr>
                    <th class="p-3">Nama</th><th class="p-3">Peran</th><th class="p-3 text-center">Ditugaskan</th><th class="p-3 text-center">Terbit</th>
                    <th class="p-3 text-center">Revisi</th><th class="p-3">Rata-rata review</th><th class="p-3 text-center">Aksi 30 hari</th>
                  </tr>
                </thead>
                <tbody>
                  <template x-for="a in pgPotong(kolab ? kolab.anggota : [])" :key="a.name + a.role">
                    <tr class="border-t border-slate-100">
                      <td class="p-3 font-bold text-primary" x-text="a.name"></td>
                      <td class="p-3 text-slate-500" x-text="a.role === 'PAKAR' ? 'Pakar' : a.role === 'PEMBUAT_MATERI' ? 'Pembuat Materi' : 'Pembuat Soal'"></td>
                      <td class="p-3 text-center font-bold" x-text="a.ditugaskan"></td>
                      <td class="p-3 text-center font-bold text-success" x-text="a.terbit"></td>
                      <td class="p-3 text-center" x-text="a.role === 'PAKAR' ? a.revisiDiberikan + ' diberikan' : a.revisiDiterima + ' diterima'"></td>
                      <td class="p-3 text-slate-500" x-text="a.role === 'PAKAR' ? a.rataReviewPakar : '–'"></td>
                      <td class="p-3 text-center"><span class="inline-block min-w-[2rem] rounded-full px-2 py-0.5 font-black" :class="a.aksi30 > 0 ? 'bg-success/10 text-success' : 'bg-slate-100 text-slate-400'" x-text="a.aksi30"></span></td>
                    </tr>
                  </template>
                  <tr x-show="kolab && kolab.anggota.length === 0"><td colspan="7" class="p-4 text-center text-slate-400 italic">Belum ada anggota tim.</td></tr>
                </tbody>
              </table>
            </div>
            ${PaginasiBar("(kolab ? kolab.anggota : [])")}
            </div><!-- /paginasi -->
          </section>

          <!-- Spider Chart + Funnel -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100">
              <div class="flex items-center gap-3 mb-4">
                <div class="h-6 w-1.5 bg-primary rounded-full"></div>
                <h3 class="text-sm font-black text-primary uppercase tracking-widest">Indeks Performa Produksi</h3>
              </div>
              <p class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-4">Spider Chart — 5 Dimensi Kinerja</p>
              <div class="relative" style="height:280px">
                <canvas id="kpiSpiderCanvas"></canvas>
              </div>
            </div>

            <div class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100">
              <div class="flex items-center gap-3 mb-4">
                <div class="h-6 w-1.5 bg-accent rounded-full"></div>
                <h3 class="text-sm font-black text-primary uppercase tracking-widest">Alur Konversi Pengguna</h3>
              </div>
              <p class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-4">Funnel — Membuka Materi ke Klaim Achievement</p>
              <div class="space-y-3">
                <template x-for="(stage, idx) in funnel" :key="idx">
                  <div class="flex items-center gap-3">
                    <div class="text-[9px] font-black uppercase text-slate-500 w-36 shrink-0 text-right leading-tight" x-text="stage.label"></div>
                    <div class="flex-1 bg-slate-100 rounded-full h-8 overflow-hidden">
                      <div class="h-full rounded-full flex items-center justify-end pr-3"
                           :style="'width:' + funnelPct(stage.value) + '%;background-color:' + stage.color">
                        <span class="text-[10px] font-black text-white" x-text="stage.value"></span>
                      </div>
                    </div>
                    <div class="text-xs font-black text-slate-600 w-10 text-right" x-text="funnelPct(stage.value) + '%'"></div>
                  </div>
                </template>
                <div x-show="funnel.length === 0" class="text-center py-8 text-slate-400 text-sm italic">Belum ada data aktivitas pengguna.</div>
              </div>
            </div>
          </div>

          <!-- Heatmap -->
          <div class="bg-white rounded-2xl p-6 shadow-lg border border-slate-100">
            <div class="flex items-center gap-3 mb-4">
              <div class="h-6 w-1.5 bg-highlight rounded-full"></div>
              <h3 class="text-sm font-black text-primary uppercase tracking-widest">Intensitas Aktivitas 7 Hari Terakhir</h3>
            </div>
            <p class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-5">Heatmap — Pola Aktivitas Harian</p>
            <div class="flex items-end gap-2">
              <template x-for="(day, idx) in heatmap" :key="idx">
                <div class="flex flex-col items-center gap-1 flex-1">
                  <div class="relative w-full group cursor-default">
                    <div class="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-primary text-white text-[9px] font-black px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap pointer-events-none"
                         x-text="day.count + ' aktivitas'"></div>
                    <div class="w-full rounded-md transition-all duration-500"
                         :style="'height:' + heatH(day.count) + 'px;background-color:' + heatColor(day.count)"></div>
                  </div>
                  <div class="text-[9px] font-bold text-slate-400 text-center" x-text="fmtDate(day.date)"></div>
                  <div class="text-[9px] font-black text-primary" x-text="day.count"></div>
                </div>
              </template>
              <div x-show="heatmap.length === 0" class="w-full text-center py-8 text-slate-400 text-sm italic">Belum ada data minggu ini.</div>
            </div>
            <div class="flex items-center gap-2 mt-4 justify-end">
              <span class="text-[9px] text-slate-400 font-bold uppercase">Rendah</span>
              <div class="flex gap-1">
                <div class="w-4 h-4 rounded" style="background:#EFF6FF"></div>
                <div class="w-4 h-4 rounded" style="background:#BFDBFE"></div>
                <div class="w-4 h-4 rounded" style="background:#60A5FA"></div>
                <div class="w-4 h-4 rounded" style="background:#1D4ED8"></div>
                <div class="w-4 h-4 rounded" style="background:#1A237E"></div>
              </div>
              <span class="text-[9px] text-slate-400 font-bold uppercase">Tinggi</span>
            </div>
          </div>

        </div>
      </template>
    </div>
  `;
};
