// Halaman Bank Soal: katalog soal terbit per Paket Soal (hanya dibaca). Satu komponen untuk keempat bentuk soal;
// data dari GET /api/bank-soal/katalog/:type. Semua isi soal ditulis lewat x-text (tidak ada HTML dari data).
export type BankKatalogType = "quiz" | "ftb" | "tts" | "word-search";

const LABEL: Record<BankKatalogType, { title: string; unit: string; game: string }> = {
  quiz: { title: "Bank Soal Quiz", unit: "soal", game: "Penjaga Gerbang" },
  ftb: { title: "Bank Soal Fill the Blank", unit: "soal", game: "Tembok Nehemia" },
  tts: { title: "Bank Soal TTS", unit: "soal", game: "Lingkaran Ahli Taurat" },
  "word-search": { title: "Bank Soal Word Search", unit: "tema", game: "Gulungan Rusak" },
};

// Daftar isi satu kelompok (paket atau soal lama), dibedakan per bentuk soal
const itemList = (type: BankKatalogType, listExpr: string, inPaket = false) => {
  const pill = `<span class="shrink-0 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide" :class="levelClass(it.difficulty)" x-text="levelName(it.difficulty)"></span>`;
  const body = type === "quiz" ? `
      <div class="flex items-start justify-between gap-3">
        <p class="text-sm font-semibold text-slate-800" x-text="(i + 1) + '. ' + it.question"></p>${pill}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <template x-for="(opt, o) in it.options" :key="o">
          <p class="text-xs rounded-lg px-2.5 py-1.5" :class="'ABCD'[o] === it.correctAnswer ? 'bg-green-50 text-green-700 font-bold' : 'bg-slate-50 text-slate-600'">
            <span x-text="'ABCD'[o] + '. ' + opt"></span><i x-show="'ABCD'[o] === it.correctAnswer" class="bi bi-check-lg ml-1"></i>
          </p>
        </template>
      </div>
      <p x-show="it.explanation" class="text-xs text-slate-500"><i class="bi bi-book-half text-accent"></i> <span x-text="it.explanation"></span></p>`
    : type === "ftb" ? `
      <div class="flex items-start justify-between gap-3">
        <p class="text-sm text-slate-800"><span x-text="(i + 1) + '. '"></span><template x-for="(part, p) in ftbParts(it.fullText)" :key="p"><span :class="part.blank ? 'font-bold text-accent underline decoration-dotted' : ''" x-text="part.t"></span></template></p>${pill}
      </div>
      <template x-for="(a, k) in it.answers" :key="k">
        <p class="text-xs text-slate-500"><span class="font-bold text-slate-700" x-text="a.word"></span> · <span x-text="a.explanation"></span></p>
      </template>`
    : type === "tts" ? `
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-sm text-slate-800" x-text="(i + 1) + '. ' + it.clue"></p>
          <p class="text-sm font-black tracking-widest text-accent mt-1" x-text="it.answer"></p>
        </div>${pill}
      </div>
      <p x-show="it.explanation" class="text-xs text-slate-500"><i class="bi bi-book-half text-accent"></i> <span x-text="it.explanation"></span></p>`
    : `
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          ${inPaket ? `<p class="text-xs font-bold text-slate-500">Daftar kata</p>` : `<p class="text-sm font-semibold text-slate-800" x-text="it.theme"></p>
          <p x-show="it.description" class="text-xs text-slate-500" x-text="it.description"></p>`}
        </div>${pill}
      </div>
      <ul class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <template x-for="(w, k) in it.words" :key="k">
          <li class="text-xs bg-slate-50 rounded-lg px-2.5 py-1.5"><span class="font-black tracking-widest text-primary" x-text="w.word"></span> <span class="text-slate-500" x-text="'· ' + w.explanation"></span></li>
        </template>
      </ul>`;
  return `
    <div class="divide-y divide-slate-100">
      <template x-for="(it, i) in ${listExpr}" :key="it.id">
        <div class="py-3 space-y-2">${body}
        </div>
      </template>
    </div>`;
};

export const BankSoalKatalogUI = (type: BankKatalogType) => {
  const label = LABEL[type];
  return `
    <div class="p-4 md:p-6 space-y-6" x-data="bankSoalKatalog('${type}')">
      <div class="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 class="text-base md:text-lg font-bold text-primary font-poppins">${label.title}</h1>
          <p class="text-sm text-slate-500 mt-1">Katalog soal yang sudah terbit, dimainkan di gedung ${label.game} Logos World. Soal masuk saat Paket Soal diterbitkan Ketua dan keluar saat paket ditarik.</p>
          <div x-show="loaded" class="flex flex-wrap gap-2 mt-3">
            <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-primary text-highlight" x-text="pakets.length + ' paket terbit'"></span>
            <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-600" x-text="paketTotal() + ' ${label.unit} dari paket'"></span>
            <span x-show="lama.total" class="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-500" x-text="lama.total + ' ${label.unit} lama'"></span>
          </div>
        </div>
        <div class="relative w-full md:w-72">
          <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
          <input type="text" x-model="search" placeholder="Cari paket atau isi soal..." class="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary outline-none">
        </div>
      </div>

      <div x-show="!loaded && !error" class="bg-white rounded-2xl border border-slate-100 p-6 text-center text-sm text-slate-500">Memuat katalog...</div>
      <div x-show="error" class="bg-red-50 border border-red-100 rounded-2xl p-4 text-sm text-red-600 flex items-center justify-between gap-3" style="display:none">
        <span x-text="error"></span>
        <button type="button" @click="load()" class="shrink-0 px-3 py-1.5 rounded-lg bg-white border border-red-200 font-bold text-xs">Coba lagi</button>
      </div>

      <template x-if="loaded">
        <div class="space-y-4">
          <div x-show="!pakets.length" class="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            <i class="bi bi-inbox text-2xl text-slate-300 block mb-2"></i>
            Belum ada Paket Soal yang terbit. Paket yang diterbitkan Ketua akan muncul di sini.
          </div>
          <p x-show="search && pakets.length && !visiblePakets().length" class="text-sm text-slate-500 text-center">Tidak ada paket yang cocok dengan pencarian.</p>

          <template x-for="p in visiblePakets()" :key="p.id">
            <div class="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <button type="button" @click="toggle(p.id)" class="w-full text-left p-4 md:p-5 flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors">
                <div class="min-w-0 space-y-1.5">
                  <p class="font-bold text-primary" x-text="p.title"></p>
                  <p class="text-xs text-slate-500"><i class="bi bi-person-check"></i> Disusun oleh <span class="font-semibold text-slate-700" x-text="p.penyusun"></span> · Ditinjau oleh <span class="font-semibold text-slate-700" x-text="p.peninjau"></span></p>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-primary text-highlight" x-text="p.total + ' ${label.unit}'"></span>
                    <template x-for="lv in levelsOf(p.counts)" :key="lv">
                      <span class="text-[10px] font-bold px-2 py-0.5 rounded" :class="levelClass(lv)" x-text="levelName(lv) + ' ' + p.counts[lv]"></span>
                    </template>
                    <span class="text-[10px] font-bold text-slate-400" x-text="'Terbit ' + dateText(p.terbit)"></span>
                  </div>
                </div>
                <i class="bi text-slate-400 mt-1" :class="isOpen(p.id) ? 'bi-chevron-up' : 'bi-chevron-down'"></i>
              </button>
              <div x-show="isOpen(p.id)" class="px-4 md:px-5 pb-4 border-t border-slate-100">
                <p x-show="p.description" class="text-xs text-slate-500 pt-3" x-text="p.description"></p>
                ${itemList(type, "filterItems(p.items, p.title)", true)}
              </div>
            </div>
          </template>

          <div x-show="lama.total" class="bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden">
            <button type="button" @click="toggle('lama')" class="w-full text-left p-4 md:p-5 flex items-start justify-between gap-3">
              <div class="space-y-1.5">
                <p class="font-bold text-slate-600">Soal lama (belum ditinjau)</p>
                <p class="text-xs text-slate-500">Dimasukkan sebelum alur Paket Soal. Tetap dimainkan di gedung, dan nanti dikelompokkan menjadi paket awal untuk ditinjau Pakar.</p>
                <div class="flex flex-wrap gap-1.5">
                  <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-200 text-slate-600" x-text="lama.total + ' ${label.unit}'"></span>
                  <template x-for="lv in levelsOf(lama.counts)" :key="lv">
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded" :class="levelClass(lv)" x-text="levelName(lv) + ' ' + lama.counts[lv]"></span>
                  </template>
                </div>
              </div>
              <i class="bi text-slate-400 mt-1" :class="isOpen('lama') ? 'bi-chevron-up' : 'bi-chevron-down'"></i>
            </button>
            <div x-show="isOpen('lama')" class="px-4 md:px-5 pb-4 border-t border-slate-200 bg-white">
              ${itemList(type, "lamaShown()")}
              <p x-show="search && !lamaMatches().length" class="py-3 text-sm text-slate-500">Tidak ada soal lama yang cocok dengan pencarian.</p>
              <button type="button" x-show="lamaMatches().length > lamaLimit" @click="lamaLimit += 50" class="mt-2 w-full py-2 rounded-lg border border-slate-200 text-xs font-bold text-primary hover:bg-slate-50" x-text="'Tampilkan lebih banyak (' + (lamaMatches().length - lamaLimit) + ' lagi)'"></button>
            </div>
          </div>
        </div>
      </template>
    </div>

    <script>
      document.addEventListener('alpine:init', () => {
        Alpine.data('bankSoalKatalog', (type) => ({
          type, loaded: false, error: '', search: '', pakets: [], lama: { total: 0, counts: {}, items: [] },
          open: {}, lamaLimit: 50,
          init() { this.load(); },
          async load() {
            this.error = '';
            try {
              const res = await fetch('/api/bank-soal/katalog/' + this.type);
              const json = await res.json();
              if (!res.ok || !json.success) throw new Error(json.error || 'Gagal memuat');
              this.pakets = json.pakets; this.lama = json.lama; this.loaded = true;
            } catch (e) { this.error = 'Katalog gagal dimuat. Periksa koneksi lalu coba lagi.'; }
          },
          toggle(key) { this.open[key] = !this.open[key]; },
          isOpen(key) { return !!this.open[key] || (!!this.search.trim() && key !== 'lama'); },
          paketTotal() { return this.pakets.reduce((n, p) => n + p.total, 0); },
          levelsOf(counts) { return ['MUDAH', 'SEDANG', 'SULIT', 'BONUS'].filter(lv => counts[lv]); },
          levelName(lv) { return { MUDAH: 'Mudah', SEDANG: 'Sedang', SULIT: 'Sulit', BONUS: 'Bonus' }[lv] || lv; },
          levelClass(lv) {
            return { MUDAH: 'bg-green-100 text-green-700', SEDANG: 'bg-yellow-100 text-yellow-700', SULIT: 'bg-red-100 text-red-700', BONUS: 'bg-primary/10 text-primary' }[lv] || 'bg-slate-100 text-slate-600';
          },
          dateText(d) { return d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'; },
          // Teks yang dicari dari satu soal
          textOf(it) {
            return [it.question, ...(it.options || []), it.fullText, it.clue, it.answer, it.theme, it.explanation, ...(it.words || []).map(w => w.word + ' ' + w.explanation)]
              .filter(Boolean).join(' ').toLowerCase();
          },
          filterItems(items, title) {
            const q = this.search.trim().toLowerCase();
            if (!q || String(title || '').toLowerCase().includes(q)) return items;
            return items.filter(it => this.textOf(it).includes(q));
          },
          visiblePakets() {
            const q = this.search.trim().toLowerCase();
            return q ? this.pakets.filter(p => p.title.toLowerCase().includes(q) || this.filterItems(p.items, '').length) : this.pakets;
          },
          lamaMatches() { return this.filterItems(this.lama.items, ''); },
          lamaShown() { return this.lamaMatches().slice(0, this.lamaLimit); },
          // "lahir di [Betlehem]." → potongan teks; kata dalam kurung siku ditandai sebagai kata rumpang
          ftbParts(text) {
            return String(text || '').split(/(\\[[^\\]]+\\])/).filter(Boolean)
              .map(t => t.startsWith('[') && t.endsWith(']') ? { t: t.slice(1, -1), blank: true } : { t, blank: false });
          },
        }));
      });
    </script>
  `;
};
