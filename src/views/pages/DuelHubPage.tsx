import { GarisHias } from "../components/OrnamenAlkitab";
// Halaman "Arena Duel" di dashboard pemain: riwayat duel dan tombol ke Arena Duel di Logos World.
// Duel dibuat dan dimainkan di Kota (public/js/kota-duel.js); di sini hanya daftar dan tautan tantangan.
export const DuelHubPage = () => {
  return `
    <script>
      document.addEventListener('alpine:init', function () {
        Alpine.data('duelHub', function () {
          return {
            loading: true, duels: [], error: '', copied: '',
            init: async function () {
              try {
                const res = await fetch('/api/duels/my-duels', { credentials: 'include' });
                const json = await res.json();
                if (!res.ok || !json.success) throw new Error(json.error || 'Gagal memuat riwayat duel.');
                this.duels = json.data;
              } catch (e) {
                this.error = e.message || 'Gagal memuat riwayat duel. Periksa koneksi lalu muat ulang halaman.';
              } finally { this.loading = false; }
            },
            get waitingDuels() { return this.duels.filter(function (d) { return d.result === 'WAITING' && d.mine; }); },
            get historyDuels() { return this.duels.filter(function (d) { return d.result !== 'WAITING'; }); },
            myScore: function (d) { return (d.mine ? d.challengerScore : d.opponentScore) + ' / ' + d.total; },
            rival: function (d) { return d.mine ? (d.opponentName || '-') : d.challengerName; },
            copyLink: function (id) {
              var self = this, url = window.location.origin + '/duel/' + id;
              var done = function () { self.copied = id; setTimeout(function () { self.copied = ''; }, 2000); };
              if (navigator.clipboard) navigator.clipboard.writeText(url).then(done).catch(function () { window.prompt('Salin tautan ini:', url); });
              else window.prompt('Salin tautan ini:', url);
            }
          };
        });
      });
    </script>

    <div x-data="duelHub()" class="space-y-6">
      <div class="bg-gradient-to-r from-primary to-primary-dark rounded-3xl p-6 md:p-8 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <h2 class="text-2xl md:text-3xl font-heading font-black flex items-center gap-2"><i class="bi bi-lightning-charge-fill text-highlight"></i> Arena Duel</h2>
          <div class="mt-2">${GarisHias("w-40 h-3")}</div>
          <p class="mt-1 text-sm text-white/80">Duel dimainkan di Logos World. Temui penantang di Pasar Kota, pilih tema, jawab 10 soal, lalu bagikan tautan tantangan kepada temanmu. Pemenang mendapat +100 XP.</p>
        </div>
        <a href="/kota?duel=baru" class="shrink-0 inline-flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white px-6 py-3.5 rounded-xl font-black uppercase tracking-widest text-sm shadow-lg transition-colors">
          <i class="bi bi-buildings"></i> Ke Arena Duel
        </a>
      </div>

      <p x-show="error" x-text="error" class="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-bold text-error"></p>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 md:p-6">
          <h3 class="text-lg font-bold text-slate-800 mb-4 flex items-center gap-3">
            <span class="bg-accent/10 text-accent h-10 w-10 flex items-center justify-center rounded-xl text-lg"><i class="bi bi-hourglass-split"></i></span>
            Menunggu Lawan
          </h3>
          <div x-show="loading" class="text-center py-8 text-slate-400 font-bold tracking-widest uppercase text-xs"><i class="bi bi-arrow-repeat animate-spin"></i> Memuat…</div>
          <div class="space-y-3" x-show="!loading">
            <template x-for="duel in waitingDuels" :key="duel.id">
              <div class="p-4 rounded-2xl border-2 border-slate-100 bg-slate-50 flex justify-between items-center gap-3">
                <div class="min-w-0">
                  <p class="font-bold text-primary truncate" x-text="duel.quizTitle"></p>
                  <p class="text-xs text-slate-500 mt-1 font-medium">Jawaban benarmu: <span class="font-bold text-accent" x-text="myScore(duel)"></span></p>
                </div>
                <button type="button" @click="copyLink(duel.id)" class="shrink-0 px-4 py-2 bg-white border border-slate-200 hover:bg-primary hover:text-white hover:border-primary text-xs font-bold uppercase tracking-widest rounded-xl transition-colors">
                  <span x-text="copied === duel.id ? 'Tersalin' : 'Salin Tautan'"></span>
                </button>
              </div>
            </template>
            <div x-show="!waitingDuels.length" class="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-sm font-medium">Tidak ada duel yang menunggu lawan.</div>
          </div>
        </div>

        <div class="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 md:p-6">
          <h3 class="text-lg font-bold text-slate-800 mb-4 flex items-center gap-3">
            <span class="bg-success/10 text-success h-10 w-10 flex items-center justify-center rounded-xl text-lg"><i class="bi bi-clock-history"></i></span>
            Riwayat Duel
          </h3>
          <div x-show="loading" class="text-center py-8 text-slate-400 font-bold tracking-widest uppercase text-xs"><i class="bi bi-arrow-repeat animate-spin"></i> Memuat…</div>
          <div class="space-y-3" x-show="!loading">
            <template x-for="duel in historyDuels" :key="duel.id">
              <div class="p-4 rounded-2xl border-2 flex justify-between items-center gap-3"
                   :class="duel.result === 'MENANG' ? 'bg-green-50 border-green-200' : (duel.result === 'KALAH' ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-200')">
                <div class="min-w-0">
                  <p class="font-bold text-slate-800 truncate" x-text="duel.quizTitle"></p>
                  <p class="text-xs text-slate-500 truncate" x-text="'Lawan: ' + rival(duel)"></p>
                  <p class="text-xs mt-1 font-bold tracking-widest uppercase" :class="duel.result === 'MENANG' ? 'text-success' : (duel.result === 'KALAH' ? 'text-error' : 'text-muted')"
                     x-text="duel.result === 'MENANG' ? 'Kamu menang' : (duel.result === 'KALAH' ? 'Kalah' : 'Seri')"></p>
                </div>
                <div class="text-right shrink-0">
                  <p class="text-[9px] uppercase tracking-widest text-slate-400 font-bold mb-1">Benar</p>
                  <p class="font-black text-xl text-slate-700" x-text="myScore(duel)"></p>
                </div>
              </div>
            </template>
            <div x-show="!historyDuels.length" class="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-sm font-medium">Belum ada riwayat duel.</div>
          </div>
        </div>
      </div>
    </div>
  `;
};
