// Editor Teka-Teki Silang (TTS) proyek: tim hanya menulis petunjuk, jawaban satu kata, dan penjelasan.
// Letak kotak, arah, dan nomor disusun otomatis oleh public/js/puzzle-grid.js — pratinjau di sini sama dengan yang disimpan server.
export const CrosswordEditorScript = () => `
  <script>
    (function() {
      const init = () => {
        if (typeof Alpine === 'undefined') return;
        if (Alpine.store('cw_editor_init')) return;
        Alpine.store('cw_editor_init', true);

        const blankItem = () => ({ clue: '', answer: '', explanation: '' });
        const MIN_CLUES = 3, MAX_CLUES = 20;

        Alpine.data('crosswordEditor', (project) => ({
          projectId: project ? project.id : null,
          items: [],
          grid: [],
          gridSize: 0,
          layoutClues: [],
          unplaced: [],
          difficulty: 'MEDIUM',
          isSaving: false,
          saveError: '',
          saveStatus: 'TERSIMPAN', // TERSIMPAN, DRAF DI BROWSER, MENGUNGGAH
          level: 1,
          levelCount: 1,
          savedSnapshot: '',
          // Ambil soal acak dari Bank Soal TTS
          showBank: false,
          bankLoading: false,
          bankError: '',
          bankCount: { MUDAH: 3, SEDANG: 2, SULIT: 0 },
          // Terbit bertahap: level <= publishedLevelCount dikunci saat game sudah terbit
          projectStatus: project ? project.status : null,
          levelReviewStatus: project ? project.levelReviewStatus : null,
          publishedLevelCount: project && project.status === 'PUBLISHED' ? (project.publishedLevelCount || 0) : 0,

          async init() {
            if (!this.projectId) return;
            await this.loadLevel(this.canEdit() && this.publishedLevelCount > 0 ? this.publishedLevelCount + 1 : 1);
            this.$watch('items', () => { this.saveError = ''; this.localSave(); this.refreshPreview(); });
            this.$watch('difficulty', () => this.localSave());
          },

          // --- Level: satu TTS per level ---
          canEdit() {
            const editable = ['DRAFT', 'REVISI_PAKAR', 'REVISI_KETUA'];
            return editable.includes(this.projectStatus) || (this.projectStatus === 'PUBLISHED' && editable.includes(this.levelReviewStatus));
          },

          isLocked() {
            return !this.canEdit() || this.level <= this.publishedLevelCount;
          },

          draftKey() {
            return 'crossword_draft_' + this.projectId + (this.level > 1 ? '_L' + this.level : '');
          },

          filledItems() {
            return this.items.filter(it => it.clue.trim() || it.answer || it.explanation.trim());
          },

          snapshot() {
            return JSON.stringify({ items: this.filledItems(), difficulty: this.difficulty });
          },

          isDirty() {
            return this.snapshot() !== this.savedSnapshot;
          },

          async loadLevel(level) {
            this.saveError = '';
            try {
              const res = await fetch('/api/crossword/' + this.projectId + '?level=' + level);
              const json = await res.json();
              this.level = level;
              this.levelCount = Math.max(this.levelCount, json.levelCount || 1, level);
              if (json.success && json.data) {
                this.items = (json.data.clues || []).map(c => ({ clue: c.clue || '', answer: c.answer || '', explanation: c.explanation || '' }));
                this.difficulty = json.data.difficulty || 'MEDIUM';
              } else {
                this.items = [];
                this.difficulty = 'MEDIUM';
              }
            } catch (e) {
              this.level = level;
              this.items = [];
              this.saveError = 'Gagal memuat Level ' + level + '. Periksa koneksi lalu buka ulang.';
            }
            while (this.items.length < MIN_CLUES) this.items.push(blankItem());
            this.savedSnapshot = this.snapshot();
            this.saveStatus = 'TERSIMPAN';

            // Pulihkan draf yang belum tersimpan di cloud
            const saved = localStorage.getItem(this.draftKey());
            if (saved) {
              try {
                const data = JSON.parse(saved);
                if (Array.isArray(data.items) && confirm('Ditemukan perubahan Level ' + level + ' yang belum tersimpan di cloud. Ingin memulihkan?')) {
                  this.items = data.items.map(it => ({ clue: it.clue || '', answer: it.answer || '', explanation: it.explanation || '' }));
                  this.difficulty = data.difficulty || this.difficulty;
                  while (this.items.length < MIN_CLUES) this.items.push(blankItem());
                  this.saveStatus = 'DRAF DI BROWSER';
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

          addItem() {
            if (this.items.length < MAX_CLUES) this.items.push(blankItem());
          },

          removeItem(index) {
            this.items.splice(index, 1);
          },

          localSave() {
            if (!this.projectId || this.isLocked() || !this.isDirty()) return;
            localStorage.setItem(this.draftKey(), JSON.stringify({ items: this.filledItems(), difficulty: this.difficulty }));
            this.saveStatus = 'DRAF DI BROWSER';
          },

          // Pratinjau TTS otomatis (memakai penyusun yang sama dengan server)
          async refreshPreview() {
            const { buildCrossword } = await import('/public/js/puzzle-grid.js?v=3');
            const items = this.filledItems().filter(it => it.answer.length >= 2);
            const built = buildCrossword(items);
            this.grid = built.gridData;
            this.gridSize = built.gridSize;
            this.layoutClues = built.clues;
            this.unplaced = built.unplaced;
          },

          // Label posisi soal di pratinjau, mis. "3 Mendatar"
          positionOf(item) {
            const c = this.layoutClues.find(c => c.answer === item.answer);
            if (c) return c.number + ' ' + (c.direction === 'ACROSS' ? 'Mendatar' : 'Menurun');
            return item.answer.length >= 2 && this.unplaced.includes(item.answer) ? 'Tidak bisa disilangkan' : '';
          },

          async takeFromBank() {
            this.bankError = '';
            const want = { MUDAH: Number(this.bankCount.MUDAH) || 0, SEDANG: Number(this.bankCount.SEDANG) || 0, SULIT: Number(this.bankCount.SULIT) || 0 };
            const total = want.MUDAH + want.SEDANG + want.SULIT;
            const kept = this.filledItems();
            if (total < 1) { this.bankError = 'Isi jumlah soal yang ingin diambil.'; return; }
            if (kept.length + total > MAX_CLUES) { this.bankError = 'Satu level paling banyak ' + MAX_CLUES + ' soal (sudah ada ' + kept.length + ').'; return; }
            this.bankLoading = true;
            try {
              const res = await fetch('/api/bank-soal/tts');
              const json = await res.json();
              if (!json.success) throw new Error(json.error);
              const used = new Set(kept.map(it => it.answer));
              const picked = [];
              for (const lv of ['MUDAH', 'SEDANG', 'SULIT']) {
                const pool = json.data.filter(s => s.difficulty === lv && !used.has(String(s.answer).toUpperCase()));
                if (pool.length < want[lv]) { this.bankError = 'Stok Bank TTS ' + lv.toLowerCase() + ' tidak cukup (tersedia ' + pool.length + ').'; return; }
                for (let i = 0; i < want[lv]; i++) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
              }
              this.items = [...kept, ...picked.map(s => ({ clue: s.clue, answer: String(s.answer).toUpperCase().replace(/[^A-Z]/g, ''), explanation: s.explanation || '' }))];
              while (this.items.length < MIN_CLUES) this.items.push(blankItem());
              this.showBank = false;
            } catch (e) {
              this.bankError = 'Gagal memuat Bank Soal TTS.';
            } finally {
              this.bankLoading = false;
            }
          },

          async saveToServer() {
            if (this.isLocked()) { alert('Level ini tidak bisa diubah.'); return; }
            this.saveError = '';
            const items = this.filledItems();
            if (items.length < MIN_CLUES) { this.saveError = 'Isi minimal ' + MIN_CLUES + ' soal (sekarang ' + items.length + ').'; return; }
            if (this.unplaced.length) { this.saveError = 'Jawaban ' + this.unplaced.join(', ') + ' belum bisa disilangkan. Ganti jawabannya atau tambah soal yang punya huruf sama.'; return; }
            this.isSaving = true;
            this.saveStatus = 'MENGUNGGAH';
            try {
              const res = await fetch('/api/crossword/' + this.projectId + '/questions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clues: items, difficulty: this.difficulty, level: this.level })
              });
              const json = await res.json().catch(() => ({}));
              if (res.ok && json.success) {
                localStorage.removeItem(this.draftKey());
                this.savedSnapshot = this.snapshot();
                this.saveStatus = 'TERSIMPAN';
              } else {
                this.saveError = json.error || 'Gagal menyimpan ke cloud.';
                this.saveStatus = 'DRAF DI BROWSER';
              }
            } catch (e) {
              this.saveError = 'Terjadi kesalahan jaringan.';
              this.saveStatus = 'DRAF DI BROWSER';
            } finally {
              this.isSaving = false;
            }
          },

          previewGame() {
            if (!this.layoutClues.length) { this.saveError = 'Isi soal dulu sebelum mencoba main.'; return; }
            this.$dispatch('open-preview', {
              gameType: 'CROSSWORD',
              gridSize: this.gridSize,
              difficulty: this.difficulty,
              clues: this.layoutClues,
              gridData: this.grid
            });
          }
        }));
      };
      if (window.Alpine) init();
      else document.addEventListener('alpine:init', init);
    })();
  </script>
`;

export const CrosswordEditor = ({ projectVar = 'activeProject' }: { projectVar?: string }) => {
  return `
    <div x-data="crosswordEditor(${projectVar})" class="space-y-10 animate-in fade-in duration-500">
      <div class="w-full">
        <!-- Tab Level: satu TTS per level -->
        <div class="flex flex-wrap items-center gap-2 bg-slate-50 p-4 rounded-2xl border-2 border-slate-200 mb-8">
          <span class="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-1">Level</span>
          <template x-for="l in levelCount" :key="l">
            <button type="button" @click="switchLevel(l)" class="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all" :class="level === l ? 'bg-primary text-highlight shadow-md' : 'bg-white text-slate-600 border-2 border-slate-200 hover:border-primary'" x-text="'Level ' + l + (l <= publishedLevelCount ? ' · terbit' : '')"></button>
          </template>
          <button type="button" x-show="canEdit()" @click="addLevel()" class="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest border-2 border-dashed border-accent text-accent hover:bg-accent hover:text-white transition-all">+ Tambah Level</button>
          <span class="sm:ml-auto text-[10px] text-slate-400 font-bold">Setiap level punya soal TTS sendiri. Simpan ke cloud sebelum pindah level.</span>
        </div>
        <div x-show="isLocked()" class="flex items-center gap-3 bg-green-50 border-2 border-green-200 text-green-800 p-4 rounded-2xl text-xs font-bold mb-8">
          <i class="bi bi-lock-fill text-lg"></i>
          <span x-text="level <= publishedLevelCount ? 'Level ' + level + ' sudah terbit dan sedang dimainkan, jadi tidak bisa diubah.' : 'Proyek sedang direview atau sudah terbit, jadi soal tidak bisa diubah.'"></span>
        </div>

        <div class="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-8 gap-6">
          <div class="flex items-center gap-4">
            <div class="h-12 w-12 bg-highlight rounded-2xl flex items-center justify-center shadow-lg transform -rotate-3">
              <i class="bi bi-puzzle text-xl text-primary"></i>
            </div>
            <div>
              <h2 class="text-lg font-black text-primary uppercase tracking-tighter leading-none">Editor Teka-Teki Silang</h2>
              <div class="flex items-center gap-2 mt-2">
                <span class="text-slate-400 text-[10px] font-bold">Tulis petunjuk & jawaban. Kotak disusun otomatis.</span>
                <span class="h-1 w-1 bg-slate-300 rounded-full"></span>
                <span :class="{ 'text-green-500': saveStatus === 'TERSIMPAN', 'text-orange-500': saveStatus === 'DRAF DI BROWSER', 'text-blue-500': saveStatus === 'MENGUNGGAH' }"
                      class="text-[9px] font-black uppercase tracking-widest" x-text="saveStatus"></span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap gap-3 w-full xl:w-auto">
            <button type="button" x-show="!isLocked()" @click="showBank = true; bankError = ''" class="flex-1 xl:flex-none bg-white text-primary border-2 border-primary p-2 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-50 transition-all flex items-center justify-center gap-2">
               <i class="bi bi-bank"></i> Ambil dari Bank
            </button>
            <button type="button" x-show="!isLocked()" @click="saveToServer()" :disabled="isSaving" class="flex-1 xl:flex-none bg-accent text-white p-2 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-accent-hover transition-all shadow-xl flex items-center justify-center gap-2 border-b-4 border-orange-950 active:border-b-0 active:translate-y-1 disabled:opacity-50">
               <i class="bi bi-cloud-upload" x-show="!isSaving"></i>
               <span x-text="isSaving ? 'MENGUNGGAH...' : 'SIMPAN KE CLOUD'"></span>
            </button>
            <button type="button" @click="previewGame()" class="flex-1 xl:flex-none bg-primary text-highlight p-2 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-primary-dark transition-all shadow-xl flex items-center justify-center gap-2 border-b-4 border-indigo-950 active:border-b-0 active:translate-y-1">
               <i class="bi bi-play-circle"></i> COBA MAIN
            </button>
          </div>
        </div>
        <p x-show="saveError" class="mb-6 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl p-3" x-text="saveError"></p>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-10">
          <!-- Kiri: tingkat dan daftar soal -->
          <div class="xl:col-span-7 space-y-8">
            <div class="bg-white p-3 sm:p-5 rounded-[2rem] border border-slate-100 shadow-xl space-y-6">
              <div>
                <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Tingkat Kesulitan</label>
                <div class="grid grid-cols-3 gap-2">
                  <template x-for="diff in ['EASY', 'MEDIUM', 'HARD']">
                    <button type="button" @click="if (!isLocked()) difficulty = diff" :disabled="isLocked()"
                            :class="difficulty === diff ? 'bg-primary text-highlight border-primary shadow-lg' : 'bg-slate-50 text-slate-400 border-slate-100'"
                            class="py-2 rounded-xl border-2 font-black text-[10px] transition-all uppercase tracking-widest"
                            x-text="diff"></button>
                  </template>
                </div>
                <p class="mt-2 text-[10px] font-bold text-slate-400" x-text="'Skor per jawaban: ' + (difficulty === 'EASY' ? 10 : difficulty === 'MEDIUM' ? 20 : 50) + ' poin.'"></p>
              </div>

              <div class="flex justify-between items-center pt-4 border-t border-slate-50">
                <h3 class="text-sm font-black text-primary uppercase tracking-widest flex items-center gap-2">
                  Daftar Soal
                  <span class="bg-primary text-highlight text-[10px] px-2 py-0.5 rounded-full" x-text="filledItems().length + ' / 3-20'"></span>
                </h3>
                <button type="button" x-show="!isLocked()" @click="addItem()" :disabled="items.length >= 20" class="bg-highlight text-primary p-2 rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 hover:shadow-lg transition-all disabled:opacity-40">
                  <i class="bi bi-plus-lg"></i> Tambah Soal
                </button>
              </div>
              <p class="text-[10px] text-slate-400 -mt-3">Jawaban: satu kata, huruf saja (2-15 huruf), otomatis kapital tanpa spasi. Setiap jawaban harus punya huruf yang sama dengan jawaban lain supaya bisa disilangkan.</p>

              <div class="space-y-4 max-h-[640px] overflow-y-auto sm:pr-2 custom-scrollbar">
                <template x-for="(item, index) in items" :key="index">
                  <div class="bg-slate-50 p-3 sm:p-5 rounded-2xl border border-slate-100 space-y-3">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[10px] font-black text-slate-400 uppercase" x-text="'Soal ' + (index + 1)"></span>
                      <div class="flex items-center gap-3">
                        <span x-show="positionOf(item)" class="text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
                              :class="positionOf(item) === 'Tidak bisa disilangkan' ? 'bg-red-100 text-red-600' : 'bg-blue-50 text-blue-900'"
                              x-text="positionOf(item)"></span>
                        <button type="button" x-show="!isLocked()" @click="removeItem(index)" :disabled="items.length <= 3" class="text-slate-300 hover:text-red-500 transition-colors disabled:opacity-30" title="Hapus soal">
                          <i class="bi bi-x-circle text-lg"></i>
                        </button>
                      </div>
                    </div>
                    <input type="text" x-model="item.clue" :disabled="isLocked()" placeholder="Petunjuk, mis. Kota kelahiran Yesus"
                           class="w-full bg-white border-2 border-slate-100 rounded-xl py-2 px-4 font-bold text-sm text-slate-700 placeholder:text-slate-300 outline-none focus:border-highlight transition-all">
                    <input type="text" x-model="item.answer" :disabled="isLocked()" maxlength="15"
                           @input="item.answer = $event.target.value.toUpperCase().replace(/[^A-Z]/g, '')" placeholder="JAWABAN"
                           class="w-full bg-white border-2 border-slate-100 rounded-xl py-2 px-4 font-black tracking-widest text-accent placeholder:text-slate-300 outline-none focus:border-highlight transition-all">
                    <textarea x-model="item.explanation" :disabled="isLocked()" placeholder="Penjelasan yang tampil setelah kata terjawab (opsional)"
                              class="w-full bg-white border-2 border-slate-100 rounded-xl p-3 text-xs font-medium text-slate-600 placeholder:text-slate-300 outline-none focus:border-highlight transition-all h-16 resize-none" rows="2"></textarea>
                  </div>
                </template>
              </div>
            </div>
          </div>

          <!-- Kanan: pratinjau otomatis -->
          <div class="xl:col-span-5 space-y-8">
             <div class="bg-primary p-3 sm:p-6 rounded-[2rem] sm:rounded-[3rem] shadow-2xl border-4 sm:border-8 border-white/10 relative overflow-hidden flex items-center justify-center min-h-[320px] md:min-h-[460px]">
                <div x-show="grid.length > 0" class="relative z-10 w-full overflow-auto max-h-[460px] p-2 flex justify-center custom-scrollbar">
                  <div class="grid gap-px bg-white/20 border border-white/20 shadow-2xl"
                       :style="'grid-template-columns: repeat(' + gridSize + ', minmax(0, 1fr))'">
                    <template x-for="(row, rIdx) in grid">
                      <template x-for="(cell, cIdx) in row">
                        <div class="h-6 w-6 sm:h-8 sm:w-8 md:h-9 md:w-9 relative" :class="cell.isBlack ? 'bg-[#0D1240]' : 'bg-white'">
                          <span x-show="cell.number" class="absolute top-0.5 left-0.5 text-[6px] md:text-[8px] font-black leading-none text-primary" x-text="cell.number"></span>
                          <span x-show="!cell.isBlack" class="w-full h-full flex items-center justify-center font-black text-primary text-[10px] md:text-sm uppercase" x-text="cell.letter"></span>
                        </div>
                      </template>
                    </template>
                  </div>
                </div>
                <div x-show="grid.length === 0" class="text-center space-y-3 px-6">
                  <i class="bi bi-puzzle text-4xl text-white/30"></i>
                  <p class="text-white/50 font-bold text-xs">Kotak TTS muncul otomatis setelah jawaban diisi.</p>
                </div>
                <div x-show="grid.length > 0" class="absolute bottom-6 right-6 bg-highlight text-primary px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-xl">PRATINJAU</div>
             </div>

             <div x-show="unplaced.length" class="bg-red-50 border-2 border-red-100 text-red-700 rounded-2xl p-4 text-xs font-bold">
               <i class="bi bi-exclamation-triangle"></i>
               <span x-text="'Belum bisa disilangkan: ' + unplaced.join(', ') + '. Ganti jawabannya atau tambah soal yang punya huruf sama.'"></span>
             </div>

             <div class="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-xl space-y-3">
                <h4 class="text-xs font-black text-primary uppercase tracking-widest flex items-center gap-2"><i class="bi bi-info-circle text-accent"></i> Panduan</h4>
                <ul class="text-[11px] font-bold text-slate-500 space-y-2 list-disc pl-4">
                  <li>Satu level berisi 3-20 soal. Tidak perlu mengatur baris, kolom, atau arah.</li>
                  <li>Nomor dan arah (Mendatar/Menurun) muncul otomatis di setiap soal.</li>
                  <li>Pakai "Ambil dari Bank" untuk mengambil soal acak dari Bank Soal TTS.</li>
                </ul>
             </div>
          </div>
        </div>
      </div>

      <!-- Modal ambil soal dari bank -->
      <div x-show="showBank" class="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" style="display: none;" x-transition @keydown.escape.window="showBank = false">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" @click.outside="showBank = false">
          <div class="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h3 class="text-lg font-bold text-primary">Ambil Soal dari Bank TTS</h3>
            <button type="button" @click="showBank = false" class="text-slate-400 hover:text-red-500 text-xl">&times;</button>
          </div>
          <div class="p-5 space-y-4">
            <p class="text-sm text-slate-600">Soal diambil acak dan ditambahkan ke daftar Level <span x-text="level"></span>. Jawaban yang sudah ada tidak diambil lagi.</p>
            <div class="grid grid-cols-3 gap-3">
              <template x-for="lv in ['MUDAH', 'SEDANG', 'SULIT']" :key="lv">
                <label class="block">
                  <span class="block text-xs font-semibold text-slate-600 mb-1" x-text="lv.charAt(0) + lv.slice(1).toLowerCase()"></span>
                  <input type="number" min="0" max="20" x-model.number="bankCount[lv]" class="w-full border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-highlight outline-none">
                </label>
              </template>
            </div>
            <p x-show="bankError" class="text-sm text-red-600 bg-red-50 rounded-lg p-2.5" x-text="bankError"></p>
          </div>
          <div class="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
            <button type="button" @click="showBank = false" class="p-2 text-sm text-slate-600 bg-slate-200 rounded-lg hover:bg-slate-300 font-semibold">Batal</button>
            <button type="button" @click="takeFromBank()" :disabled="bankLoading" class="p-2 text-sm text-white bg-primary rounded-lg hover:bg-blue-900 font-semibold disabled:opacity-50" x-text="bankLoading ? 'Mengambil...' : 'Ambil Soal'"></button>
          </div>
        </div>
      </div>
    </div>
  `;
};
