import { WordSearchGame } from "./WordSearchGame";
import { CrosswordGame } from "./CrosswordGame";

// Isi jendela Preview Soal untuk peninjau (Pakar & Ketua Tim).
// Kunci jawaban dan penjelasan langsung terlihat, jadi peninjau tidak perlu menjawab dulu untuk pindah soal.
// Memakai data Alpine milik dashboard: activeProject, previewQuestions, currentQuestionIndex, gameData, showPreview.
export const PreviewSoalPeninjau = () => `
            <div x-show="activeProject?.type === 'GAME'" x-data="{ lihatGrid: false }" x-effect="showPreview || (lihatGrid = false)" class="w-full max-w-2xl text-left">

              <!-- TTS & Word Search: daftar kunci, grid hanya bila ingin dicoba -->
              <template x-if="['WORD_SEARCH', 'CROSSWORD'].includes(activeProject?.gameType) && gameData">
                <div>
                  <div class="flex justify-center gap-2 mb-5">
                    <button type="button" @click="lihatGrid = false" :class="!lihatGrid ? 'bg-primary text-white' : 'bg-white text-primary'" class="border border-solid border-primary/20 cursor-pointer font-[inherit] px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest"><i class="bi bi-list-check mr-1"></i>Daftar Kunci</button>
                    <button type="button" @click="lihatGrid = true" :class="lihatGrid ? 'bg-primary text-white' : 'bg-white text-primary'" class="border border-solid border-primary/20 cursor-pointer font-[inherit] px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest"><i class="bi bi-grid-3x3 mr-1"></i>Coba di Grid</button>
                  </div>

                  <div x-show="!lihatGrid">
                    <template x-if="activeProject?.gameType === 'CROSSWORD'">
                      <div class="space-y-3">
                        <p class="text-xs font-bold text-muted" x-text="(gameData?.clues || []).length + ' petunjuk'"></p>
                        <template x-for="(c, i) in [...(gameData?.clues || [])].sort((a, b) => (a.direction === b.direction ? 0 : (a.direction === 'ACROSS' ? -1 : 1)) || (a.number - b.number))" :key="i">
                          <div class="bg-white rounded-xl border border-solid border-slate-200 p-4">
                            <div class="flex items-center gap-2 mb-1">
                              <span class="bg-primary text-white text-[10px] font-black rounded-md px-2 py-0.5" x-text="c.number + (c.direction === 'ACROSS' ? ' Mendatar' : ' Menurun')"></span>
                            </div>
                            <p class="text-sm font-bold text-primary" x-text="c.clue"></p>
                            <p class="mt-2"><span class="text-[10px] font-black text-muted uppercase tracking-widest mr-2">Jawaban</span><span class="bg-green-50 text-green-700 border border-solid border-green-200 rounded-md px-2 py-0.5 text-sm font-black tracking-widest" x-text="c.answer"></span></p>
                            <p class="text-xs mt-2" :class="c.explanation ? 'text-slate-600' : 'text-error font-bold'" x-text="c.explanation || 'Belum ada penjelasan.'"></p>
                          </div>
                        </template>
                      </div>
                    </template>
                    <template x-if="activeProject?.gameType === 'WORD_SEARCH'">
                      <div class="space-y-3">
                        <p class="text-xs font-bold text-muted" x-text="(gameData?.words || []).length + ' kata'"></p>
                        <template x-for="(w, i) in (gameData?.words || [])" :key="i">
                          <div class="bg-white rounded-xl border border-solid border-slate-200 p-4">
                            <span class="bg-green-50 text-green-700 border border-solid border-green-200 rounded-md px-2 py-0.5 text-sm font-black tracking-widest" x-text="typeof w === 'string' ? w : w.word"></span>
                            <p class="text-xs mt-2" :class="w?.explanation ? 'text-slate-600' : 'text-error font-bold'" x-text="w?.explanation || 'Belum ada penjelasan.'"></p>
                          </div>
                        </template>
                      </div>
                    </template>
                  </div>

                  <template x-if="lihatGrid && activeProject?.gameType === 'WORD_SEARCH'">
                    <div class="w-full text-center">
                      ${WordSearchGame({ projectVar: 'activeProject', gameDataVar: 'gameData' })}
                    </div>
                  </template>
                  <template x-if="lihatGrid && activeProject?.gameType === 'CROSSWORD'">
                    <div class="w-full text-center">
                      ${CrosswordGame({ projectVar: 'activeProject', gameDataVar: 'gameData', isReadOnly: 'true' })}
                    </div>
                  </template>
                </div>
              </template>

              <!-- Quiz & Fill the Blank: satu soal per layar, kunci langsung terlihat, bebas pindah soal -->
              <template x-if="!['WORD_SEARCH', 'CROSSWORD'].includes(activeProject?.gameType) && previewQuestions.length">
                <div @keydown.window.arrow-right="showPreview && currentQuestionIndex < previewQuestions.length - 1 && currentQuestionIndex++"
                     @keydown.window.arrow-left="showPreview && currentQuestionIndex > 0 && currentQuestionIndex--">
                  <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span class="bg-primary text-highlight px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest" x-text="'Soal ' + (currentQuestionIndex + 1) + ' / ' + previewQuestions.length"></span>
                    <span x-show="previewQuestions[currentQuestionIndex]?.difficulty" class="bg-primary-soft text-primary px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest" x-text="'Tingkat ' + String(previewQuestions[currentQuestionIndex]?.difficulty || '').toLowerCase()"></span>
                  </div>

                  <template x-if="activeProject?.gameType === 'QUIZ'">
                    <div>
                      <h3 class="text-base md:text-lg font-bold text-primary mb-4 leading-relaxed" x-text="previewQuestions[currentQuestionIndex]?.question"></h3>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <template x-for="opt in ['A', 'B', 'C', 'D']" :key="opt">
                          <div class="border-2 border-solid p-3 rounded-xl font-bold flex items-center gap-3 text-sm"
                               :class="opt === previewQuestions[currentQuestionIndex]?.correctAnswer ? 'border-green-500 bg-green-50 text-green-800' : 'border-slate-100 bg-white text-primary'">
                            <span class="h-8 w-8 rounded-lg flex items-center justify-center font-black shrink-0"
                                  :class="opt === previewQuestions[currentQuestionIndex]?.correctAnswer ? 'bg-green-500 text-white' : 'bg-slate-100'" x-text="opt"></span>
                            <span class="flex-1" x-text="previewQuestions[currentQuestionIndex]?.['option' + opt]"></span>
                            <span x-show="opt === previewQuestions[currentQuestionIndex]?.correctAnswer" class="text-[10px] font-black uppercase tracking-widest text-green-700 shrink-0"><i class="bi bi-check-circle-fill mr-1"></i>Kunci</span>
                          </div>
                        </template>
                      </div>
                      <div class="mt-4 p-4 rounded-xl border-2 border-dashed" :class="previewQuestions[currentQuestionIndex]?.explanation ? 'bg-white border-slate-200' : 'bg-red-50 border-red-200'">
                        <p class="text-[10px] font-black uppercase tracking-widest text-muted mb-1">Penjelasan</p>
                        <p class="text-sm" :class="previewQuestions[currentQuestionIndex]?.explanation ? 'text-slate-700' : 'text-error font-bold'" x-text="previewQuestions[currentQuestionIndex]?.explanation || 'Belum ada penjelasan.'"></p>
                      </div>
                    </div>
                  </template>

                  <template x-if="activeProject?.gameType === 'FILL_THE_BLANK'">
                    <div>
                      <div class="text-base font-bold text-primary leading-relaxed bg-white p-5 rounded-xl border-2 border-solid border-slate-100" x-html="window.ftbDenganKunci(previewQuestions[currentQuestionIndex])"></div>
                      <div class="mt-4 p-4 rounded-xl border-2 border-dashed border-slate-200 bg-white space-y-2">
                        <p class="text-[10px] font-black uppercase tracking-widest text-muted">Kata rumpang & penjelasan</p>
                        <template x-for="(a, ai) in (previewQuestions[currentQuestionIndex]?.answers || [])" :key="ai">
                          <p class="text-sm"><span class="bg-green-50 text-green-700 border border-solid border-green-200 rounded-md px-2 py-0.5 font-black mr-2" x-text="a.word"></span><span :class="a.explanation ? 'text-slate-700' : 'text-error font-bold'" x-text="a.explanation || 'Belum ada penjelasan.'"></span></p>
                        </template>
                      </div>
                    </div>
                  </template>

                  <div class="flex gap-3 mt-5 justify-between">
                    <button type="button" @click="currentQuestionIndex--" :disabled="currentQuestionIndex === 0" class="bg-slate-100 text-slate-700 border-0 font-[inherit] cursor-pointer disabled:opacity-40 disabled:cursor-default px-5 py-2 rounded-xl font-black text-sm"><i class="bi bi-arrow-left mr-1"></i>Sebelumnya</button>
                    <button type="button" @click="currentQuestionIndex++" :disabled="currentQuestionIndex >= previewQuestions.length - 1" class="bg-primary text-white border-0 font-[inherit] cursor-pointer disabled:opacity-40 disabled:cursor-default px-5 py-2 rounded-xl font-black text-sm">Berikutnya<i class="bi bi-arrow-right ml-1"></i></button>
                  </div>

                  <div class="mt-5">
                    <p class="text-[10px] font-black uppercase tracking-widest text-muted mb-2">Lompat ke soal</p>
                    <div class="flex flex-wrap gap-1.5">
                      <template x-for="(q, i) in previewQuestions" :key="i">
                        <button type="button" @click="currentQuestionIndex = i" :aria-label="'Soal ' + (i + 1)"
                                :class="i === currentQuestionIndex ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-slate-200 hover:border-primary'"
                                class="w-9 h-9 rounded-lg border border-solid font-[inherit] cursor-pointer text-xs font-black" x-text="i + 1"></button>
                      </template>
                    </div>
                  </div>
                </div>
              </template>
            </div>
            <script>
              // Kalimat Fill the Blank dengan kata rumpang disorot. Teks di-escape dulu (cegah XSS); kata ditandai lewat penanda sementara.
              window.ftbDenganKunci = function (q) {
                if (!q || !q.fullText) return '';
                var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); };
                var teks = String(q.fullText), tanda = [];
                (q.answers || []).map(function (a) { return String((a && a.word) || ''); }).filter(Boolean)
                  .sort(function (a, b) { return b.length - a.length; })
                  .forEach(function (kata) {
                    var hasil = '', sisa = teks, idx;
                    while ((idx = sisa.toLowerCase().indexOf(kata.toLowerCase())) !== -1) {
                      hasil += sisa.slice(0, idx) + '\\u0000' + String.fromCharCode(0xE000 + tanda.length) + '\\u0000';
                      tanda.push(sisa.slice(idx, idx + kata.length));
                      sisa = sisa.slice(idx + kata.length);
                    }
                    teks = hasil + sisa;
                  });
                return esc(teks).replace(/\\u0000([\\uE000-\\uF8FF])\\u0000/g, function (_, c) {
                  return '<mark class="bg-green-100 text-green-800 font-black px-1.5 rounded">' + esc(tanda[c.charCodeAt(0) - 0xE000]) + '</mark>';
                });
              };
            </script>
`;
