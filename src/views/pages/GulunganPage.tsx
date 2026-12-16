// Gulungan Rusak: permainan TTS di Rumah Penyalin Gulungan, Kota Logos (alamat /kota/gulungan, wajib login).
// Soal diambil acak dari Bank Soal TTS oleh server (src/routes/kotaGames.ts). Pemain memulihkan gulungan yang robek:
// menjawab soal TTS, dan kotak bertanda emas membentuk KATA RAHASIA yang bisa ditebak kapan saja (makin awal, makin besar bonusnya).
// Semua teks dari server ditampilkan lewat x-text (aman dari HTML).
import { HINT_COST, MAX_HINTS, MAX_SECRET_GUESSES, SECRET_BASE, SECRET_PER_EMPTY, WRONG_SECRET_COST, GULUNGAN_MIX } from "../../utils/gulungan";
import { KAMUS_XP_PER_WORD, COMPLETE_BONUS_XP } from "../../routes/kotaGames";

const countOf = (lv: keyof typeof GULUNGAN_MIX) => Object.values(GULUNGAN_MIX[lv]).reduce((a, b) => a + (b ?? 0), 0);

export const GulunganGame = ({ playerName }: { playerName: string }) => `
  <div x-data="gulunganGame()" class="h-full overflow-y-auto">
    <div class="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8">
      <!-- Kepala halaman -->
      <div class="flex items-center justify-between gap-3 mb-4 sm:mb-6">
        <a href="/kota" class="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-bold"><i class="bi bi-arrow-left"></i> Kembali ke Kota</a>
        <a href="/kota/kamus" class="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white px-3 py-2 text-sm font-bold"><i class="bi bi-journal-bookmark-fill text-highlight"></i> Kamus Kata</a>
      </div>

      <!-- Layar 1: pilih tingkat -->
      <section x-show="screen === 'pilih'" class="text-white">
        <div class="text-center max-w-2xl mx-auto">
          <p class="text-highlight text-xs font-black uppercase tracking-[0.3em]">Rumah Penyalin Gulungan</p>
          <h1 class="font-poppins font-bold text-3xl sm:text-4xl mt-2">Gulungan Rusak</h1>
          <p class="text-white/80 mt-3 text-sm sm:text-base">Shalom, <span x-text="playerName"></span>! Sebuah gulungan tua robek dan hurufnya hilang. Pulihkan dengan menjawab teka-teki silangnya. Kotak <span class="text-highlight font-bold">berbingkai emas</span> menyimpan satu <b>kata rahasia</b>: tebak lebih awal untuk bonus lebih besar.</p>
        </div>
        <div class="grid sm:grid-cols-3 gap-4 mt-8 max-w-4xl mx-auto">
          <template x-for="lv in levels" :key="lv.key">
            <button type="button" @click="start(lv.key)" :disabled="loading"
                    class="text-left rounded-2xl bg-white text-slate-800 p-5 shadow-xl border-b-4 hover:-translate-y-0.5 transition-transform disabled:opacity-60"
                    :class="lv.border">
              <div class="flex items-center justify-between">
                <span class="font-poppins font-bold text-lg text-primary" x-text="lv.name"></span>
                <span class="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase" :class="lv.badge" x-text="lv.count + ' soal'"></span>
              </div>
              <p class="text-sm text-slate-500 mt-2" x-text="lv.desc"></p>
            </button>
          </template>
        </div>
        <p x-show="loading" class="text-center text-white/70 text-sm mt-6">Menyiapkan gulungan...</p>
        <p x-show="error" class="text-center text-red-200 bg-error/30 rounded-xl p-3 text-sm mt-6 max-w-xl mx-auto" x-text="error"></p>
        <div class="max-w-3xl mx-auto mt-8 rounded-2xl bg-white/10 p-5 text-sm text-white/85 space-y-1.5">
          <p class="font-bold text-highlight"><i class="bi bi-info-circle"></i> Aturan</p>
          <p>• Pilih soal, ketik jawabannya, lalu tekan Enter. Jawaban boleh dicoba lagi sampai benar.</p>
          <p>• Kata rahasia: ${SECRET_BASE} poin + ${SECRET_PER_EMPTY} poin untuk setiap kotak emas yang masih kosong saat ditebak. Tebakan salah −${WRONG_SECRET_COST} poin (paling banyak ${MAX_SECRET_GUESSES} kali).</p>
          <p>• Tanya Ahli Taurat membuka satu huruf (−${HINT_COST} poin, ${MAX_HINTS} kali per gulungan).</p>
          <p>• Setiap kata baru masuk Kamus Kata dan memberi ${KAMUS_XP_PER_WORD} XP. Gulungan pulih sempurna: bonus ${COMPLETE_BONUS_XP} XP.</p>
        </div>
      </section>

      <!-- Layar 2: bermain -->
      <section x-show="screen === 'main'" style="display:none">
        <div class="flex flex-wrap items-center gap-2 sm:gap-3 mb-4 text-white">
          <span class="font-poppins font-bold text-lg sm:text-xl">Gulungan <span x-text="levelName()"></span></span>
          <span class="rounded-xl bg-white/10 px-3 py-1.5 text-sm font-bold"><i class="bi bi-star-fill text-highlight"></i> <span x-text="state.score"></span> poin</span>
          <span class="rounded-xl bg-white/10 px-3 py-1.5 text-sm font-bold" x-text="state.solvedCount + '/' + puzzle.clues.length + ' terjawab'"></span>
          <button type="button" @click="finish()" :disabled="busy" class="ml-auto rounded-xl bg-accent hover:bg-accent-hover px-4 py-2 text-sm font-bold disabled:opacity-60"><i class="bi bi-flag-fill"></i> Selesai</button>
        </div>

        <div class="grid lg:grid-cols-12 gap-4 sm:gap-6">
          <!-- Gulungan (grid) -->
          <div class="lg:col-span-7 space-y-4">
            <div class="rounded-2xl bg-white p-3 sm:p-5 shadow-2xl border-y-8 border-highlight">
              <div class="overflow-x-auto">
                <div class="grid gap-px bg-slate-300 border border-slate-300 mx-auto w-max" :style="'grid-template-columns: repeat(' + puzzle.gridSize + ', minmax(0, 1fr))'">
                  <template x-for="(row, r) in puzzle.grid" :key="r">
                    <template x-for="(cell, c) in row" :key="r + '-' + c">
                      <button type="button" @click="!cell.isBlack && pickCell(r, c)" :disabled="cell.isBlack" :aria-label="cell.isBlack ? 'kotak hitam' : 'kotak baris ' + (r + 1) + ' kolom ' + (c + 1)"
                              class="relative w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center font-black text-sm sm:text-lg uppercase"
                              :class="cellClass(r, c, cell)">
                        <span x-show="cell.number" class="absolute top-0 left-0.5 text-[7px] sm:text-[9px] font-bold text-slate-500" x-text="cell.number"></span>
                        <span x-show="cell.slot" class="absolute bottom-0 right-0.5 text-[7px] sm:text-[9px] font-black text-accent" x-text="cell.slot"></span>
                        <span x-text="letterAt(r, c)"></span>
                      </button>
                    </template>
                  </template>
                </div>
              </div>
            </div>

            <!-- Kotak jawaban soal terpilih -->
            <div class="rounded-2xl bg-white p-4 shadow-xl" x-show="current()">
              <template x-if="current()">
                <div>
                  <p class="text-[10px] font-black uppercase tracking-widest text-muted" x-text="current().number + ' ' + (current().direction === 'ACROSS' ? 'Mendatar' : 'Menurun') + ' · ' + current().length + ' huruf · ' + current().points + ' poin'"></p>
                  <p class="font-bold text-slate-800 mt-1" x-text="current().clue"></p>
                  <div x-show="!solved[selected]" class="mt-3 flex flex-col sm:flex-row gap-2">
                    <input type="text" x-ref="answerInput" x-model="answer" @keydown.enter.prevent="submitAnswer()" :maxlength="current().length" autocomplete="off" autocapitalize="characters"
                           @input="answer = $event.target.value.toUpperCase().replace(/[^A-Z]/g, '')" :placeholder="'_'.repeat(current().length)"
                           class="flex-1 min-w-0 border border-slate-300 focus:border-primary rounded-xl px-4 py-2.5 font-black tracking-[0.3em] text-primary uppercase outline-none">
                    <div class="flex gap-2">
                      <button type="button" @click="submitAnswer()" :disabled="busy || !answer" class="flex-1 sm:flex-none rounded-xl bg-primary text-white px-4 py-2.5 font-bold text-sm disabled:opacity-50">Jawab</button>
                      <button type="button" @click="askHint()" :disabled="busy || state.hintsLeft <= 0" class="flex-1 sm:flex-none rounded-xl bg-white border border-slate-300 text-primary px-3 py-2.5 font-bold text-sm disabled:opacity-40" :title="'Membuka satu huruf, −${HINT_COST} poin'">
                        <i class="bi bi-lightbulb"></i> Tanya Ahli Taurat (<span x-text="state.hintsLeft"></span>)
                      </button>
                    </div>
                  </div>
                  <p x-show="feedback" class="mt-2 text-sm font-bold" :class="feedbackOk ? 'text-success' : 'text-error'" x-text="feedback"></p>
                  <p x-show="solved[selected] && explanations[selected]" class="mt-2 text-sm text-slate-600 bg-slate-50 rounded-xl p-3" x-text="explanations[selected]"></p>
                </div>
              </template>
            </div>
          </div>

          <!-- Kata rahasia dan daftar soal -->
          <div class="lg:col-span-5 space-y-4">
            <div class="rounded-2xl bg-primary-dark border-2 border-highlight p-4 text-white shadow-xl">
              <p class="text-[10px] font-black uppercase tracking-widest text-highlight"><i class="bi bi-key-fill"></i> Kata Rahasia</p>
              <p class="text-sm text-white/85 mt-1" x-text="'Petunjuk: ' + puzzle.secret.clue"></p>
              <div class="flex flex-wrap gap-1.5 mt-3">
                <template x-for="(slot, i) in secretSlots()" :key="i">
                  <span class="w-8 h-9 rounded-lg flex items-center justify-center font-black text-lg border-2"
                        :class="slot ? 'bg-highlight text-primary border-highlight' : 'bg-white/5 border-white/30 text-white/40'" x-text="slot || (i + 1)"></span>
                </template>
              </div>
              <div x-show="!state.secretSolved && state.secretGuessesLeft > 0" class="mt-3 flex gap-2">
                <input type="text" x-model="secretGuess" @keydown.enter.prevent="guessSecret()" :maxlength="puzzle.secret.length" autocomplete="off"
                       @input="secretGuess = $event.target.value.toUpperCase().replace(/[^A-Z]/g, '')" placeholder="Tebak kata rahasia"
                       class="flex-1 min-w-0 rounded-xl px-3 py-2 bg-white text-primary font-black tracking-widest uppercase outline-none">
                <button type="button" @click="guessSecret()" :disabled="busy || !secretGuess" class="rounded-xl bg-highlight text-primary px-4 py-2 font-black text-sm disabled:opacity-50">Tebak</button>
              </div>
              <p class="text-xs mt-2" :class="state.secretSolved ? 'text-green-300 font-bold' : 'text-white/60'"
                 x-text="state.secretSolved ? 'Kata rahasia terpecahkan! +' + secretBonus + ' poin' : ('Bonus sekarang: ' + secretValue() + ' poin · sisa tebakan ' + state.secretGuessesLeft)"></p>
              <p x-show="secretFeedback" class="text-xs mt-1 text-red-200 font-bold" x-text="secretFeedback"></p>
            </div>

            <div class="rounded-2xl bg-white p-4 shadow-xl">
              <template x-for="dir in ['ACROSS', 'DOWN']" :key="dir">
                <div class="mb-3 last:mb-0">
                  <p class="text-[10px] font-black uppercase tracking-widest text-muted mb-1.5" x-text="dir === 'ACROSS' ? 'Mendatar' : 'Menurun'"></p>
                  <template x-for="item in cluesIn(dir)" :key="item.i">
                    <button type="button" @click="select(item.i)" class="w-full text-left flex gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors"
                            :class="selected === item.i ? 'bg-highlight/30' : 'hover:bg-slate-50'">
                      <span class="font-black text-primary w-6 shrink-0" x-text="item.c.number"></span>
                      <span class="flex-1" :class="solved[item.i] ? 'line-through text-slate-400' : 'text-slate-700'" x-text="item.c.clue"></span>
                      <i x-show="solved[item.i]" class="bi bi-check-circle-fill text-success"></i>
                    </button>
                  </template>
                </div>
              </template>
            </div>
          </div>
        </div>
      </section>

      <!-- Layar 3: hasil -->
      <section x-show="screen === 'hasil'" style="display:none" class="max-w-3xl mx-auto">
        <template x-if="result">
          <div class="space-y-4">
            <div class="rounded-2xl bg-white p-6 text-center shadow-2xl border-y-8 border-highlight">
              <p class="text-xs font-black uppercase tracking-[0.3em] text-muted" x-text="result.perfect ? 'Gulungan pulih sempurna' : 'Gulungan disimpan'"></p>
              <div class="text-4xl mt-2 tracking-widest">
                <template x-for="n in 3" :key="n"><i class="bi" :class="n <= result.stars ? 'bi-star-fill text-highlight' : 'bi-star text-slate-300'"></i></template>
              </div>
              <p class="font-poppins font-bold text-3xl text-primary mt-2" x-text="result.score + ' / ' + result.maxScore"></p>
              <p class="text-success font-bold mt-1" x-text="'+' + result.xp + ' XP' + (result.bonusXp ? ' (termasuk bonus ' + result.bonusXp + ')' : '')"></p>
              <p class="text-sm text-slate-500 mt-1" x-text="result.newWords.length ? result.newWords.length + ' kata baru masuk Kamus Kata: ' + result.newWords.join(', ') : 'Tidak ada kata baru di Kamus Kata kali ini.'"></p>
              <div class="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
                <button type="button" @click="screen = 'pilih'; result = null" class="rounded-xl bg-accent hover:bg-accent-hover text-white px-5 py-2.5 font-bold">Gulungan Lain</button>
                <a href="/kota/kamus" class="rounded-xl bg-white border border-slate-300 text-primary px-5 py-2.5 font-bold">Buka Kamus Kata</a>
                <a href="/kota" class="rounded-xl bg-white border border-slate-300 text-primary px-5 py-2.5 font-bold">Kembali ke Kota</a>
              </div>
            </div>
            <div class="rounded-2xl bg-primary-dark border-2 border-highlight p-4 text-white">
              <p class="text-[10px] font-black uppercase tracking-widest text-highlight">Kata Rahasia</p>
              <p class="font-black text-2xl tracking-widest mt-1" x-text="result.secret.word"></p>
              <p class="text-sm text-white/80" x-text="result.secret.clue"></p>
              <p class="text-xs text-white/60 mt-1" x-text="result.secret.explanation"></p>
            </div>
            <div class="rounded-2xl bg-white p-4 shadow-xl divide-y divide-slate-100">
              <template x-for="c in result.clues" :key="c.number + c.direction">
                <div class="py-2.5 flex gap-3">
                  <i class="bi mt-0.5" :class="c.solved ? 'bi-check-circle-fill text-success' : 'bi-x-circle-fill text-error'"></i>
                  <div class="min-w-0">
                    <p class="text-sm text-slate-700"><b class="text-primary" x-text="c.number + (c.direction === 'ACROSS' ? ' Mendatar' : ' Menurun')"></b> · <span x-text="c.clue"></span></p>
                    <p class="font-black tracking-widest text-primary" x-text="c.answer"></p>
                    <p class="text-xs text-slate-500" x-text="c.explanation"></p>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </template>
      </section>
    </div>
  </div>

  <script>
    function gulunganGame() {
      return {
        playerName: ${JSON.stringify(playerName).replace(/</g, "\\u003c")},
        levels: [
          { key: 'MUDAH', name: 'Mudah', count: ${countOf("MUDAH")}, desc: 'Tokoh, tempat, dan benda yang terkenal di Perjanjian Baru.', badge: 'bg-green-100 text-green-700', border: 'border-success' },
          { key: 'SEDANG', name: 'Sedang', count: ${countOf("SEDANG")}, desc: 'Campuran soal mudah dan kisah Injil serta Kisah Para Rasul.', badge: 'bg-yellow-100 text-yellow-700', border: 'border-highlight' },
          { key: 'SULIT', name: 'Sulit', count: ${countOf("SULIT")}, desc: 'Nama dan tempat yang jarang dibahas. Untuk penyalin berpengalaman!', badge: 'bg-red-100 text-red-700', border: 'border-error' },
        ],
        screen: 'pilih', loading: false, busy: false, error: '',
        sessionId: null, puzzle: { grid: [], clues: [], secret: { length: 0, clue: '' }, gridSize: 0, level: 'MUDAH' },
        state: { score: 0, hintsLeft: 0, secretGuessesLeft: 0, secretSolved: false, solvedCount: 0 },
        letters: {}, solved: {}, explanations: {}, selected: null, answer: '', feedback: '', feedbackOk: false,
        secretGuess: '', secretFeedback: '', secretBonus: 0, result: null,

        levelName() { return (this.levels.find(l => l.key === this.puzzle.level) || {}).name || ''; },
        async post(path, body) {
          const res = await fetch('/api/kota/gulungan/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          const json = await res.json().catch(() => ({}));
          if (res.status === 401) { window.location.href = '/?auth=masuk&kembali=/kota/gulungan'; throw new Error('login'); }
          if (!res.ok) throw new Error(json.error || 'Terjadi kesalahan. Coba lagi.');
          return json;
        },
        async start(level) {
          this.loading = true; this.error = '';
          try {
            const json = await this.post('mulai', { tingkat: level });
            this.sessionId = json.sessionId; this.puzzle = json.puzzle; this.state = json.state;
            this.letters = {}; this.solved = {}; this.explanations = {}; this.answer = ''; this.feedback = '';
            this.secretGuess = ''; this.secretFeedback = ''; this.secretBonus = 0; this.result = null;
            this.screen = 'main';
            this.select(0);
          } catch (e) { if (e.message !== 'login') this.error = e.message; }
          finally { this.loading = false; }
        },
        cluesIn(dir) { return this.puzzle.clues.map((c, i) => ({ c, i })).filter(x => x.c.direction === dir); },
        current() { return this.selected === null ? null : this.puzzle.clues[this.selected]; },
        cellsOf(c) { return Array.from({ length: c.length }, (_, k) => c.direction === 'ACROSS' ? [c.startRow, c.startCol + k] : [c.startRow + k, c.startCol]); },
        letterAt(r, c) { return this.letters[r + ',' + c] || ''; },
        select(i) {
          this.selected = i; this.answer = ''; this.feedback = '';
          this.$nextTick(() => { if (this.$refs.answerInput && window.innerWidth >= 640) this.$refs.answerInput.focus(); });
        },
        // Klik kotak: pilih soal yang melewati kotak itu (klik lagi untuk berganti arah)
        pickCell(r, c) {
          const hits = this.puzzle.clues.map((cl, i) => ({ cl, i })).filter(x => this.cellsOf(x.cl).some(([a, b]) => a === r && b === c));
          if (!hits.length) return;
          const at = hits.findIndex(x => x.i === this.selected);
          this.select(hits[(at + 1) % hits.length].i);
        },
        cellClass(r, c, cell) {
          if (cell.isBlack) return 'bg-primary-dark cursor-default';
          const cur = this.current();
          const inCurrent = cur && this.cellsOf(cur).some(([a, b]) => a === r && b === c);
          const base = cell.slot ? 'ring-2 ring-inset ring-highlight ' : '';
          return base + (inCurrent ? 'bg-highlight/40 text-primary' : 'bg-white text-primary hover:bg-slate-50');
        },
        secretSlots() {
          const cells = [];
          this.puzzle.grid.forEach((row, r) => row.forEach((cell, c) => { if (cell.slot) cells[cell.slot - 1] = this.letterAt(r, c); }));
          return Array.from({ length: this.puzzle.secret.length }, (_, i) => cells[i] || '');
        },
        secretValue() { return ${SECRET_BASE} + ${SECRET_PER_EMPTY} * this.secretSlots().filter(s => !s).length; },
        async submitAnswer() {
          const i = this.selected, c = this.current();
          if (!c || !this.answer || this.busy) return;
          if (this.answer.length !== c.length) { this.feedbackOk = false; this.feedback = 'Jawaban harus ' + c.length + ' huruf.'; return; }
          this.busy = true;
          try {
            const json = await this.post('jawab', { sessionId: this.sessionId, clueIndex: i, answer: this.answer });
            this.state = json.state;
            if (json.correct) {
              this.cellsOf(c).forEach(([r, k], n) => { this.letters[r + ',' + k] = json.answer[n]; });
              this.solved[i] = true; this.explanations[i] = json.explanation || '';
              this.feedbackOk = true; this.feedback = 'Benar! +' + c.points + ' poin';
              this.answer = '';
              const next = this.puzzle.clues.findIndex((_, k) => !this.solved[k]);
              if (next === -1 && (this.state.secretSolved || this.state.secretGuessesLeft <= 0)) { await this.finish(true); return; }
            } else {
              this.feedbackOk = false; this.feedback = 'Belum tepat. Coba lagi atau tanya Ahli Taurat.';
            }
          } catch (e) { this.feedbackOk = false; this.feedback = e.message; }
          finally { this.busy = false; }
        },
        async askHint() {
          if (this.busy || this.selected === null) return;
          this.busy = true;
          try {
            const json = await this.post('bantuan', { sessionId: this.sessionId, clueIndex: this.selected });
            this.letters[json.row + ',' + json.col] = json.letter; this.state = json.state;
            this.feedbackOk = true; this.feedback = 'Ahli Taurat membuka huruf ' + json.letter + ' (−${HINT_COST} poin).';
          } catch (e) { this.feedbackOk = false; this.feedback = e.message; }
          finally { this.busy = false; }
        },
        async guessSecret() {
          if (!this.secretGuess || this.busy) return;
          if (this.secretGuess.length !== this.puzzle.secret.length) { this.secretFeedback = 'Kata rahasia ' + this.puzzle.secret.length + ' huruf.'; return; }
          this.busy = true; this.secretFeedback = '';
          try {
            const json = await this.post('rahasia', { sessionId: this.sessionId, guess: this.secretGuess });
            this.state = json.state;
            if (json.correct) {
              this.secretBonus = json.bonus || 0;
              this.puzzle.grid.forEach((row, r) => row.forEach((cell, c) => { if (cell.slot) this.letters[r + ',' + c] = json.word[cell.slot - 1]; }));
              if (this.puzzle.clues.every((_, k) => this.solved[k])) { await this.finish(true); return; }
            } else {
              this.secretFeedback = 'Bukan itu (−${WRONG_SECRET_COST} poin).';
            }
            this.secretGuess = '';
          } catch (e) { this.secretFeedback = e.message; }
          finally { this.busy = false; }
        },
        async finish(auto = false) {
          if (!auto && this.puzzle.clues.some((_, k) => !this.solved[k]) && !confirm('Masih ada soal yang belum terjawab. Selesaikan gulungan sekarang?')) return;
          this.busy = true;
          try {
            this.result = await this.post('selesai', { sessionId: this.sessionId });
            this.screen = 'hasil';
            window.scrollTo(0, 0);
          } catch (e) { this.feedbackOk = false; this.feedback = e.message; }
          finally { this.busy = false; }
        },
      };
    }
  </script>
`;
