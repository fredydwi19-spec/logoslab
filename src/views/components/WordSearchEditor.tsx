// Editor Word Search proyek: tim hanya menulis daftar kata (8-12) beserta penjelasannya dan memilih tingkat.
// Grid disusun otomatis oleh public/js/puzzle-grid.js — pratinjau di sini sama persis dengan yang disimpan server.
export const WordSearchEditorScript = () => `
  <script>
    (function() {
      const init = () => {
        if (typeof Alpine === 'undefined') return;
        if (Alpine.store('ws_editor_init')) return;
        Alpine.store('ws_editor_init', true);

        const emptyWords = () => Array.from({ length: 8 }, () => ({ word: '', explanation: '' }));
        const BANK_LEVEL = { MUDAH: 'EASY', SEDANG: 'MEDIUM', SULIT: 'HARD' };

        Alpine.data('wordSearchEditor', (project) => ({
        projectId: project ? project.id : null,
        words: [],
        grid: [],
        gridSize: 10,
        difficulty: 'EASY',
        previewError: '',
        saveError: '',
        isSaving: false,
        level: 1,
        levelCount: 1,
        savedSnapshot: '',
        // Ambil tema dari Bank Soal Word Search
        showBank: false,
        bankLoading: false,
        bankError: '',
        bankThemes: [],
        bankFilter: 'SEMUA',
        // Terbit bertahap: level <= publishedLevelCount dikunci saat game sudah terbit
        projectStatus: project ? project.status : null,
        levelReviewStatus: project ? project.levelReviewStatus : null,
        publishedLevelCount: project && project.status === 'PUBLISHED' ? (project.publishedLevelCount || 0) : 0,

        async init() {
          if (!this.projectId) return;
          await this.loadLevel(this.canEdit() && this.publishedLevelCount > 0 ? this.publishedLevelCount + 1 : 1);
          this.$watch('words', () => { this.saveError = ''; this.localSave(); this.refreshPreview(); });
          this.$watch('difficulty', () => { this.localSave(); this.refreshPreview(); });
        },

        // --- Level: satu daftar kata per level ---
        canEdit() {
          const editable = ['DRAFT', 'REVISI_PAKAR', 'REVISI_KETUA'];
          return editable.includes(this.projectStatus) || (this.projectStatus === 'PUBLISHED' && editable.includes(this.levelReviewStatus));
        },

        isLocked() {
          return !this.canEdit() || this.level <= this.publishedLevelCount;
        },

        draftKey() {
          return 'ws_editor_' + this.projectId + (this.level > 1 ? '_L' + this.level : '');
        },

        snapshot() {
          return JSON.stringify({ words: this.filledWords(), difficulty: this.difficulty });
        },

        isDirty() {
          return this.snapshot() !== this.savedSnapshot;
        },

        filledWords() {
          return this.words.filter(w => w.word || (w.explanation || '').trim());
        },

        async loadLevel(level) {
          this.saveError = '';
          try {
            const res = await fetch('/api/word-search/' + this.projectId + '?level=' + level);
            const json = await res.json();
            this.level = level;
            this.levelCount = Math.max(this.levelCount, json.levelCount || 1, level);
            if (json.success && json.data) {
              this.words = (json.data.words || []).map(w => ({ word: w.word || '', explanation: w.explanation || '' }));
              this.difficulty = json.data.difficulty || 'EASY';
            } else {
              this.words = emptyWords();
              this.difficulty = 'EASY';
            }
          } catch (e) {
            this.level = level;
            this.words = emptyWords();
            this.saveError = 'Gagal memuat Level ' + level + '. Periksa koneksi lalu buka ulang.';
          }
          while (this.words.length < 8) this.words.push({ word: '', explanation: '' });
          this.savedSnapshot = this.snapshot();

          // Pulihkan draf yang belum tersimpan di cloud
          const saved = localStorage.getItem(this.draftKey());
          if (saved) {
            try {
              const data = JSON.parse(saved);
              if (Array.isArray(data.words) && confirm('Ditemukan perubahan Level ' + level + ' yang belum tersimpan di cloud. Ingin memulihkan?')) {
                this.words = data.words.map(w => ({ word: w.word || '', explanation: w.explanation || '' }));
                this.difficulty = data.difficulty || this.difficulty;
                while (this.words.length < 8) this.words.push({ word: '', explanation: '' });
              } else {
                localStorage.removeItem(this.draftKey());
              }
            } catch (e) { localStorage.removeItem(this.draftKey()); }
          }
          this.refreshPreview();
        },

        async switchLevel(level) {
          if (level === this.level) return;
          if (this.isDirty() && !confirm('Perubahan Level ' + this.level + ' belum disimpan ke cloud (masih tersimpan sementara di browser). Tetap pindah level?')) return;
          await this.loadLevel(level);
        },

        addLevel() {
          this.switchLevel(this.levelCount + 1);
        },

        addWord() {
          if (this.words.length < 12) this.words.push({ word: '', explanation: '' });
        },

        removeWord(index) {
          this.words.splice(index, 1);
        },

        localSave() {
          if (!this.projectId || this.isLocked() || !this.isDirty()) return;
          localStorage.setItem(this.draftKey(), JSON.stringify({ words: this.filledWords(), difficulty: this.difficulty }));
        },

        // Pratinjau grid otomatis (memakai penyusun yang sama dengan server)
        async refreshPreview() {
          const { buildWordSearchGrid } = await import('/public/js/puzzle-grid.js?v=3');
          const words = this.filledWords().map(w => w.word).filter(w => w.length >= 3);
          if (!words.length) { this.grid = []; this.previewError = ''; return; }
          const built = buildWordSearchGrid(words, this.difficulty);
          if (built.error) { this.grid = []; this.previewError = built.error; return; }
          this.previewError = '';
          this.grid = built.gridData;
          this.gridSize = built.gridSize;
        },

        async openBank() {
          this.showBank = true;
          if (this.bankThemes.length) return;
          this.bankLoading = true;
          this.bankError = '';
          try {
            const res = await fetch('/api/bank-soal/word-search');
            const json = await res.json();
            if (!json.success) throw new Error(json.error);
            this.bankThemes = json.data;
          } catch (e) {
            this.bankError = 'Gagal memuat Bank Soal Word Search.';
          } finally {
            this.bankLoading = false;
          }
        },

        bankList() {
          return this.bankThemes.filter(t => this.bankFilter === 'SEMUA' || t.difficulty === this.bankFilter);
        },

        useTheme(theme) {
          if (this.filledWords().length && !confirm('Ganti daftar kata Level ' + this.level + ' dengan tema "' + theme.theme + '"?')) return;
          this.words = theme.words.map(w => ({ word: w.word, explanation: w.explanation }));
          this.difficulty = BANK_LEVEL[theme.difficulty] || 'EASY';
          this.showBank = false;
        },

        async saveToServer() {
          if (this.isLocked()) { alert('Level ini tidak bisa diubah.'); return; }
          this.saveError = '';
          const words = this.filledWords();
          if (words.length < 8) { this.saveError = 'Isi minimal 8 kata (sekarang ' + words.length + ').'; return; }
          this.isSaving = true;
          try {
            const res = await fetch('/api/word-search/' + this.projectId + '/questions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ words, difficulty: this.difficulty, level: this.level })
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.success) {
              localStorage.removeItem(this.draftKey());
              this.savedSnapshot = this.snapshot();
              this.grid = json.gridData;
              this.gridSize = json.gridSize;
              alert('Level ' + this.level + ' tersimpan ke cloud!');
            } else {
              this.saveError = json.error || 'Gagal menyimpan data.';
            }
          } catch (e) {
            this.saveError = 'Terjadi kesalahan jaringan.';
          } finally {
            this.isSaving = false;
          }
        }
      }));
      };
      if (window.Alpine) init();
      else document.addEventListener('alpine:init', init);
    })();
  </script>
`;

export const WordSearchEditor = ({ projectVar = 'activeProject' }: { projectVar?: string }) => {
  return `
    <div x-data="wordSearchEditor(${projectVar})" class="space-y-10 animate-in fade-in duration-500">
      <div class="w-full">
        <!-- Tab Level: satu daftar kata per level -->
        <div class="flex flex-wrap items-center gap-2 bg-slate-50 p-4 rounded-2xl border-2 border-slate-200 mb-8">
          <span class="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-1">Level</span>
          <template x-for="l in levelCount" :key="l">
            <button type="button" @click="switchLevel(l)" class="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all" :class="level === l ? 'bg-primary text-highlight shadow-md' : 'bg-white text-slate-600 border-2 border-slate-200 hover:border-primary'" x-text="'Level ' + l + (l <= publishedLevelCount ? ' · terbit' : '')"></button>
          </template>
          <button type="button" x-show="canEdit()" @click="addLevel()" class="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest border-2 border-dashed border-accent text-accent hover:bg-accent hover:text-white transition-all">+ Tambah Level</button>
          <span class="sm:ml-auto text-[10px] text-slate-400 font-bold">Setiap level punya daftar kata sendiri. Simpan ke cloud sebelum pindah level.</span>
        </div>
        <div x-show="isLocked()" class="flex items-center gap-3 bg-green-50 border-2 border-green-200 text-green-800 p-4 rounded-2xl text-xs font-bold mb-8">
          <i class="bi bi-lock-fill text-lg"></i>
          <span x-text="level <= publishedLevelCount ? 'Level ' + level + ' sudah terbit dan sedang dimainkan, jadi tidak bisa diubah.' : 'Proyek sedang direview atau sudah terbit, jadi daftar kata tidak bisa diubah.'"></span>
        </div>
        <div class="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-8 gap-6">
          <div class="flex items-center gap-4">
            <div class="h-12 w-12 bg-highlight rounded-2xl flex items-center justify-center shadow-lg transform rotate-3">
              <i class="bi bi-search text-xl text-primary"></i>
            </div>
            <div>
              <h2 class="text-base md:text-lg font-bold text-primary uppercase tracking-tighter leading-none">Editor Word Search</h2>
              <p class="text-slate-400 text-xs md:text-sm font-medium mt-2">Tulis daftar kata bertema. Grid disusun otomatis.</p>
            </div>
          </div>
          <div x-show="!isLocked()" class="flex flex-wrap gap-3 w-full xl:w-auto">
            <button type="button" @click="openBank()" class="flex-1 xl:flex-none bg-white text-primary border-2 border-primary p-2 text-xs md:text-sm rounded-2xl font-bold uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center justify-center gap-2">
               <i class="bi bi-bank"></i> Ambil dari Bank
            </button>
            <button type="button" @click="saveToServer()" :disabled="isSaving" class="flex-1 xl:flex-none bg-accent text-white p-2 text-xs md:text-sm rounded-2xl font-bold uppercase tracking-widest hover:bg-accent-hover transition-all shadow-xl flex items-center justify-center gap-2 border-b-4 border-orange-950 active:border-b-0 active:translate-y-1 disabled:opacity-50">
               <span x-text="isSaving ? 'MENYIMPAN...' : 'SIMPAN KE CLOUD'"></span>
            </button>
          </div>
        </div>
        <p x-show="saveError" class="mb-6 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl p-3" x-text="saveError"></p>

        <div class="grid grid-cols-1 xl:grid-cols-2 gap-10">
          <!-- Kiri: tingkat dan daftar kata -->
          <div class="space-y-6">
            <div class="bg-slate-50 p-4 sm:p-6 rounded-2xl border-2 border-dashed border-slate-200">
              <label class="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Tingkat Kesulitan</label>
              <div class="grid grid-cols-3 gap-2 sm:gap-4">
                <template x-for="diff in ['EASY', 'MEDIUM', 'HARD']">
                  <button type="button" @click="if (!isLocked()) difficulty = diff" :disabled="isLocked()"
                          :class="difficulty === diff ? 'bg-primary text-highlight border-primary' : 'bg-white text-slate-400 border-slate-200'"
                          class="py-2 rounded-xl border-2 font-black text-xs transition-all uppercase tracking-widest shadow-sm"
                          x-text="diff"></button>
                </template>
              </div>
              <div class="mt-4 text-[10px] font-bold text-slate-500 italic">
                <span x-show="difficulty === 'EASY'">Kata mendatar & menurun. 10 poin per kata.</span>
                <span x-show="difficulty === 'MEDIUM'">+ kata terbalik. 20 poin per kata.</span>
                <span x-show="difficulty === 'HARD'">+ kata diagonal. 50 poin per kata.</span>
              </div>
            </div>

            <div class="space-y-4">
              <div class="flex justify-between items-center">
                <h3 class="text-sm md:text-base font-semibold text-primary uppercase tracking-widest">Daftar Kata <span class="text-slate-400 font-normal normal-case text-xs" x-text="'(' + filledWords().length + ' dari 8-12)'"></span></h3>
                <button type="button" x-show="!isLocked()" @click="addWord()" :disabled="words.length >= 12" class="text-accent font-semibold text-xs md:text-sm uppercase tracking-widest flex items-center gap-1 hover:underline disabled:opacity-40">
                  <i class="bi bi-plus-lg"></i> Tambah Kata
                </button>
              </div>
              <p class="text-[10px] text-slate-400">Kata: huruf saja, 3-12 huruf, otomatis kapital tanpa spasi. Penjelasan muncul saat pemain menemukan kata itu.</p>

              <div class="space-y-3 max-h-[560px] overflow-y-auto sm:pr-2 custom-scrollbar">
                <template x-for="(item, index) in words" :key="index">
                  <div class="bg-white p-3 sm:p-4 rounded-xl border border-slate-100 shadow-sm space-y-3">
                    <div class="flex gap-3 items-center">
                      <span class="text-[10px] font-bold text-slate-300 w-5 text-right" x-text="index + 1"></span>
                      <input type="text" x-model="item.word" :disabled="isLocked()" maxlength="12"
                             @input="item.word = $event.target.value.replace(/[^A-Za-z]/g, '').toUpperCase()" placeholder="KATA (CONTOH: IMAN)"
                             class="flex-1 min-w-0 border-b-2 border-slate-100 focus:border-primary outline-none py-2 font-black tracking-widest text-primary placeholder:text-slate-300 bg-transparent">
                      <button type="button" x-show="!isLocked()" @click="removeWord(index)" :disabled="words.length <= 8" class="shrink-0 text-slate-300 hover:text-red-500 transition-colors disabled:opacity-30" title="Hapus kata">
                        <i class="bi bi-x-circle text-lg"></i>
                      </button>
                    </div>
                    <textarea x-model="item.explanation" :disabled="isLocked()" placeholder="Penjelasan singkat + ayat..."
                              class="w-full bg-slate-50 rounded-lg p-3 text-xs font-medium text-slate-600 outline-none focus:ring-1 ring-primary h-16 resize-none" rows="2"></textarea>
                  </div>
                </template>
              </div>
            </div>
          </div>

          <!-- Kanan: pratinjau grid otomatis -->
          <div class="space-y-6">
            <div class="bg-primary p-4 sm:p-5 rounded-[2.5rem] shadow-2xl border-4 border-highlight relative overflow-hidden flex items-center justify-center min-h-[320px] md:min-h-[500px]">
              <div x-show="grid.length > 0" class="relative z-10 w-full overflow-x-auto flex justify-center">
                <div class="grid gap-1 bg-primary/50 p-2 rounded-xl" :style="'grid-template-columns: repeat(' + gridSize + ', minmax(0, 1fr))'">
                  <template x-for="(row, rIdx) in grid">
                    <template x-for="(char, cIdx) in row">
                      <div class="h-5 w-5 sm:h-7 sm:w-7 md:h-8 md:w-8 bg-white/10 border border-white/20 rounded flex items-center justify-center font-black text-white text-[9px] sm:text-xs md:text-base"
                           x-text="char"></div>
                    </template>
                  </template>
                </div>
              </div>
              <div x-show="grid.length === 0" class="text-center space-y-3 px-6">
                <i class="bi bi-grid-3x3 text-4xl text-white/30"></i>
                <p class="text-white/50 font-bold text-xs" x-text="previewError || 'Grid muncul otomatis setelah kata diisi.'"></p>
              </div>
              <div class="absolute bottom-4 right-4 bg-highlight text-primary px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest" x-show="grid.length > 0" x-text="gridSize + ' x ' + gridSize"></div>
            </div>

            <div class="bg-orange-50 p-6 rounded-2xl border-2 border-orange-100">
               <h4 class="text-[10px] font-black text-accent uppercase tracking-widest mb-2 flex items-center gap-2"><i class="bi bi-info-circle"></i> Tips</h4>
               <ul class="text-[10px] font-bold text-orange-800 space-y-1 list-disc pl-4">
                 <li>Satu level = satu tema, 8-12 kata.</li>
                 <li>Pakai "Ambil dari Bank" untuk memakai tema yang sudah ada, lalu ubah seperlunya.</li>
                 <li>Grid disusun ulang otomatis setiap kata atau tingkat berubah; tidak perlu diatur manual.</li>
               </ul>
            </div>
          </div>
        </div>
      </div>

      <!-- Modal ambil tema dari bank -->
      <div x-show="showBank" class="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" style="display: none;" x-transition @keydown.escape.window="showBank = false">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]" @click.outside="showBank = false">
          <div class="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h3 class="text-lg font-bold text-primary">Ambil Tema dari Bank Soal</h3>
            <button type="button" @click="showBank = false" class="text-slate-400 hover:text-red-500 text-xl">&times;</button>
          </div>
          <div class="px-5 pt-4 flex flex-wrap gap-2">
            <template x-for="lv in ['SEMUA', 'MUDAH', 'SEDANG', 'SULIT']" :key="lv">
              <button type="button" @click="bankFilter = lv" class="px-3 py-1.5 rounded-full text-xs font-bold border"
                      :class="bankFilter === lv ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200'"
                      x-text="lv === 'SEMUA' ? 'Semua' : lv.charAt(0) + lv.slice(1).toLowerCase()"></button>
            </template>
          </div>
          <div class="p-5 overflow-y-auto space-y-3">
            <p x-show="bankLoading" class="text-sm text-slate-500 text-center">Memuat tema...</p>
            <p x-show="bankError" class="text-sm text-red-600 text-center" x-text="bankError"></p>
            <p x-show="!bankLoading && !bankError && bankList().length === 0" class="text-sm text-slate-500 text-center">Belum ada tema di bank.</p>
            <template x-for="t in bankList()" :key="t.id">
              <button type="button" @click="useTheme(t)" class="w-full text-left bg-white border border-slate-200 hover:border-primary rounded-xl p-4 transition-colors">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-bold text-primary text-sm" x-text="t.theme"></span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                        :class="{'bg-green-100 text-green-700': t.difficulty === 'MUDAH', 'bg-yellow-100 text-yellow-700': t.difficulty === 'SEDANG', 'bg-red-100 text-red-700': t.difficulty === 'SULIT'}"
                        x-text="t.difficulty"></span>
                </div>
                <p class="text-[11px] text-slate-500 mt-1 font-mono tracking-wide" x-text="t.words.map(w => w.word).join(' · ')"></p>
              </button>
            </template>
          </div>
        </div>
      </div>
    </div>
  `;
};
