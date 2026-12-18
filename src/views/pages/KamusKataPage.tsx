import { GarisHias } from "../components/OrnamenAlkitab";
// Kamus Kata (alamat /kota/kamus, wajib login): semua kata yang sudah dikumpulkan pemain di gedung permainan Logos World
// (Lingkaran Ahli Taurat dan Gulungan Rusak), lengkap dengan penjelasan/ayatnya, plus riwayat permainan terakhir.
// Data dari GET /api/kota/kamus; semua teks ditampilkan lewat x-text.
export const KamusKataView = () => `
  <div x-data="kamusKata()" class="h-full overflow-y-auto">
    <div class="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-8 text-white">
      <div class="flex items-center justify-between gap-3 mb-6">
        <a href="/kota" class="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-bold"><i class="bi bi-arrow-left"></i> Kembali ke Kota</a>
        <a href="/kota" class="inline-flex items-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-3 py-2 text-sm font-bold"><i class="bi bi-buildings-fill"></i> Main di Logos World</a>
      </div>
      <p class="text-highlight text-xs font-black uppercase tracking-[0.3em]">Koleksi Pribadi</p>
      <h1 class="font-poppins font-bold text-3xl mt-1">Kamus Kata</h1>
      <div class="mt-2">${GarisHias("w-40 h-3")}</div>
      <p class="text-white/75 text-sm mt-2">Setiap kata yang kamu temukan di Gulungan Rusak atau kamu jawab bersama para Ahli Taurat tersimpan di sini bersama penjelasan dan ayatnya.</p>

      <div class="grid grid-cols-3 gap-3 mt-6">
        <div class="rounded-2xl bg-white/10 p-4"><p class="text-2xl font-black text-highlight" x-text="words.length"></p><p class="text-xs text-white/70">kata terkumpul</p></div>
        <div class="rounded-2xl bg-white/10 p-4"><p class="text-2xl font-black text-highlight" x-text="restoredScrolls"></p><p class="text-xs text-white/70">diskusi tuntas</p></div>
        <div class="rounded-2xl bg-white/10 p-4"><p class="text-2xl font-black text-highlight" x-text="clearedFloors"></p><p class="text-xs text-white/70">gulungan pulih</p></div>
      </div>

      <div class="mt-6 flex flex-col sm:flex-row gap-3">
        <div class="relative flex-1">
          <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
          <input type="text" x-model="query" placeholder="Cari kata..." class="w-full pl-9 pr-4 py-2.5 rounded-xl text-slate-800 text-sm outline-none focus:ring-2 focus:ring-highlight">
        </div>
        <div class="flex gap-2">
          <template x-for="f in filters" :key="f.key">
            <button type="button" @click="source = f.key" class="px-3 py-2 rounded-xl text-xs font-bold border"
                    :class="source === f.key ? 'bg-highlight text-primary border-highlight' : 'bg-white/5 text-white border-white/20'" x-text="f.label"></button>
          </template>
        </div>
      </div>

      <p x-show="loading" class="mt-6 text-white/70 text-sm">Memuat kamus...</p>
      <p x-show="error" class="mt-6 text-red-200 bg-error/30 rounded-xl p-3 text-sm" x-text="error" style="display:none"></p>
      <div x-show="!loading && !error && words.length === 0" class="mt-6 rounded-2xl bg-white/10 p-6 text-center text-sm text-white/80" style="display:none">
        Kamus masih kosong. Pergi ke <b>Rumah Penyalin</b> di Logos World (Halaman Para Penyalin, antara Pasar Kota dan Pasar Domba) untuk mulai mengumpulkan kata.
      </div>
      <p x-show="!loading && words.length > 0 && shown().length === 0" class="mt-6 text-white/70 text-sm" style="display:none">Tidak ada kata yang cocok.</p>

      <div class="grid sm:grid-cols-2 gap-3 mt-6">
        <template x-for="w in shown()" :key="w.word">
          <div class="rounded-2xl bg-white text-slate-800 p-4 shadow-lg">
            <div class="flex items-center justify-between gap-2">
              <p class="font-black tracking-widest text-primary" x-text="w.word"></p>
              <span class="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase whitespace-nowrap"
                    :class="w.source === 'TTS' ? 'bg-highlight/30 text-primary' : 'bg-blue-100 text-blue-800'"
                    x-text="w.source === 'TTS' ? 'Ahli Taurat' : 'Gulungan Rusak'"></span>
            </div>
            <p class="text-xs text-slate-500 mt-1" x-text="w.sourceTitle"></p>
            <p class="text-sm text-slate-700 mt-2" x-text="w.explanation"></p>
          </div>
        </template>
      </div>

      <div x-show="recent.length" class="mt-10" style="display:none">
        <h2 class="font-poppins font-semibold text-xl">Permainan Terakhir</h2>
        <div class="mt-3 rounded-2xl bg-white/10 divide-y divide-white/10">
          <template x-for="(r, i) in recent" :key="i">
            <div class="p-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <i class="bi" :class="r.game === 'GULUNGAN' ? 'bi-people-fill text-highlight' : 'bi-grid-3x3 text-highlight'"></i>
              <span class="font-bold flex-1 min-w-0 truncate" x-text="r.title"></span>
              <span class="text-highlight"><template x-for="n in 3" :key="n"><i class="bi" :class="n <= r.stars ? 'bi-star-fill' : 'bi-star text-white/30'"></i></template></span>
              <span class="text-white/70" x-text="r.score + '/' + r.maxScore + ' · ' + r.wordsFound + '/' + r.wordsTotal + ' kata · +' + r.xp + ' XP'"></span>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
  <script>
    function kamusKata() {
      return {
        loading: true, error: '', words: [], recent: [], restoredScrolls: 0, clearedFloors: 0, query: '', source: 'SEMUA',
        filters: [{ key: 'SEMUA', label: 'Semua' }, { key: 'TTS', label: 'Ahli Taurat' }, { key: 'WORD_SEARCH', label: 'Gulungan Rusak' }],
        async init() {
          try {
            const res = await fetch('/api/kota/kamus');
            if (res.status === 401) { window.location.href = '/?auth=masuk&kembali=/kota/kamus'; return; }
            const json = await res.json();
            if (!json.success) throw new Error(json.error);
            Object.assign(this, { words: json.words, recent: json.recent, restoredScrolls: json.restoredScrolls, clearedFloors: json.clearedFloors });
          } catch (e) { this.error = 'Gagal memuat Kamus Kata. Muat ulang halaman.'; }
          finally { this.loading = false; }
        },
        shown() {
          const q = this.query.trim().toUpperCase();
          return this.words.filter(w => (this.source === 'SEMUA' || w.source === this.source) && (!q || w.word.includes(q) || (w.explanation || '').toUpperCase().includes(q)));
        },
      };
    }
  </script>
`;
