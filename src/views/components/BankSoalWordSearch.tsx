// Halaman Bank Soal Word Search: satu kartu = satu tema berisi 8-12 kata beserta penjelasannya.
// Tim hanya menulis tema dan kata; grid disusun otomatis oleh gedung permainan di Kota Logos.
export const BankSoalWordSearchUI = () => {
  return `
    <div class="p-6 md:p-6 space-y-8" x-data="bankSoalWsData()">
      <!-- Header -->
      <div class="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 class="text-base md:text-lg font-bold text-primary font-poppins">Bank Soal Word Search</h1>
          <p class="text-sm text-slate-500 mt-1">Kelola tema dan daftar kata (8-12 kata per tema). Grid disusun otomatis saat dimainkan.</p>
        </div>
        <div class="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div class="relative w-full sm:w-64">
            <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input type="text" x-model="searchQuery" placeholder="Cari tema atau kata..." class="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary outline-none">
          </div>
          <div class="flex gap-2">
            <button x-show="selectedIds.length > 0" @click="deleteSelected()" class="p-2 text-sm bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors font-bold flex items-center gap-2 flex-1 justify-center sm:flex-none" x-transition>
              <i class="bi bi-trash"></i> <span x-text="'Hapus (' + selectedIds.length + ')'"></span>
            </button>
            <button @click="openFormModal()" class="p-2 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors font-bold flex items-center gap-2 shadow-md flex-1 justify-center sm:flex-none">
              <i class="bi bi-plus-lg"></i> Tambah Tema
            </button>
          </div>
        </div>
      </div>

      <!-- Saringan tingkat -->
      <div class="flex flex-wrap items-center gap-2">
        <template x-for="lv in ['SEMUA', 'MUDAH', 'SEDANG', 'SULIT']" :key="lv">
          <button @click="levelFilter = lv" class="px-3 py-1.5 rounded-full text-xs font-bold border transition-colors"
                  :class="levelFilter === lv ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'">
            <span x-text="lv === 'SEMUA' ? 'Semua' : lv.charAt(0) + lv.slice(1).toLowerCase()"></span>
            <span class="opacity-70" x-text="'(' + countLevel(lv) + ')'"></span>
          </button>
        </template>
        <label x-show="filteredList().length > 0" class="ml-auto flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
          <input type="checkbox" class="rounded text-primary focus:ring-primary cursor-pointer"
                 :checked="filteredList().length > 0 && selectedIds.length === filteredList().length"
                 @change="$event.target.checked ? selectedIds = filteredList().map(t => t.id) : selectedIds = []">
          Pilih semua
        </label>
      </div>

      <!-- Daftar tema -->
      <div x-show="loading" class="bg-white rounded-2xl border border-slate-100 p-5 text-center text-sm text-slate-500">Memuat data...</div>
      <div x-show="!loading && loadError" class="bg-red-50 rounded-2xl border border-red-100 p-5 text-center text-sm text-red-600" style="display:none">
        Gagal memuat data. <button @click="fetchData()" class="underline font-semibold">Coba lagi</button>
      </div>
      <div x-show="!loading && !loadError && themeList.length === 0" class="bg-white rounded-2xl border border-slate-100 p-5 text-center text-sm text-slate-500" style="display:none">Belum ada tema di Bank Soal Word Search.</div>
      <div x-show="!loading && themeList.length > 0 && filteredList().length === 0" class="bg-white rounded-2xl border border-slate-100 p-5 text-center text-sm text-slate-500" style="display:none">Tidak ada tema yang cocok.</div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <template x-for="t in filteredList()" :key="t.id">
          <div class="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 flex flex-col gap-3" :class="{'ring-2 ring-blue-200': selectedIds.includes(t.id)}">
            <div class="flex items-start gap-3">
              <input type="checkbox" class="mt-1 rounded text-primary focus:ring-primary cursor-pointer" :value="t.id" x-model="selectedIds">
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="font-bold text-primary text-sm" x-text="t.theme"></h3>
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide"
                        :class="{'bg-green-100 text-green-700': t.difficulty === 'MUDAH', 'bg-yellow-100 text-yellow-700': t.difficulty === 'SEDANG', 'bg-red-100 text-red-700': t.difficulty === 'SULIT'}"
                        x-text="t.difficulty"></span>
                  <span class="text-[10px] text-slate-400 font-semibold" x-text="t.words.length + ' kata'"></span>
                </div>
                <p x-show="t.description" class="text-xs text-slate-500 mt-1" x-text="t.description"></p>
              </div>
              <div class="flex gap-3 shrink-0">
                <button @click="openFormModal(t)" class="text-blue-500 hover:text-blue-700" title="Ubah"><i class="bi bi-pencil-square"></i></button>
                <button @click="deleteTheme(t.id)" class="text-red-500 hover:text-red-700" title="Hapus"><i class="bi bi-trash"></i></button>
              </div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <template x-for="w in t.words" :key="w.word">
                <button type="button" @click="openWord = (openWord === t.id + w.word ? '' : t.id + w.word)"
                        class="font-mono text-[11px] tracking-wider font-bold px-2 py-1 rounded border transition-colors"
                        :class="openWord === t.id + w.word ? 'bg-primary text-white border-primary' : 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100'"
                        :title="w.explanation" x-text="w.word"></button>
              </template>
            </div>
            <template x-for="w in t.words" :key="'e' + w.word">
              <p x-show="openWord === t.id + w.word" class="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5">
                <span class="font-bold font-mono" x-text="w.word + ': '"></span><span x-text="w.explanation"></span>
              </p>
            </template>
          </div>
        </template>
      </div>

      <!-- Form Modal -->
      <div x-show="showForm" class="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" style="display: none;" x-transition>
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
          <div class="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h3 class="text-lg font-bold text-primary" x-text="isEdit ? 'Ubah Tema Word Search' : 'Tambah Tema Word Search'"></h3>
            <button @click="showForm = false" class="text-slate-400 hover:text-red-500 text-xl">&times;</button>
          </div>
          <div class="p-5 overflow-y-auto space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block text-sm font-semibold text-slate-700 mb-1">Judul Tema</label>
                <input type="text" x-model="formData.theme" maxlength="255" class="w-full border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-highlight outline-none" placeholder="Contoh: Dua Belas Murid Yesus">
              </div>
              <div>
                <label class="block text-sm font-semibold text-slate-700 mb-1">Tingkat Kesulitan</label>
                <select x-model="formData.difficulty" class="w-full border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-highlight outline-none">
                  <option value="MUDAH">Mudah</option>
                  <option value="SEDANG">Sedang</option>
                  <option value="SULIT">Sulit</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-sm font-semibold text-slate-700 mb-1">Keterangan Tema (Opsional)</label>
              <input type="text" x-model="formData.description" class="w-full border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-highlight outline-none" placeholder="Kalimat pembuka yang dibaca pemain sebelum mencari kata">
            </div>
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="text-sm font-semibold text-slate-700">Daftar Kata <span class="font-normal text-slate-400" x-text="'(' + formData.words.length + ' dari 8-12)'"></span></label>
                <button type="button" @click="addWord()" :disabled="formData.words.length >= 12" class="text-xs font-bold text-primary hover:underline disabled:opacity-40 disabled:no-underline"><i class="bi bi-plus-lg"></i> Tambah Kata</button>
              </div>
              <p class="text-[10px] text-slate-400 mb-2">Kata: huruf saja, 3-12 huruf, otomatis kapital tanpa spasi. Penjelasan muncul saat pemain menemukan kata itu.</p>
              <div class="space-y-2">
                <template x-for="(w, i) in formData.words" :key="i">
                  <div class="flex flex-col sm:flex-row gap-2 sm:items-center bg-slate-50 rounded-lg p-2">
                    <span class="hidden sm:block text-[10px] text-slate-400 w-5 text-right" x-text="i + 1"></span>
                    <input type="text" x-model="w.word" @input="w.word = $event.target.value.replace(/[^A-Za-z]/g, '').toUpperCase()" maxlength="12"
                           class="sm:w-40 font-mono tracking-widest border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-highlight outline-none uppercase" placeholder="KATA">
                    <input type="text" x-model="w.explanation" class="flex-1 border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-highlight outline-none" placeholder="Penjelasan singkat + ayat">
                    <button type="button" @click="formData.words.splice(i, 1)" :disabled="formData.words.length <= 8" class="text-red-400 hover:text-red-600 disabled:opacity-30 self-end sm:self-auto" title="Hapus kata"><i class="bi bi-x-circle"></i></button>
                  </div>
                </template>
              </div>
            </div>
            <p x-show="formError" class="text-sm text-red-600 bg-red-50 rounded-lg p-2.5" x-text="formError"></p>
          </div>
          <div class="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
            <button @click="showForm = false" class="p-2 text-sm text-slate-600 bg-slate-200 rounded-lg hover:bg-slate-300 font-semibold">Batal</button>
            <button @click="submitForm()" :disabled="saving" class="p-2 text-sm text-white bg-primary rounded-lg hover:bg-blue-900 font-semibold disabled:opacity-50" x-text="saving ? 'Menyimpan...' : 'Simpan'"></button>
          </div>
        </div>
      </div>
    </div>

    <script>
      function bankSoalWsData() {
        const emptyWords = () => Array.from({ length: 8 }, () => ({ word: '', explanation: '' }));
        return {
          themeList: [],
          selectedIds: [],
          searchQuery: '',
          levelFilter: 'SEMUA',
          openWord: '',
          loading: true,
          loadError: false,
          showForm: false,
          isEdit: false,
          saving: false,
          formError: '',
          formData: { id: null, theme: '', description: '', difficulty: 'MUDAH', words: emptyWords() },
          init() { this.fetchData(); },
          countLevel(lv) {
            return lv === 'SEMUA' ? this.themeList.length : this.themeList.filter(t => t.difficulty === lv).length;
          },
          filteredList() {
            const q = this.searchQuery.trim().toLowerCase();
            return this.themeList.filter(t =>
              (this.levelFilter === 'SEMUA' || t.difficulty === this.levelFilter) &&
              (!q || t.theme.toLowerCase().includes(q) || t.words.some(w => w.word.toLowerCase().includes(q))));
          },
          async fetchData() {
            this.loading = true;
            this.loadError = false;
            try {
              const res = await fetch('/api/bank-soal/word-search');
              const json = await res.json();
              if (!json.success) throw new Error(json.error);
              this.themeList = json.data;
              this.selectedIds = this.selectedIds.filter(id => this.themeList.some(t => t.id === id));
            } catch (err) {
              console.error(err);
              this.loadError = true;
            } finally {
              this.loading = false;
            }
          },
          openFormModal(t = null) {
            this.isEdit = !!t;
            this.formError = '';
            this.formData = t
              ? { id: t.id, theme: t.theme, description: t.description || '', difficulty: t.difficulty, words: t.words.map(w => ({ ...w })) }
              : { id: null, theme: '', description: '', difficulty: 'MUDAH', words: emptyWords() };
            this.showForm = true;
          },
          addWord() {
            if (this.formData.words.length < 12) this.formData.words.push({ word: '', explanation: '' });
          },
          async submitForm() {
            this.formError = '';
            const words = this.formData.words.filter(w => w.word || w.explanation.trim());
            if (!this.formData.theme.trim()) { this.formError = 'Judul tema wajib diisi.'; return; }
            if (words.length < 8) { this.formError = 'Isi minimal 8 kata (sekarang ' + words.length + ').'; return; }
            this.saving = true;
            try {
              const url = this.isEdit ? '/api/bank-soal/word-search/' + this.formData.id : '/api/bank-soal/word-search';
              const res = await fetch(url, {
                method: this.isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...this.formData, words })
              });
              const json = await res.json().catch(() => ({}));
              if (json.success) {
                this.showForm = false;
                this.fetchData();
              } else {
                this.formError = json.error || 'Gagal menyimpan.';
              }
            } catch (err) {
              this.formError = 'Koneksi bermasalah, coba lagi.';
            } finally {
              this.saving = false;
            }
          },
          async deleteSelected() {
            if (!this.selectedIds.length || !confirm('Hapus ' + this.selectedIds.length + ' tema terpilih?')) return;
            try {
              const res = await fetch('/api/bank-soal/word-search/bulk-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: this.selectedIds })
              });
              if (!res.ok) throw new Error();
              this.selectedIds = [];
              this.fetchData();
            } catch (err) {
              alert('Gagal menghapus tema terpilih');
            }
          },
          async deleteTheme(id) {
            if (!confirm('Hapus tema ini beserta semua katanya?')) return;
            try {
              const res = await fetch('/api/bank-soal/word-search/' + id, { method: 'DELETE' });
              if (!res.ok) throw new Error();
              this.fetchData();
            } catch (err) {
              alert('Gagal menghapus tema');
            }
          }
        };
      }
    </script>
  `;
};
