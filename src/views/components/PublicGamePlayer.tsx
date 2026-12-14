import { WordSearchGame, WordSearchGameScript } from "./WordSearchGame";
import { CrosswordGame, CrosswordGameScript } from "./CrosswordGame";

export const PublicGamePlayer = () => {
  return `
    <div x-data="publicGamePlayerData()" @game-level-finish="finishLevel($event.detail)">
      <!-- Game Modal Player -->
      <div x-show="isPlaying" x-cloak x-transition class="fixed inset-0 bg-primary/95 flex items-center justify-center z-[9999] backdrop-blur-xl p-4 md:p-6">
         <!-- Game Container -->
         <div class="bg-white w-full max-w-5xl h-[95vh] md:h-[90vh] rounded-[2rem] md:rounded-[3rem] shadow-2xl flex flex-col overflow-hidden relative border-4 md:border-8 border-white/20">
            
            <template x-if="isPlaying && !gameFinished && !showLevelMap && activeGame?.gameType !== 'WORD_SEARCH' && activeGame?.gameType !== 'CROSSWORD' && activeGame?.gameType !== 'ADVENTURE'">
               <!-- Layar main Quiz/FTB: panggung biru tua, ilustrasi Alkitab di kiri, soal dalam balon pikiran di kanan,
                    progres per soal di rel kanan (tablet/desktop) atau bilah atas (HP) -->
               <div class="relative flex flex-col h-full bg-gradient-to-br from-primary to-primary-dark text-white overflow-hidden">
                  <!-- Hiasan latar: tanda tanya dan kilau samar -->
                  <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                     <span class="absolute -left-6 bottom-6 text-[10rem] font-black leading-none text-white/5 font-heading">?</span>
                     <span class="absolute right-24 -top-10 text-[8rem] font-black leading-none text-white/5 font-heading rotate-12">?</span>
                     <i class="bi bi-stars absolute left-[8%] top-1/3 text-3xl text-highlight/20"></i>
                  </div>

                  <!-- Header: waktu (Quiz), judul & nomor soal, lalu streak, skor, suara, keluar -->
                  <div class="relative z-20 px-3 md:px-8 pt-3 md:pt-5 pb-2 flex justify-between items-start gap-3">
                     <div class="flex items-start gap-3 md:gap-4 min-w-0">
                        <!-- Kotak waktu seperti jam pertandingan; merah dan berdenyut di 5 detik terakhir -->
                        <div x-show="activeGame?.gameType === 'QUIZ'" class="shrink-0 h-12 w-12 md:h-16 md:w-16 rounded-xl md:rounded-2xl flex flex-col items-center justify-center shadow-lg transition-colors"
                             :class="timeLeft <= 5 && !showFeedback ? 'bg-red-600 anim-pulse' : 'bg-accent'" :aria-label="'Sisa waktu ' + timeLeft + ' detik'">
                           <span class="text-lg md:text-2xl font-black leading-none tabular-nums" x-text="showFeedback ? '–' : timeLeft"></span>
                           <span class="text-[9px] md:text-[10px] font-bold uppercase tracking-widest opacity-90">dtk</span>
                        </div>
                        <div x-show="activeGame?.gameType !== 'QUIZ'" class="shrink-0 h-12 w-12 md:h-16 md:w-16 rounded-xl md:rounded-2xl bg-highlight text-primary flex items-center justify-center text-2xl shadow-lg"><i class="bi bi-input-cursor-text"></i></div>
                        <div class="min-w-0 pt-1">
                           <h3 class="text-xs md:text-sm font-bold uppercase tracking-widest text-highlight truncate" x-text="activeGame?.title"></h3>
                           <p class="text-[10px] md:text-xs font-medium text-white/70 uppercase tracking-widest" x-text="(levelCount() > 1 ? 'Level ' + currentLevel + ' · ' : '') + 'Soal ' + (currentIndex + 1) + ' dari ' + questions.length"></p>
                        </div>
                     </div>
                     <div class="flex items-center gap-3 md:gap-6 shrink-0">
                        <!-- Penanda streak: muncul mulai 2 benar beruntun, berdenyut tiap bertambah, menyala Highlight mulai 5 -->
                        <template x-for="n in (streak >= 2 ? [streak] : [])" :key="n">
                           <div class="flex items-center gap-1 bg-accent text-white px-3 py-1 rounded-full text-xs md:text-sm font-black anim-bump" :class="streak >= 5 ? 'ring-2 ring-highlight shadow-[0_0_14px_rgba(255,193,7,0.7)]' : ''" :title="streak + ' jawaban benar beruntun'">
                              <i class="bi bi-fire" :class="streak >= 5 ? 'text-highlight' : ''"></i><span x-text="streak"></span>
                           </div>
                        </template>
                        <!-- Skor selalu terlihat (juga di HP); "+poin" melayang saat jawaban benar -->
                        <div class="text-right relative">
                           <p class="text-[9px] font-medium uppercase opacity-60"><span class="hidden sm:inline">Skor Saat Ini</span><span class="sm:hidden">Skor</span></p>
                           <div class="text-base md:text-lg font-bold text-highlight tabular-nums" :class="pointsPop ? 'anim-pop' : ''" x-text="currentScore"></div>
                           <span x-show="pointsPop" class="absolute right-full mr-2 bottom-0 text-sm md:text-base font-black text-highlight whitespace-nowrap anim-float pointer-events-none" x-text="pointsPop"></span>
                        </div>
                        <div class="flex items-center gap-1 md:gap-2">
                           <button @click="toggleSound()" class="bg-white/10 hover:bg-white/20 text-white h-9 w-9 md:h-12 md:w-12 rounded-full transition-all flex items-center justify-center" :title="soundOn ? 'Matikan suara' : 'Nyalakan suara'" :aria-label="soundOn ? 'Matikan suara' : 'Nyalakan suara'">
                              <i class="bi text-base md:text-lg" :class="soundOn ? 'bi-volume-up-fill' : 'bi-volume-mute-fill'"></i>
                           </button>
                           <button @click="quitGame()" class="bg-white/10 hover:bg-red-500 text-white h-9 w-9 md:h-12 md:w-12 rounded-full transition-all flex items-center justify-center" aria-label="Keluar dari permainan">
                              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 md:h-6 md:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                           </button>
                        </div>
                     </div>
                  </div>

                  <!-- Bilah hitung mundur Quiz (habis waktu = dianggap salah) -->
                  <div x-show="activeGame?.gameType === 'QUIZ' && !showFeedback" class="relative z-10 px-3 md:px-8">
                     <div class="h-1.5 bg-white/15 rounded-full overflow-hidden">
                        <div class="h-full rounded-full transition-all duration-1000 ease-linear" :class="timeLeft <= 5 ? 'bg-red-500' : 'bg-highlight'" :style="'width: ' + (timeLeft / QUIZ_SECONDS * 100) + '%'"></div>
                     </div>
                  </div>

                  <!-- HP: satu bilah kemajuan + "5/30" + jumlah benar -->
                  <div class="sm:hidden relative z-10 flex items-center gap-3 w-full px-3 pt-2">
                     <div class="flex-1 h-2.5 bg-white/15 rounded-full overflow-hidden">
                        <div class="h-full bg-highlight rounded-full transition-all duration-500" :style="'width: ' + (questions.length ? ((correctCount + wrongCount) / questions.length * 100) : 0) + '%'"></div>
                     </div>
                     <span class="text-xs font-black tabular-nums" x-text="(currentIndex + 1) + '/' + questions.length"></span>
                     <span class="text-xs font-black text-green-400 tabular-nums flex items-center gap-1" title="Jawaban benar"><i class="bi bi-check-circle-fill"></i><span x-text="correctCount"></span></span>
                  </div>

                  <!-- Pop-up combo -->
                  <div x-show="comboText" x-transition.opacity class="absolute left-1/2 -translate-x-1/2 top-24 md:top-28 z-30 bg-accent text-white px-5 py-2 rounded-full font-black uppercase tracking-widest text-xs md:text-sm whitespace-nowrap shadow-xl anim-pop pointer-events-none">
                     <i class="bi bi-fire"></i> <span x-text="comboText"></span>
                  </div>

                  <!-- Isi: ilustrasi (tablet/desktop) | soal & jawaban | rel progres -->
                  <div class="relative z-10 flex-1 min-h-0 flex">
                     <!-- Ilustrasi Alkitab terbuka bercahaya dengan tanda tanya (SVG, tanpa gambar dari luar) -->
                     <div class="hidden md:flex w-5/12 items-end justify-center pl-6 pb-6" aria-hidden="true">
                        <svg viewBox="0 0 400 400" class="w-full max-w-sm anim-bob">
                           <circle cx="200" cy="250" r="160" fill="#FFC107" opacity="0.08"/>
                           <circle cx="200" cy="250" r="105" fill="#FFC107" opacity="0.10"/>
                           <g stroke="#FFC107" stroke-width="5" stroke-linecap="round" opacity="0.55">
                              <line x1="200" y1="175" x2="200" y2="95"/><line x1="160" y1="182" x2="120" y2="112"/><line x1="240" y1="182" x2="280" y2="112"/>
                              <line x1="128" y1="200" x2="66" y2="152"/><line x1="272" y1="200" x2="334" y2="152"/>
                           </g>
                           <path d="M60 312 C110 298 160 300 200 322 C240 300 290 298 340 312 L340 300 C290 287 240 290 200 310 C160 290 110 287 60 300 Z" fill="#FFC107"/>
                           <path d="M200 312 C160 292 112 290 66 300 L66 180 C112 168 160 170 200 192 Z" fill="#E2E8F0"/>
                           <path d="M200 312 C240 292 288 290 334 300 L334 180 C288 168 240 170 200 192 Z" fill="#E2E8F0"/>
                           <path d="M200 302 C160 282 112 280 72 290 L72 172 C112 160 160 162 200 184 Z" fill="#FFFFFF"/>
                           <path d="M200 302 C240 282 288 280 328 290 L328 172 C288 160 240 162 200 184 Z" fill="#FFFFFF"/>
                           <line x1="200" y1="184" x2="200" y2="302" stroke="#CBD5E1" stroke-width="3"/>
                           <g stroke="#CBD5E1" stroke-width="4" stroke-linecap="round">
                              <line x1="92" y1="200" x2="182" y2="208"/><line x1="92" y1="218" x2="182" y2="226"/><line x1="92" y1="236" x2="182" y2="244"/><line x1="92" y1="254" x2="160" y2="260"/>
                              <line x1="218" y1="226" x2="308" y2="218"/><line x1="218" y1="244" x2="308" y2="236"/><line x1="218" y1="262" x2="290" y2="256"/>
                           </g>
                           <g fill="#FF5722"><rect x="257" y="186" width="8" height="28" rx="2"/><rect x="247" y="194" width="28" height="8" rx="2"/></g>
                           <path d="M206 306 L222 306 L222 362 L214 352 L206 362 Z" fill="#FF5722"/>
                           <text x="282" y="112" font-size="120" font-weight="900" fill="#FFFFFF" transform="rotate(12 282 112)" font-family="Poppins, sans-serif">?</text>
                           <text x="62" y="118" font-size="84" font-weight="900" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.8" transform="rotate(-14 62 118)" font-family="Poppins, sans-serif">?</text>
                           <text x="338" y="258" font-size="54" font-weight="900" fill="none" stroke="#FFC107" stroke-width="3" opacity="0.8" transform="rotate(20 338 258)" font-family="Poppins, sans-serif">?</text>
                        </svg>
                     </div>

                     <!-- Soal dan jawaban (bisa digulir) -->
                     <div class="flex-1 min-w-0 overflow-y-auto px-4 md:px-6 py-4 md:py-6">
                        <div class="w-full max-w-xl mx-auto min-h-full flex flex-col justify-center">
                           <div class="text-center md:text-left mb-3">
                              <span class="inline-flex items-center gap-1 bg-white/10 border border-white/20 text-highlight px-3 py-1 rounded-full text-[10px] md:text-xs font-bold uppercase tracking-widest" x-text="questions[currentIndex]?.difficulty + ' · +' + (questions[currentIndex]?.score || getPoints(questions[currentIndex]?.difficulty)) + ' poin'"></span>
                           </div>

                           <!-- Balon pikiran berisi soal; titik-titik kecil mengarah ke ilustrasi -->
                           <div class="relative mb-5 md:mb-6">
                              <div class="relative bg-white text-primary rounded-[2rem] md:rounded-[2.5rem] px-5 py-6 md:px-8 md:py-8 shadow-2xl ring-4 ring-white/20">
                                 <template x-if="activeGame?.gameType === 'QUIZ'">
                                    <h2 class="font-heading text-lg md:text-2xl font-bold leading-snug text-center" x-text="questions[currentIndex]?.question"></h2>
                                 </template>
                                 <template x-if="activeGame?.gameType === 'FILL_THE_BLANK'">
                                    <div class="text-base md:text-lg font-medium leading-relaxed text-center" x-html="renderFTB(questions[currentIndex])"></div>
                                 </template>
                              </div>
                              <span class="hidden md:block absolute -left-5 bottom-4 h-5 w-5 rounded-full bg-white ring-4 ring-white/20"></span>
                              <span class="hidden md:block absolute -left-11 bottom-0 h-3 w-3 rounded-full bg-white ring-2 ring-white/20"></span>
                              <span class="md:hidden absolute left-10 -bottom-3 h-6 w-6 rotate-45 bg-white"></span>
                           </div>

                           <!-- Pilihan jawaban Quiz: tombol putih bertumpuk; benar hijau + centang, salah merah + silang -->
                           <template x-if="activeGame?.gameType === 'QUIZ'">
                              <div class="grid grid-cols-1 gap-2.5 md:gap-3 md:max-w-md md:mx-auto w-full">
                                 <template x-for="opt in ['A', 'B', 'C', 'D']">
                                    <button @click="selectAnswer(opt)"
                                       :class="{
                                          'border-highlight bg-yellow-50 scale-[1.02]': selectedAnswer === opt && !showFeedback,
                                          'border-green-500 bg-green-50 anim-correct': showFeedback && opt === quizFeedback?.correctAnswer,
                                          'border-red-500 bg-red-50 anim-shake': showFeedback && selectedAnswer === opt && opt !== quizFeedback?.correctAnswer,
                                          'border-transparent bg-white hover:border-highlight hover:-translate-y-0.5': !showFeedback && selectedAnswer !== opt,
                                          'border-transparent bg-white opacity-50': showFeedback && opt !== quizFeedback?.correctAnswer && selectedAnswer !== opt
                                       }"
                                       class="w-full border-4 px-3 py-2.5 md:px-4 md:py-3 rounded-xl md:rounded-2xl text-left flex items-center gap-3 transition-all group shadow-lg active:scale-95 disabled:cursor-default"
                                       :disabled="showFeedback">
                                       <span class="h-8 w-8 md:h-9 md:w-9 rounded-lg md:rounded-xl flex-shrink-0 flex items-center justify-center font-bold text-sm transition-colors"
                                             :class="showFeedback && opt === quizFeedback?.correctAnswer ? 'bg-green-500 text-white' : (showFeedback && selectedAnswer === opt ? 'bg-red-500 text-white' : 'bg-primary/10 text-primary group-hover:bg-highlight')">
                                          <span x-text="opt"></span>
                                       </span>
                                       <span class="flex-1 text-primary font-semibold text-sm md:text-base leading-snug" x-text="questions[currentIndex] ? questions[currentIndex]['option' + opt] : ''"></span>
                                       <i x-show="showFeedback && opt === quizFeedback?.correctAnswer" class="bi bi-check-circle-fill text-green-600 text-lg"></i>
                                       <i x-show="showFeedback && selectedAnswer === opt && opt !== quizFeedback?.correctAnswer" class="bi bi-x-circle-fill text-red-600 text-lg"></i>
                                    </button>
                                 </template>
                              </div>
                           </template>

                           <!-- Fill the Blank: tombol periksa -->
                           <template x-if="activeGame?.gameType === 'FILL_THE_BLANK'">
                              <div class="text-center mt-2 md:mt-0" x-show="!showFeedback">
                                 <button @click="checkAnswerFTB()" class="bg-accent text-white px-10 py-3 rounded-xl font-black uppercase tracking-widest shadow-xl hover:bg-accent-hover transition-all active:scale-95">Periksa Jawaban</button>
                              </div>
                           </template>

                           <!-- Pembahasan setelah menjawab -->
                           <div x-show="showFeedback" x-transition x-effect="if (showFeedback) setTimeout(() => $el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 150)" class="mt-5 md:mt-6 p-4 md:p-5 rounded-2xl text-left bg-white text-slate-700 border-l-8 shadow-xl md:max-w-md md:mx-auto w-full"
                                :class="isCorrect ? 'border-green-500' : 'border-red-500'">
                              <div class="flex items-center gap-2 mb-2">
                                 <i class="bi text-base md:text-lg" :class="isCorrect ? 'bi-check-circle-fill text-green-600' : (timedOut ? 'bi-alarm-fill text-red-600' : 'bi-lightbulb-fill text-red-600')"></i>
                                 <h4 class="font-black uppercase tracking-widest text-xs md:text-sm" :class="isCorrect ? 'text-green-800' : 'text-red-800'">
                                    <span x-text="isCorrect ? (streak >= 2 ? 'Tepat! ' + streak + ' benar beruntun' : 'Jawaban Kamu Tepat!') : (lostStreak >= 3 ? 'Streak ' + lostStreak + ' terputus. ' : '') + (timedOut ? 'Waktu Habis! Ini Penjelasannya:' : 'Belum Tepat, Ini Penjelasannya:')"></span>
                                 </h4>
                              </div>
                              <template x-if="activeGame?.gameType === 'QUIZ'">
                                 <p class="font-semibold italic text-sm md:text-base leading-relaxed" x-text="quizFeedback?.explanation"></p>
                              </template>
                              <template x-if="activeGame?.gameType === 'FILL_THE_BLANK'">
                                 <div class="space-y-2">
                                    <template x-for="(res, ridx) in submissionResults" :key="ridx">
                                       <div class="text-xs md:text-sm font-bold border-l-4 pl-3 py-1" :class="res.isCorrect ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50'">
                                          <span class="text-primary uppercase tracking-tighter" x-text="res.correctAnswer"></span>:
                                          <span class="text-slate-500 italic" x-text="res.explanation"></span>
                                       </div>
                                    </template>
                                 </div>
                              </template>
                              <!-- Tablet/desktop: tombol lanjut. HP: tombol menempel di bilah bawah -->
                              <div class="hidden md:flex mt-4 justify-end">
                                 <button @click="nextQuestion()" class="bg-accent text-white px-6 py-2.5 rounded-xl font-black uppercase tracking-widest hover:bg-accent-hover transition-all shadow-lg flex items-center gap-2 text-xs">
                                    <span x-text="currentIndex === questions.length - 1 ? 'Lihat Hasil Akhir' : 'Soal Berikutnya'"></span>
                                    <i class="bi bi-arrow-right"></i>
                                 </button>
                              </div>
                           </div>
                        </div>
                     </div>

                     <!-- Rel progres (tablet/desktop): titik per soal, hijau benar, merah salah; soal sekarang berupa lingkaran bernomor -->
                     <div class="hidden sm:flex flex-col items-center w-14 md:w-16 shrink-0 py-4 md:py-6 border-l border-white/10 bg-white/5" :aria-label="'Soal ' + (currentIndex + 1) + ' dari ' + questions.length">
                        <span class="text-[10px] font-black text-white/60 tabular-nums mb-2" x-text="(currentIndex + 1) + '/' + questions.length"></span>
                        <div class="flex-1 min-h-0 flex flex-col items-center justify-between gap-0.5 w-full">
                           <template x-for="(q, qi) in questions" :key="qi">
                              <div class="flex items-center justify-center w-full min-h-0" :class="qi === currentIndex ? 'shrink-0' : 'flex-1 max-h-4'">
                                 <span x-show="qi === currentIndex" class="h-8 w-8 rounded-full bg-highlight text-primary text-xs font-black flex items-center justify-center ring-4 ring-highlight/30 tabular-nums" x-text="qi + 1"></span>
                                 <span x-show="qi !== currentIndex" class="h-full max-h-2.5 w-2.5 rounded-full transition-colors duration-300"
                                       :class="answerLog[qi] === true ? 'bg-green-400' : (answerLog[qi] === false ? 'bg-red-400' : 'bg-white/25')"></span>
                              </div>
                           </template>
                        </div>
                        <span class="mt-2 text-[10px] font-black text-green-400 tabular-nums flex flex-col items-center" title="Jawaban benar"><i class="bi bi-check-circle-fill"></i><span x-text="correctCount"></span></span>
                     </div>
                  </div>

                  <!-- HP: bilah bawah tetap terlihat setelah menjawab, jadi tidak perlu menggulir untuk lanjut -->
                  <div x-show="showFeedback" x-transition.opacity class="md:hidden bg-white border-t-2 px-4 py-3 flex items-center gap-3 shadow-[0_-8px_20px_rgba(0,0,0,0.06)]" :class="isCorrect ? 'border-green-200' : 'border-red-200'">
                     <div class="flex items-center gap-2 min-w-0 flex-1">
                        <i class="bi text-xl" :class="isCorrect ? 'bi-check-circle-fill text-green-600' : (timedOut ? 'bi-alarm-fill text-red-600' : 'bi-x-circle-fill text-red-600')"></i>
                        <div class="min-w-0 leading-tight">
                           <div class="text-sm font-black truncate" :class="isCorrect ? 'text-green-700' : 'text-red-700'" x-text="isCorrect ? 'Tepat!' : (timedOut ? 'Waktu habis' : 'Belum tepat')"></div>
                           <div x-show="(isCorrect && streak >= 2) || (!isCorrect && lostStreak >= 3)" class="text-[11px] font-bold truncate" :class="isCorrect ? 'text-accent' : 'text-slate-500'">
                              <i class="bi bi-fire"></i> <span x-text="isCorrect ? streak + ' benar beruntun' : 'Streak ' + lostStreak + ' terputus'"></span>
                           </div>
                        </div>
                     </div>
                     <button @click="nextQuestion()" class="bg-primary text-white px-5 py-3 rounded-xl font-black uppercase tracking-widest hover:bg-primary-dark transition-all shadow-lg flex items-center gap-2 text-xs whitespace-nowrap">
                        <span x-text="currentIndex === questions.length - 1 ? 'Lihat Hasil' : 'Berikutnya'"></span>
                        <i class="bi bi-arrow-right"></i>
                     </button>
                  </div>

                  <!-- Layar "Siap?" sebelum soal pertama: info level lalu hitung mundur 3-2-1 -->
                  <div x-show="introStage !== null" x-transition.opacity class="absolute inset-0 z-40 bg-primary flex items-center justify-center p-6 text-center text-white">
                     <template x-if="introStage === 'ready'">
                        <div class="w-full max-w-md">
                           <div class="mx-auto mb-5 h-16 w-16 rounded-2xl bg-highlight text-primary flex items-center justify-center text-3xl"><i class="bi" :class="activeGame?.gameType === 'QUIZ' ? 'bi-patch-question-fill' : 'bi-input-cursor-text'"></i></div>
                           <p class="text-xs font-bold uppercase tracking-widest text-highlight mb-1" x-text="levelCount() > 1 ? 'Level ' + currentLevel : (activeGame?.gameType === 'QUIZ' ? 'Quiz' : 'Fill the Blank')"></p>
                           <h2 class="text-2xl font-bold mb-6 leading-snug" x-text="activeGame?.title"></h2>
                           <div class="grid gap-3 mb-8" :class="activeGame?.gameType === 'QUIZ' ? 'grid-cols-3' : 'grid-cols-2'">
                              <div class="bg-white/10 rounded-2xl p-3">
                                 <i class="bi bi-list-ol text-highlight text-xl"></i>
                                 <div class="text-lg font-black mt-1" x-text="questions.length"></div>
                                 <div class="text-[10px] uppercase tracking-widest opacity-70">Soal</div>
                              </div>
                              <div x-show="activeGame?.gameType === 'QUIZ'" class="bg-white/10 rounded-2xl p-3">
                                 <i class="bi bi-stopwatch text-highlight text-xl"></i>
                                 <div class="text-lg font-black mt-1" x-text="QUIZ_SECONDS + ' dtk'"></div>
                                 <div class="text-[10px] uppercase tracking-widest opacity-70">Per soal</div>
                              </div>
                              <div class="bg-white/10 rounded-2xl p-3">
                                 <i class="bi bi-flag-fill text-highlight text-xl"></i>
                                 <div class="text-lg font-black mt-1" x-text="progress.passPercentage + '%'"></div>
                                 <div class="text-[10px] uppercase tracking-widest opacity-70">Untuk lulus</div>
                              </div>
                           </div>
                           <button @click="beginCountdown()" class="w-full bg-accent text-white py-4 rounded-xl font-black uppercase tracking-widest hover:bg-accent-hover transition-all shadow-xl flex items-center justify-center gap-2">
                              <i class="bi bi-play-fill text-xl"></i> Mulai
                           </button>
                           <!-- Mode Menara Pantau: soal Quiz yang sama, dijawab dengan memilih satu dari 4 pintu menara melawan bot -->
                           <a x-show="activeGame?.gameType === 'QUIZ'" :href="'/play/' + activeGame?.id + '/tangga'" class="mt-3 w-full bg-white/10 hover:bg-white/20 border-2 border-highlight/60 text-white py-3 rounded-xl font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 text-sm">
                              <i class="bi bi-door-closed-fill text-highlight text-lg"></i> Main Menara Pantau
                           </a>
                           <button @click="quitGame()" class="mt-3 text-xs font-bold uppercase tracking-widest opacity-70 hover:opacity-100">Kembali</button>
                        </div>
                     </template>
                     <template x-if="typeof introStage === 'number'">
                        <div>
                           <p class="text-sm font-bold uppercase tracking-widest text-highlight mb-4">Siap?</p>
                           <!-- x-for dengan key: elemen dibuat ulang tiap angka, jadi animasinya diputar ulang -->
                           <template x-for="n in [introStage]" :key="n">
                              <div class="text-8xl md:text-9xl font-black anim-count" x-text="n"></div>
                           </template>
                        </div>
                     </template>
                  </div>
               </div>
            </template>

            <!-- Adventure Studi Kasus: satu scene per layar, alur ditentukan server -->
            <template x-if="isPlaying && !gameFinished && !showLevelMap && activeGame?.gameType === 'ADVENTURE' && advScene">
               <div class="flex flex-col h-full">
                  <div class="bg-primary px-6 md:px-10 py-2.5 md:py-6 text-white flex justify-between items-center border-b-4 border-highlight">
                     <div class="flex items-center gap-3 md:gap-4 min-w-0">
                        <img src="/public/assets/Logo-LogosLAB.png" alt="Logos LAB" class="h-8 md:h-10 w-auto bg-white p-1 rounded-lg" />
                        <div class="min-w-0">
                           <h3 class="text-xs md:text-sm font-bold uppercase tracking-widest text-highlight truncate" x-text="activeGame?.title"></h3>
                           <p class="text-[9px] font-medium opacity-60 uppercase tracking-widest" x-text="(levelCount() > 1 ? 'Level ' + currentLevel + ' · ' : '') + 'Langkah ' + (advHistory.length + 1)"></p>
                        </div>
                     </div>
                     <button @click="quitGame()" class="bg-white/10 hover:bg-red-500 text-white p-2 md:p-3 rounded-full transition-all" aria-label="Keluar">
                        <i class="bi bi-x-lg"></i>
                     </button>
                  </div>

                  <div class="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50">
                     <div class="w-full max-w-3xl mx-auto">
                        <div class="bg-white rounded-2xl border-2 shadow-sm p-5 md:p-8"
                             :class="{ 'border-blue-200': advScene.sceneType === 'STORY', 'border-highlight': advScene.sceneType === 'CHALLENGE', 'border-green-200': advScene.sceneType === 'ENDING' }">
                           <span class="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest mb-3"
                                 :class="{ 'bg-blue-100 text-blue-800': advScene.sceneType === 'STORY', 'bg-highlight text-primary': advScene.sceneType === 'CHALLENGE', 'bg-green-100 text-green-800': advScene.sceneType === 'ENDING' }">
                              <i class="bi" :class="{ 'bi-book': advScene.sceneType === 'STORY', 'bi-patch-question': advScene.sceneType === 'CHALLENGE', 'bi-flag': advScene.sceneType === 'ENDING' }"></i>
                              <span x-text="advScene.sceneType === 'STORY' ? 'Cerita' : (advScene.sceneType === 'CHALLENGE' ? 'Tantangan' : 'Akhir Cerita')"></span>
                           </span>
                           <h2 class="text-lg md:text-xl font-bold text-primary mb-3" x-text="advScene.title"></h2>
                           <p class="text-sm md:text-base text-slate-700 leading-relaxed whitespace-pre-line" x-text="advScene.content"></p>

                           <!-- Cerita: pilihan pemain -->
                           <template x-if="advScene.sceneType === 'STORY'">
                              <div class="mt-6 space-y-3">
                                 <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest">Apa yang akan kamu lakukan?</p>
                                 <template x-for="(choice, ci) in advScene.choices" :key="ci">
                                    <button type="button" @click="advChoose(ci)" :disabled="isCheckingAnswer" class="w-full text-left border-2 border-slate-200 bg-white hover:border-highlight hover:bg-yellow-50 rounded-xl p-4 text-sm font-semibold text-primary transition-all flex items-center gap-3 disabled:opacity-50">
                                       <span class="h-8 w-8 shrink-0 rounded-lg bg-slate-100 flex items-center justify-center font-black text-slate-500" x-text="ci + 1"></span>
                                       <span x-text="choice"></span>
                                    </button>
                                 </template>
                              </div>
                           </template>

                           <!-- Tantangan: soal pilihan ganda, jawaban dicek server -->
                           <template x-if="advScene.sceneType === 'CHALLENGE'">
                              <div class="mt-6">
                                 <p class="font-bold text-primary mb-4" x-text="advScene.question"></p>
                                 <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <template x-for="opt in ['A', 'B', 'C', 'D']" :key="opt">
                                       <button type="button" @click="advAnswer(opt)" :disabled="!!advFeedback || isCheckingAnswer"
                                          class="border-2 p-3 rounded-xl text-left flex items-center gap-3 transition-all disabled:cursor-default"
                                          :class="{
                                             'border-green-500 bg-green-50': advFeedback && opt === advFeedback.correctAnswer,
                                             'border-red-500 bg-red-50': advFeedback && advFeedback.selected === opt && opt !== advFeedback.correctAnswer,
                                             'border-slate-200 bg-white hover:border-primary': !advFeedback
                                          }">
                                          <span class="h-8 w-8 shrink-0 rounded-lg flex items-center justify-center font-bold text-sm" :class="advFeedback && opt === advFeedback.correctAnswer ? 'bg-green-500 text-white' : 'bg-slate-100 text-slate-500'" x-text="opt"></span>
                                          <span class="text-sm font-semibold text-primary" x-text="advScene['option' + opt]"></span>
                                       </button>
                                    </template>
                                 </div>
                                 <div x-show="advFeedback" class="mt-5 p-4 rounded-xl border-2 border-dashed" :class="advFeedback?.isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'">
                                    <p class="font-black uppercase tracking-widest text-xs mb-1" :class="advFeedback?.isCorrect ? 'text-green-800' : 'text-red-800'" x-text="advFeedback?.isCorrect ? 'Jawaban kamu tepat!' : 'Belum tepat'"></p>
                                    <p class="text-sm text-slate-700 italic" x-text="advFeedback?.explanation"></p>
                                    <div class="mt-4 flex justify-end">
                                       <button type="button" @click="advContinue()" class="bg-primary text-white px-6 py-2 rounded-full font-black uppercase tracking-widest text-xs hover:bg-primary-dark flex items-center gap-2">Lanjutkan Cerita <i class="bi bi-arrow-right"></i></button>
                                    </div>
                                 </div>
                              </div>
                           </template>

                           <!-- Akhir cerita: nilai ending dan ayat -->
                           <template x-if="advScene.sceneType === 'ENDING'">
                              <div class="mt-6 space-y-4">
                                 <div class="flex items-center gap-3 bg-slate-50 rounded-xl p-4">
                                    <div class="text-3xl font-black" :class="advScene.endingScore >= progress.passPercentage ? 'text-green-600' : 'text-accent'" x-text="advScene.endingScore"></div>
                                    <div class="text-xs font-bold text-slate-500" x-text="'Nilai ending ini. Nilai minimal lulus: ' + progress.passPercentage"></div>
                                 </div>
                                 <blockquote class="border-l-4 border-highlight bg-yellow-50 rounded-r-xl p-4 text-sm font-semibold text-primary italic whitespace-pre-line" x-text="advScene.verse"></blockquote>
                                 <button type="button" @click="finishLevel()" class="w-full bg-accent text-white py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-accent-hover shadow-md">Lihat Hasil &amp; Tulis Refleksi</button>
                              </div>
                           </template>
                        </div>

                        <!-- Jejak keputusan pemain -->
                        <div x-show="advHistory.length > 0" class="mt-4 text-xs text-slate-500">
                           <p class="font-black uppercase tracking-widest text-[10px] text-slate-400 mb-2">Jejak keputusanmu</p>
                           <ol class="space-y-1 list-decimal pl-5">
                              <template x-for="(step, si) in advHistory" :key="si">
                                 <li><span class="font-bold text-slate-600" x-text="step.title"></span>: <span x-text="step.decision"></span></li>
                              </template>
                           </ol>
                        </div>
                     </div>
                  </div>
               </div>
            </template>

            <!-- Word Search Gameplay -->
            <template x-if="isPlaying && !gameFinished && !showLevelMap && activeGame?.gameType === 'WORD_SEARCH' && gameData">
               <div class="flex-1 overflow-y-auto bg-slate-50">
                   ${WordSearchGame({ projectVar: 'activeGame', gameDataVar: 'gameData' })}
               </div>
            </template>

            <!-- Crossword (TTS) Gameplay -->
            <template x-if="isPlaying && !gameFinished && !showLevelMap && activeGame?.gameType === 'CROSSWORD' && gameData">
               <div class="flex-1 overflow-y-auto bg-slate-50">
                   ${CrosswordGame({ projectVar: 'activeGame', gameDataVar: 'gameData' })}
               </div>
            </template>

            <!-- Peta Level -->
            <template x-if="showLevelMap">
               <div class="flex flex-col h-full">
                  <div class="bg-primary px-6 md:px-10 py-4 text-white flex justify-between items-center border-b-4 border-highlight">
                     <div class="flex items-center gap-3 min-w-0">
                        <img src="/public/assets/Logo-LogosLAB.png" alt="Logos LAB" class="h-8 md:h-10 w-auto bg-white p-1 rounded-lg" />
                        <div class="min-w-0">
                           <h3 class="text-xs md:text-sm font-bold uppercase tracking-widest text-highlight truncate" x-text="activeGame?.title"></h3>
                           <p class="text-[9px] font-medium opacity-60 uppercase tracking-widest" x-text="'Peta Level · Lulus dengan nilai minimal ' + progress.passPercentage + '%'"></p>
                        </div>
                     </div>
                     <button @click="quitGame()" class="bg-white/10 hover:bg-red-500 text-white px-3 py-2 rounded-full transition-all" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
                  </div>
                  <div class="flex-1 overflow-y-auto p-6 md:p-10 bg-slate-50">
                     <template x-if="!progress.loggedIn">
                        <div class="mb-6 bg-amber-50 border-2 border-amber-200 text-amber-800 p-4 rounded-2xl text-sm font-bold flex items-center gap-3">
                           <i class="bi bi-person-lock text-xl"></i>
                           <span>Kamu bisa mencoba Level 1. Login untuk menyimpan skor dan membuka level berikutnya.</span>
                        </div>
                     </template>
                     <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <template x-for="lv in progress.levels" :key="lv.level">
                           <div class="bg-white rounded-2xl p-5 border-2 shadow-sm flex flex-col gap-3" :class="lv.passed ? 'border-green-300' : (lv.unlocked ? 'border-highlight' : 'border-slate-200 opacity-70')">
                              <div class="flex items-center justify-between">
                                 <span class="text-sm font-black text-primary uppercase tracking-widest" x-text="'Level ' + lv.level"></span>
                                 <span class="text-xl" :class="lv.passed ? 'text-green-600' : (lv.unlocked ? 'text-accent' : 'text-slate-400')">
                                    <i class="bi" :class="lv.passed ? 'bi-patch-check-fill' : (lv.unlocked ? 'bi-unlock-fill' : 'bi-lock-fill')"></i>
                                 </span>
                              </div>
                              <div class="text-xs font-bold text-slate-500" x-show="lv.bestScore > 0" x-text="'Nilai terbaik: ' + lv.percent + '%'"></div>
                              <div class="text-xs font-bold text-slate-400" x-show="!lv.unlocked" x-text="progress.loggedIn ? 'Lulus Level ' + (lv.level - 1) + ' dengan nilai ≥ ' + progress.passPercentage + '% untuk membuka' : 'Login untuk membuka level ini'"></div>
                              <button x-show="lv.unlocked" @click="startLevel(lv.level)" class="mt-auto w-full py-2.5 rounded-xl font-black uppercase tracking-widest text-xs transition-all" :class="lv.passed ? 'bg-white border-2 border-primary text-primary hover:bg-slate-50' : 'bg-accent text-white hover:bg-accent-hover shadow-md'" x-text="lv.passed ? 'Main Lagi' : 'Mainkan'"></button>
                           </div>
                        </template>
                        <template x-if="progress.upcoming">
                           <div class="bg-white/60 rounded-2xl p-5 border-2 border-dashed border-slate-300 flex flex-col gap-2 items-center justify-center text-center">
                              <i class="bi bi-hourglass-split text-2xl text-slate-400"></i>
                              <span class="text-sm font-black text-slate-500 uppercase tracking-widest" x-text="'Level ' + (progress.levels.length + 1)"></span>
                              <span class="text-xs font-bold text-slate-400">Segera hadir</span>
                           </div>
                        </template>
                     </div>
                  </div>
               </div>
            </template>

            <!-- Result Screen -->
            <template x-if="gameFinished && !showLevelMap">
               <!-- Bisa digulir: isi hasil (nilai, jurnal, tombol) lebih tinggi dari layar HP -->
               <div class="relative h-full overflow-y-auto flex flex-col items-center p-6 md:p-6 bg-gradient-to-br from-white to-blue-50 text-center">
                  <!-- Konfeti saat lulus (CSS saja, dimatikan bila pengguna memilih reduce motion) -->
                  <template x-if="levelResult?.passed">
                     <div class="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
                        <template x-for="i in 40" :key="i">
                           <span class="confetti-piece" :class="['bg-primary', 'bg-accent', 'bg-highlight', 'bg-green-500'][i % 4]" :style="'left:' + ((i * 37) % 100) + '%; animation-delay:' + ((i % 10) * 0.12) + 's; animation-duration:' + (2.2 + (i % 5) * 0.35) + 's;'"></span>
                        </template>
                     </div>
                  </template>
                  <div class="relative w-full max-w-2xl my-auto">
                     <div class="mt-8 md:mt-4 mb-6 md:mb-10 relative inline-block">
                        <!-- Ikon dan pesan mengikuti nilai sebenarnya -->
                        <div class="text-6xl md:text-8xl mb-4" :class="levelResult?.passed ? 'animate-bounce' : ''"><i class="bi" :class="levelResult?.passed ? 'bi-trophy-fill text-highlight' : 'bi-arrow-repeat text-primary'"></i></div>
                        <div x-show="levelResult && !levelResult.error" class="absolute -top-4 -right-4 bg-highlight text-primary h-10 w-10 md:h-12 md:w-12 rounded-full flex items-center justify-center font-bold shadow-xl ring-4 ring-white text-xs md:text-sm" x-text="(levelResult?.percent ?? 0) + '%'"></div>
                     </div>
                     
                     <!-- Bintang: 1 = lulus, 2 = nilai di tengah antara batas lulus dan 100%, 3 = sempurna -->
                     <div x-show="levelResult && !levelResult.error" class="flex justify-center gap-2 mb-4" :aria-label="starCount() + ' dari 3 bintang'">
                        <template x-for="s in 3" :key="s">
                           <i class="bi text-3xl md:text-4xl" :class="s <= starCount() ? 'bi-star-fill text-highlight anim-star' : 'bi-star text-slate-300'" :style="'animation-delay:' + (s * 0.25) + 's'"></i>
                        </template>
                     </div>

                     <h2 class="text-base md:text-base font-bold text-primary uppercase tracking-widest mb-2" x-text="levelResult?.passed ? 'Kamu Lulus!' : 'Permainan Selesai'"></h2>
                     <p class="text-slate-400 font-bold uppercase tracking-[0.2em] md:tracking-[0.3em] text-xs md:text-sm mb-8 md:mb-12" x-text="resultMessage()"></p>

                     <!-- Hasil Level -->
                     <template x-if="levelResult">
                        <div class="mb-8 w-full bg-white p-6 rounded-[2rem] border-2 shadow-lg" :class="levelResult.passed ? 'border-green-300' : 'border-highlight'">
                           <div class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1" x-text="levelCount() > 1 ? 'Hasil Level ' + currentLevel : 'Hasil Permainan'"></div>
                           <div class="text-4xl font-black" :class="levelResult.passed ? 'text-green-600' : 'text-accent'" x-text="levelResult.percent + '%'"></div>
                           <div class="text-xs font-bold text-slate-500 mt-1" x-text="'Nilai minimal lulus: ' + levelResult.passPercentage + '%'"></div>
                           <div x-show="isNewRecord() || levelResult.xpEarned > 0" class="mt-3 flex flex-wrap justify-center gap-2">
                              <span x-show="isNewRecord()" class="inline-flex items-center gap-1 bg-highlight text-primary px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest anim-pop"><i class="bi bi-award-fill"></i> Rekor baru!</span>
                              <span x-show="levelResult.xpEarned > 0" class="inline-flex items-center gap-1 bg-accent text-white px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest anim-pop"><i class="bi bi-lightning-charge-fill"></i> <span x-text="'+' + levelResult.xpEarned + ' XP'"></span></span>
                           </div>
                           <p x-show="!levelResult.needLogin && !levelResult.error && levelResult.previousBest > 0 && !isNewRecord()" class="mt-2 text-xs font-bold text-slate-400" x-text="'Skor terbaikmu: ' + levelResult.bestScore + ' (XP hanya bertambah saat rekor terpecahkan)'"></p>
                           <!-- Pengunjung tanpa login: ajakan daftar yang jelas (skor permainan ini tidak bisa disimpan belakangan) -->
                           <template x-if="levelResult.needLogin">
                              <div class="mt-4 rounded-2xl bg-primary text-white p-4 text-left">
                                 <p class="text-sm font-black flex items-center gap-2"><i class="bi bi-cloud-slash text-highlight"></i> Skor ini belum tersimpan</p>
                                 <p class="mt-1 text-xs text-white/80 leading-relaxed">Daftar gratis supaya skor dan XP-mu tersimpan, Level berikutnya terbuka, dan kamu bisa menantang teman berduel.</p>
                                 <a :href="'/?auth=daftar&kembali=' + encodeURIComponent(location.pathname)" class="mt-3 w-full bg-accent hover:bg-accent-hover text-white py-3 rounded-xl font-black uppercase tracking-widest text-xs shadow-md transition-colors flex items-center justify-center gap-2"><i class="bi bi-person-plus-fill text-base"></i> Daftar gratis</a>
                                 <a :href="'/?auth=masuk&kembali=' + encodeURIComponent(location.pathname)" class="mt-2 block text-center text-xs font-bold text-highlight hover:underline">Sudah punya akun? Masuk</a>
                              </div>
                           </template>
                           <template x-if="levelResult.error">
                              <p class="mt-3 text-sm font-bold text-red-600" x-text="levelResult.error"></p>
                           </template>
                           <template x-if="!levelResult.needLogin && !levelResult.error">
                              <p class="mt-3 text-sm font-black" :class="levelResult.passed ? 'text-green-700' : 'text-slate-600'" x-text="levelResult.passed ? (levelResult.nextLevel ? 'Lulus! Level ' + levelResult.nextLevel + ' sekarang terbuka.' : (levelResult.upcoming ? 'Lulus! Level berikutnya segera hadir.' : 'Lulus! Semua level selesai.')) : 'Belum lulus. Coba lagi untuk mencapai nilai minimal.'"></p>
                           </template>
                           <!-- Lencana baru: lulus semua level terbit game ini (server mengirim gameBadge: true sekali saja) -->
                           <template x-if="levelResult.gameBadge">
                              <div class="mt-4 rounded-2xl border-2 border-highlight bg-highlight/20 p-4 text-left anim-pop" role="status">
                                 <div class="flex items-center gap-3">
                                    <div class="shrink-0 w-12 h-12 rounded-full bg-highlight text-primary flex items-center justify-center text-2xl shadow-md"><i class="bi bi-controller"></i></div>
                                    <div class="flex-1 min-w-0">
                                       <p class="text-[10px] font-black uppercase tracking-widest text-accent">Lencana baru!</p>
                                       <p class="font-black text-primary leading-tight">Tamat Game</p>
                                       <p class="text-xs font-bold text-slate-600 break-words" x-text="'Kamu lulus semua level ' + (activeGame?.title || 'game ini') + '.'"></p>
                                    </div>
                                 </div>
                                 <a href="/dashboard/user#koleksi-lencana" class="mt-3 block w-full rounded-xl bg-primary text-highlight py-2.5 text-center text-xs font-black uppercase tracking-widest hover:bg-primary-dark"><i class="bi bi-award-fill"></i> Lihat Koleksi Lencana</a>
                              </div>
                           </template>
                           <div class="mt-5 flex flex-col sm:flex-row gap-3">
                              <button x-show="levelResult.nextLevel" @click="startLevel(levelResult.nextLevel)" class="flex-1 bg-accent text-white py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-accent-hover shadow-md">Level Berikutnya</button>
                              <button @click="startLevel(currentLevel)" class="flex-1 bg-white border-2 border-primary text-primary py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-slate-50">Ulangi Level</button>
                              <button x-show="levelCount() > 1" @click="openLevelMap()" class="flex-1 bg-primary text-highlight py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-primary-dark">Peta Level</button>
                           </div>
                        </div>
                     </template>

                     <!-- Pembahasan soal yang belum tepat -->
                     <template x-if="(activeGame?.gameType === 'QUIZ' || activeGame?.gameType === 'FILL_THE_BLANK') && review.length > 0">
                        <div class="mb-8 w-full bg-white p-6 rounded-[2rem] border-2 border-slate-100 shadow-lg text-left">
                           <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
                              <h3 class="text-primary font-black uppercase tracking-widest text-xs" x-text="review.filter(r => !r.isCorrect).length ? 'Pembahasan soal yang belum tepat' : 'Semua jawaban tepat!'"></h3>
                              <span class="text-[10px] font-black uppercase tracking-widest text-accent"><i class="bi bi-fire"></i> <span x-text="'Streak terbaik: ' + bestStreak"></span></span>
                           </div>
                           <div class="space-y-3 max-h-80 overflow-y-auto">
                              <template x-for="(item, ri) in review.filter(r => !r.isCorrect)" :key="ri">
                                 <div class="border-l-4 border-red-400 bg-red-50/50 rounded-r-xl p-3 text-sm">
                                    <p class="font-bold text-primary" x-text="item.question"></p>
                                    <p class="mt-1 text-red-700"><span class="font-black">Jawabanmu:</span> <span x-text="item.given"></span></p>
                                    <p class="text-green-700"><span class="font-black">Jawaban benar:</span> <span x-text="item.correct"></span></p>
                                    <p x-show="item.explanation" class="mt-1 text-slate-600 italic" x-text="item.explanation"></p>
                                 </div>
                              </template>
                           </div>
                        </div>
                     </template>

                     <!-- Stats Grid -->
                     <div x-show="activeGame?.gameType === 'QUIZ' || activeGame?.gameType === 'FILL_THE_BLANK'" class="grid grid-cols-3 gap-4 md:gap-6 mb-8 md:mb-12">
                        <div class="bg-white p-4 md:p-6 rounded-[1.5rem] md:rounded-[2rem] shadow-xl border-b-4 border-highlight">
                           <div class="text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-1">Total Skor</div>
                           <div class="text-base md:text-lg font-bold text-primary"><span x-text="currentScore"></span><span class="text-xs md:text-sm opacity-30"> / <span x-text="maxScore"></span></span></div>
                        </div>
                        <div class="bg-white p-4 md:p-6 rounded-[1.5rem] md:rounded-[2rem] shadow-xl border-b-4 border-green-500">
                           <div class="text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-1">Benar</div>
                           <div class="text-base md:text-lg font-bold text-green-600" x-text="correctCount"></div>
                        </div>
                        <div class="bg-white p-4 md:p-6 rounded-[1.5rem] md:rounded-[2rem] shadow-xl border-b-4 border-red-500">
                           <div class="text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-1">Salah</div>
                           <div class="text-base md:text-lg font-bold text-red-600" x-text="wrongCount"></div>
                        </div>
                     </div>

                     <!-- Adventure: ending yang dicapai -->
                     <template x-if="activeGame?.gameType === 'ADVENTURE' && advScene?.sceneType === 'ENDING'">
                        <div class="mb-8 w-full bg-white p-6 rounded-[2rem] border-2 border-green-200 shadow-lg text-left">
                           <div class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Ending yang kamu capai</div>
                           <div class="text-base font-bold text-primary" x-text="advScene.title"></div>
                           <p class="mt-3 text-sm font-semibold text-primary italic whitespace-pre-line border-l-4 border-highlight pl-3" x-text="advScene.verse"></p>
                        </div>
                     </template>

                     <!-- Reflection Section -->
                     <div class="mb-8 w-full bg-white p-6 rounded-[2rem] border-2 border-slate-100 shadow-lg text-left">
                        <label class="block text-primary font-bold text-sm mb-2" x-text="(activeGame?.gameType === 'ADVENTURE' && advScene?.reflection) ? advScene.reflection : 'Apa renungan atau hal berkesan yang kamu dapatkan hari ini?'"></label>
                        <textarea x-model="reflectionText" class="w-full h-24 p-4 border-2 border-slate-200 rounded-xl focus:border-primary focus:ring-0 text-sm font-medium transition-colors" placeholder="Tuliskan renungan pribadimu..."></textarea>
                        <button @click="saveJournal()" class="mt-4 w-full bg-teal-500 hover:bg-teal-600 text-white py-3 rounded-xl font-bold text-sm shadow-md transition-colors flex items-center justify-center gap-2" :class="{'opacity-50 cursor-not-allowed': !reflectionText.trim() || isJournalSaved}" :disabled="!reflectionText.trim() || isJournalSaved">
                          <span x-text="isJournalSaved ? 'Tersimpan ke Jurnal! ✅' : 'Simpan ke Jurnal (+20 XP)'"></span>
                        </button>
                     </div>

                     <div class="space-y-4">
                        <template x-if="!duelId && activeGame?.gameType === 'QUIZ'">
                          <button @click="createDuel()" class="w-full bg-accent text-white py-3 md:py-4 rounded-xl md:rounded-2xl font-black uppercase tracking-[0.1em] md:tracking-[0.2em] shadow-2xl hover:bg-accent-hover transition-all transform hover:scale-105 flex items-center justify-center gap-2">
                            <span>⚔️ Tantang Teman dengan Kuis Ini</span>
                          </button>
                        </template>
                        <template x-if="duelId && activeGame?.gameType === 'QUIZ'">
                          <button @click="submitDuel()" class="w-full bg-green-500 text-white py-3 md:py-4 rounded-xl md:rounded-2xl font-black uppercase tracking-[0.1em] md:tracking-[0.2em] shadow-2xl hover:bg-green-600 transition-all transform hover:scale-105 flex items-center justify-center gap-2">
                            <span>Kirim Hasil Duel! ⚔️</span>
                          </button>
                        </template>
                        <button @click="quitGame()" class="w-full bg-primary text-highlight py-2.5 md:py-2.5 rounded-xl md:rounded-2xl font-black uppercase tracking-[0.1em] md:tracking-[0.2em] hover:bg-primary-dark transition-all shadow-xl transform hover:-translate-y-1">TUTUP HASIL</button>
                     </div>
                  </div>
               </div>
            </template>

         </div>
      </div>
    </div>
    <style>
      [x-cloak] { display: none !important; }
      .ftb-input::placeholder { color: #cbd5e1; opacity: 0.5; }
      /* Animasi Quiz: benar meletup, salah bergetar, waktu hampir habis berdenyut */
      @keyframes lgPop { 0% { transform: scale(1); } 40% { transform: scale(1.06); } 100% { transform: scale(1); } }
      @keyframes lgShake { 0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }
      @keyframes lgPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
      .anim-pop { animation: lgPop 0.35s ease-out; }
      .anim-shake { animation: lgShake 0.4s ease-in-out; }
      .anim-pulse { animation: lgPulse 1s ease-in-out infinite; }
      /* "+poin" melayang di skor, angka hitung mundur 3-2-1, bintang hasil, dan konfeti saat lulus */
      @keyframes lgFloat { 0% { opacity: 0; transform: translateY(6px); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-14px); } }
      @keyframes lgCount { 0% { opacity: 0; transform: scale(1.8); } 40% { opacity: 1; } 100% { opacity: 1; transform: scale(1); } }
      @keyframes lgStar { 0% { transform: scale(0) rotate(-30deg); } 70% { transform: scale(1.25) rotate(8deg); } 100% { transform: scale(1) rotate(0); } }
      @keyframes lgConfetti { 0% { opacity: 1; transform: translateY(-20px) rotate(0deg); } 100% { opacity: 0; transform: translateY(105vh) rotate(720deg); } }
      .anim-float { animation: lgFloat 1.2s ease-out forwards; }
      .anim-count { animation: lgCount 0.6s ease-out; }
      .anim-star { display: inline-block; animation: lgStar 0.5s ease-out both; }
      /* Jawaban benar: meletup + cahaya hijau melebar; pil streak: membesar sebentar tiap bertambah */
      @keyframes lgGlow { 0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.55); } 100% { box-shadow: 0 0 0 18px rgba(34, 197, 94, 0); } }
      @keyframes lgBump { 0% { transform: scale(0.6); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
      .anim-correct { animation: lgPop 0.35s ease-out, lgGlow 0.8s ease-out; }
      .anim-bump { animation: lgBump 0.4s ease-out; }
      /* Ilustrasi layar Quiz bergerak naik-turun pelan */
      @keyframes lgBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
      .anim-bob { animation: lgBob 4s ease-in-out infinite; }
      .font-heading { font-family: 'Poppins', sans-serif; }
      .confetti-piece { position: absolute; top: -16px; width: 8px; height: 14px; border-radius: 2px; animation: lgConfetti 2.5s ease-in forwards; }
      @media (prefers-reduced-motion: reduce) {
        .anim-pop, .anim-shake, .anim-pulse, .anim-float, .anim-count, .anim-star, .anim-correct, .anim-bump, .anim-bob { animation: none; }
        .confetti-piece { display: none; }
      }
    </style>
    
    <script>
      window.publicGamePlayerData = function() {
        return {
          activeGame: null,
          questions: [],
          isPlaying: false,
          currentIndex: 0,
          selectedAnswer: null,
          showFeedback: false,
          currentScore: 0,
          maxScore: 0,
          correctCount: 0,
          wrongCount: 0,
          gameFinished: false,
          gameData: null,
          isCorrect: false,
          userFTBAnswers: [],
          submissionResults: [],
          duelId: null,
          reflectionText: '',
          isJournalSaved: false,
          // --- Level ---
          progress: { passPercentage: 70, levels: [], upcoming: false, loggedIn: false },
          currentLevel: 1,
          showLevelMap: false,
          levelResult: null,
          // Sesi main di server: kunci jawaban tidak dikirim ke browser, tiap jawaban dicek ke server
          attemptId: null,
          finishedAttemptId: null,
          isCheckingAnswer: false,
          quizFeedback: null,
          // Quiz lebih hidup: hitung mundur, streak, progres per soal, dan pembahasan di akhir
          QUIZ_SECONDS: 30,
          timeLeft: 30,
          timerId: null,
          timedOut: false,
          streak: 0,
          bestStreak: 0,
          comboText: '',
          comboTimer: null,
          answerLog: [],
          review: [],
          pointsPop: '',
          pointsPopTimer: null,
          lostStreak: 0,
          // Efek suara dibuat langsung oleh browser (Web Audio), tanpa file suara. Pilihan nyala/mati disimpan di perangkat.
          soundOn: localStorage.getItem('logoslab-sound') !== 'off',
          audioCtx: null,
          // Layar "Siap?" sebelum soal pertama: null = tidak tampil, 'ready' = info level, 3/2/1 = hitung mundur
          introStage: null,
          introTimer: null,
          // Adventure: scene yang sedang dibuka, umpan balik tantangan, scene berikutnya, dan jejak keputusan
          advScene: null,
          advFeedback: null,
          advPending: null,
          advHistory: [],

          // Pesan layar hasil sesuai persentase nilai
          resultMessage() {
            const r = this.levelResult;
            if (!r || r.error) return 'Hasil belum tersimpan';
            if (r.percent === 100) return 'Sempurna! Semua benar';
            if (r.passed) return 'Kerja bagus!';
            if (r.percent >= r.passPercentage - 20) return 'Sedikit lagi, coba sekali lagi';
            return 'Jangan menyerah, pelajari pembahasannya lalu coba lagi';
          },

          // Jumlah bintang layar hasil
          starCount() {
            const r = this.levelResult;
            if (!r || r.error || !r.passed) return 0;
            if (r.percent >= 100) return 3;
            return r.percent >= r.passPercentage + (100 - r.passPercentage) / 2 ? 2 : 1;
          },

          // Rekor baru: pemain login yang sudah pernah main level ini dan skornya lebih tinggi dari skor terbaik sebelumnya
          isNewRecord() {
            const r = this.levelResult;
            return !!r && !r.error && !r.needLogin && r.previousBest > 0 && r.score > r.previousBest;
          },

          levelCount() {
            return this.progress.levels.length;
          },

          async loadProgress() {
            try {
              const res = await fetch('/api/projects/' + this.activeGame.id + '/progress');
              const json = await res.json();
              if (json.success) { this.progress = json.data; return; }
            } catch (e) { console.error('Gagal memuat peta level:', e); }
            this.progress = { passPercentage: 70, levels: [{ level: 1, unlocked: true, passed: false, bestScore: 0, percent: 0, maxScore: 0 }], upcoming: false, loggedIn: false };
          },

          async openLevelMap() {
            await this.loadProgress();
            this.gameFinished = false;
            this.levelResult = null;
            this.showLevelMap = true;
          },

          async startLevel(level) {
            const lv = this.progress.levels.find(l => l.level === level);
            if (!lv || !lv.unlocked) { alert('Level ' + level + ' masih terkunci.'); return; }

            this.currentLevel = level;
            this.currentIndex = 0;
            this.currentScore = 0;
            this.correctCount = 0;
            this.wrongCount = 0;
            this.selectedAnswer = null;
            this.showFeedback = false;
            this.userFTBAnswers = [];
            this.submissionResults = [];
            this.quizFeedback = null;
            this.stopQuestionTimer();
            clearInterval(this.introTimer);
            this.introStage = null;
            this.timedOut = false;
            this.streak = 0;
            this.bestStreak = 0;
            this.lostStreak = 0;
            this.comboText = '';
            this.answerLog = [];
            this.review = [];
            this.advScene = null;
            this.advFeedback = null;
            this.advPending = null;
            this.advHistory = [];
            this.levelResult = null;
            this.gameData = null;
            this.attemptId = null;
            this.finishedAttemptId = null;

            let session;
            try {
              const sRes = await fetch('/api/projects/' + this.activeGame.id + '/levels/' + level + '/start', { method: 'POST' });
              session = await sRes.json();
              if (!sRes.ok) { alert(session.error || 'Level ini belum bisa dimainkan.'); return; }
            } catch (e) { alert('Terjadi kesalahan jaringan.'); return; }
            this.attemptId = session.attemptId;
            this.maxScore = session.maxScore || 0;

            const type = this.activeGame.gameType;
            if (type === 'ADVENTURE') {
              this.advScene = session.scene;
            } else if (type === 'WORD_SEARCH' || type === 'CROSSWORD') {
              const base = type === 'WORD_SEARCH' ? '/api/word-search/' : '/api/crossword/';
              const gRes = await fetch(base + this.activeGame.id + '?level=' + level);
              const gJson = await gRes.json();
              if (!gJson.success || !gJson.data) { alert('Data level ini tidak ditemukan.'); return; }
              // TTS memakai sesi ini untuk mengecek jawaban ke server
              this.gameData = { ...gJson.data, attemptId: session.attemptId, level };
            } else {
              this.questions = session.questions || [];
              if (this.questions.length === 0) { alert('Level ini belum memiliki soal.'); return; }
            }

            this.showLevelMap = false;
            this.gameFinished = false;
            this.isPlaying = true;
            // Quiz & FTB: tampilkan layar "Siap?" dulu; hitung mundur soal baru jalan setelah 3-2-1
            if (type === 'QUIZ' || type === 'FILL_THE_BLANK') this.introStage = 'ready';
          },

          // Akhir level: jawaban dikirim ke server untuk dinilai & disimpan (perlu login)
          async finishLevel(payload) {
            this.stopQuestionTimer();
            this.gameFinished = true;
            const localPercent = this.maxScore > 0 ? Math.round(this.currentScore * 100 / this.maxScore) : 0;
            try {
              const res = await fetch('/api/projects/' + this.activeGame.id + '/levels/' + this.currentLevel + '/finish', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...(payload || {}), attemptId: this.attemptId })
              });
              const json = await res.json();
              if (!res.ok) {
                this.levelResult = { error: json.error || 'Skor gagal disimpan.', percent: localPercent, passPercentage: this.progress.passPercentage };
                return;
              }
              this.levelResult = json;
              if (json.passed) this.playSound('win');
              this.currentScore = json.score;
              this.maxScore = json.maxScore;
              this.finishedAttemptId = json.attemptId;
              if (!json.needLogin) await this.loadProgress();
            } catch (e) {
              this.levelResult = { error: 'Terjadi kesalahan jaringan. Skor belum tersimpan.', percent: localPercent, passPercentage: this.progress.passPercentage };
            }
          },

          async playGame(id) {
            console.log('Playing public game:', id);
            try {
              const res = await fetch('/api/projects/' + id);
              if (res.status === 401) {
                  alert('Silakan login untuk memainkan game ini.');
                  if(document.getElementById('btn-login-trigger')){
                      document.getElementById('btn-login-trigger').click();
                  }
                  return;
              }
              const json = await res.json();
              if(json.success) {
                this.activeGame = json.data;
                this.reflectionText = '';
                this.isJournalSaved = false;

                const urlParams = new URLSearchParams(window.location.search);
                this.duelId = urlParams.get('duel');

                await this.loadProgress();
                if (this.progress.levels.length === 0) {
                   alert('Game ini belum memiliki soal.');
                   return;
                }
                // Game bertingkat: tampilkan peta level; game satu level langsung dimainkan
                if (this.levelCount() > 1 || this.progress.upcoming) {
                  this.openLevelMap();
                  this.isPlaying = true;
                } else {
                  await this.startLevel(1);
                }
              } else {
                 alert('Gagal memuat game dari server.');
              }
            } catch (e) {
              console.error('Error fetching game:', e);
              alert('Terjadi kesalahan jaringan.');
            }
          },

          getPoints(diff) {
             const points = { 'MUDAH': 10, 'SEDANG': 20, 'SULIT': 50, 'BONUS': 30 };
             return points[diff] || 10;
          },

          // Kirim satu jawaban ke server; server membalas benar/salah, kunci, dan penjelasan
          async sendAnswer(questionId, answer) {
            const res = await fetch('/api/projects/' + this.activeGame.id + '/levels/' + this.currentLevel + '/answer', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ attemptId: this.attemptId, questionId, answer })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Jawaban gagal dicek.');
            return json;
          },

          // --- Adventure: setiap langkah dikirim ke server, server membalas scene berikutnya ---
          async advSend(payload) {
            const res = await fetch('/api/projects/' + this.activeGame.id + '/levels/' + this.currentLevel + '/answer', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ attemptId: this.attemptId, sceneKey: this.advScene.sceneKey, ...payload })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Langkah cerita gagal diproses.');
            return json;
          },

          async advChoose(index) {
            if (this.isCheckingAnswer) return;
            this.isCheckingAnswer = true;
            try {
              const json = await this.advSend({ choiceIndex: index });
              this.advHistory.push({ title: this.advScene.title, decision: this.advScene.choices[index] });
              this.advScene = json.scene;
            } catch (e) {
              alert(e.message);
            } finally {
              this.isCheckingAnswer = false;
            }
          },

          async advAnswer(opt) {
            if (this.advFeedback || this.isCheckingAnswer) return;
            this.isCheckingAnswer = true;
            try {
              const json = await this.advSend({ answer: opt });
              this.advFeedback = { selected: opt, ...json.result };
              this.advPending = json.scene;
              if (json.result.isCorrect) this.correctCount++; else this.wrongCount++;
            } catch (e) {
              alert(e.message);
            } finally {
              this.isCheckingAnswer = false;
            }
          },

          advContinue() {
            this.advHistory.push({ title: this.advScene.title, decision: this.advFeedback.isCorrect ? 'menjawab benar' : 'menjawab salah' });
            this.advScene = this.advPending;
            this.advPending = null;
            this.advFeedback = null;
          },

          toggleSound() {
            this.soundOn = !this.soundOn;
            localStorage.setItem('logoslab-sound', this.soundOn ? 'on' : 'off');
            if (this.soundOn) this.playSound('tick');
          },

          // Nada pendek: benar (naik), salah (turun), combo, hitung mundur, dan lulus
          playSound(kind) {
            if (!this.soundOn) return;
            try {
              const Ctx = window.AudioContext || window.webkitAudioContext;
              if (!Ctx) return;
              if (!this.audioCtx) this.audioCtx = new Ctx();
              const ctx = this.audioCtx;
              if (ctx.state === 'suspended') ctx.resume();
              const tones = {
                correct: [[660, 0, 0.1, 'sine'], [880, 0.09, 0.14, 'sine']],
                wrong: [[220, 0, 0.14, 'triangle'], [165, 0.12, 0.22, 'triangle']],
                combo: [[660, 0, 0.08, 'sine'], [880, 0.07, 0.08, 'sine'], [1175, 0.14, 0.16, 'sine']],
                tick: [[520, 0, 0.06, 'sine']],
                go: [[880, 0, 0.18, 'sine']],
                win: [[523, 0, 0.12, 'sine'], [659, 0.12, 0.12, 'sine'], [784, 0.24, 0.12, 'sine'], [1047, 0.36, 0.3, 'sine']],
              }[kind] || [];
              const now = ctx.currentTime;
              for (const [freq, start, length, type] of tones) {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = type;
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.0001, now + start);
                gain.gain.exponentialRampToValueAtTime(0.18, now + start + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
                osc.connect(gain).connect(ctx.destination);
                osc.start(now + start);
                osc.stop(now + start + length + 0.02);
              }
            } catch (e) { /* suara hanya hiasan; abaikan jika browser menolak */ }
          },

          // Hitung mundur 3-2-1 di layar "Siap?", lalu soal pertama dimulai
          beginCountdown() {
            clearInterval(this.introTimer);
            this.introStage = 3;
            this.playSound('tick');
            this.introTimer = setInterval(() => {
              if (this.introStage > 1) { this.introStage--; this.playSound('tick'); return; }
              clearInterval(this.introTimer);
              this.introStage = null;
              this.playSound('go');
              if (this.activeGame?.gameType === 'QUIZ') this.startQuestionTimer();
            }, 800);
          },

          startQuestionTimer() {
            this.stopQuestionTimer();
            this.timeLeft = this.QUIZ_SECONDS;
            this.timerId = setInterval(() => {
              this.timeLeft--;
              if (this.timeLeft > 0 && this.timeLeft <= 5) this.playSound('tick');
              if (this.timeLeft <= 0) {
                this.stopQuestionTimer();
                this.selectAnswer(null); // waktu habis: dikirim tanpa jawaban, server mencatatnya salah
              }
            }, 1000);
          },

          stopQuestionTimer() {
            if (this.timerId) clearInterval(this.timerId);
            this.timerId = null;
          },

          // Animasi "+poin" di samping skor (hanya saat dapat poin)
          showPointsPop(points) {
            if (!points) return;
            clearTimeout(this.pointsPopTimer);
            this.pointsPop = '';
            this.$nextTick(() => {
              this.pointsPop = '+' + points;
              this.pointsPopTimer = setTimeout(() => { this.pointsPop = ''; }, 1200);
            });
          },

          // Catat hasil satu soal: progres, streak/combo, getar saat salah, dan bahan pembahasan akhir
          recordResult(isCorrect, given, correct, explanation) {
            const question = this.questions[this.currentIndex];
            this.answerLog[this.currentIndex] = isCorrect;
            this.review.push({ question: question.question || (question.parts || []).map(p => 'blank' in p ? '____' : p.text).join(''), given, correct, explanation, isCorrect });
            if (isCorrect) {
              this.streak++;
              this.lostStreak = 0;
              this.bestStreak = Math.max(this.bestStreak, this.streak);
              if (this.streak >= 3) {
                this.comboText = (this.streak >= 10 ? 'Tak terbendung! x' : (this.streak >= 5 ? 'Luar biasa! x' : 'Combo x')) + this.streak;
                clearTimeout(this.comboTimer);
                this.comboTimer = setTimeout(() => { this.comboText = ''; }, 1500);
              }
              this.playSound(this.streak >= 3 ? 'combo' : 'correct');
            } else {
              this.lostStreak = this.streak;
              this.streak = 0;
              this.playSound('wrong');
              if (navigator.vibrate) navigator.vibrate(150);
            }
          },

          async selectAnswer(opt) {
            if (this.showFeedback || this.isCheckingAnswer) return;
            this.stopQuestionTimer();
            this.timedOut = opt === null;
            this.selectedAnswer = opt;
            this.isCheckingAnswer = true;
            try {
              const question = this.questions[this.currentIndex];
              const json = await this.sendAnswer(question.id, opt);
              this.isCorrect = json.isCorrect;
              this.quizFeedback = { correctAnswer: json.correctAnswer, explanation: json.explanation };
              this.currentScore += json.scoreEarned;
              this.showPointsPop(json.scoreEarned);
              if (json.isCorrect) this.correctCount++; else this.wrongCount++;
              const optionText = (letter) => letter ? letter + '. ' + question['option' + letter] : '';
              this.recordResult(json.isCorrect, opt ? optionText(opt) : 'Waktu habis (tidak menjawab)', optionText(json.correctAnswer), json.explanation);
              this.showFeedback = true;
            } catch (e) {
              this.selectedAnswer = null;
              alert(e.message);
            } finally {
              this.isCheckingAnswer = false;
            }
          },

          // Teks FTB dari server sudah dipecah: potongan teks dan kotak isian (tanpa jawaban)
          renderFTB(q) {
            if(!q || !Array.isArray(q.parts)) return '';
            const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
            const text = q.parts.map(part => 'blank' in part
              ? '<input type="text" class="ftb-input border-b-4 border-highlight outline-none text-center px-4 py-1 text-accent bg-primary/5 rounded-t-xl w-32 mx-2 font-black" placeholder="..." onchange="window.updatePublicFTB(' + Number(part.blank) + ', this.value)">'
              : escapeHtml(part.text)
            ).join('');
            
            window.updatePublicFTB = (idx, val) => {
              this.userFTBAnswers[idx] = val;
            };
            
            return text;
          },

          async checkAnswerFTB() {
            if (this.isCheckingAnswer) return;
            const question = this.questions[this.currentIndex];
            const answer = Array.from({ length: question.blankCount || 0 }, (_, i) => this.userFTBAnswers[i] || '');
            this.isCheckingAnswer = true;
            try {
              const json = await this.sendAnswer(question.id, answer);
              this.isCorrect = json.allCorrect;
              this.currentScore += json.scoreEarned;
              this.showPointsPop(json.scoreEarned);
              if(this.isCorrect) this.correctCount++; else this.wrongCount++;
              this.submissionResults = json.details;
              this.recordResult(json.allCorrect, json.details.map(d => d.userAnswer || '(kosong)').join(', '), json.details.map(d => d.correctAnswer).join(', '), json.details.map(d => d.explanation).filter(Boolean).join(' '));
              this.showFeedback = true;
            } catch (e) {
              alert(e.message);
            } finally {
              this.isCheckingAnswer = false;
            }
          },

          nextQuestion() {
            if(this.currentIndex < this.questions.length - 1) {
              this.currentIndex++;
              this.selectedAnswer = null;
              this.showFeedback = false;
              this.userFTBAnswers = [];
              this.submissionResults = [];
              this.quizFeedback = null;
              this.timedOut = false;
              if (this.activeGame.gameType === 'QUIZ') this.startQuestionTimer();
            } else {
              this.finishLevel();
            }
          },

          quitGame() {
            this.stopQuestionTimer();
            clearInterval(this.introTimer);
            this.introStage = null;
            this.isPlaying = false;
            this.activeGame = null;
            if (window.location.pathname.startsWith('/play/')) {
               window.location.href = '/';
            }
          },

          async createDuel() {
            try {
              const res = await fetch('/api/duels/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ attemptId: this.finishedAttemptId })
              });
              const json = await res.json();
              if (json.success) {
                alert('Tantangan Duel berhasil dibuat! Menyalin link...');
                navigator.clipboard.writeText(window.location.origin + json.shareUrl);
                window.location.href = json.shareUrl;
              } else {
                alert('Gagal membuat duel: ' + json.error);
                if (json.error === 'Unauthorized') window.location.href = '/login';
              }
            } catch (e) {
              alert('Terjadi kesalahan saat membuat duel.');
            }
          },

          async submitDuel() {
            if (!this.duelId) return;
            try {
              const res = await fetch('/api/duels/' + this.duelId + '/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ attemptId: this.finishedAttemptId })
              });
              const json = await res.json();
              if (json.success) {
                alert('Hasil duel berhasil dikirim!');
                window.location.href = '/duel/' + this.duelId;
              } else {
                alert('Gagal mengirim hasil duel: ' + json.error);
              }
            } catch (e) {
              alert('Terjadi kesalahan saat mengirim hasil duel.');
            }
          },

          async saveJournal() {
            if (!this.reflectionText.trim() || this.isJournalSaved) return;
            try {
              const res = await fetch('/api/journals/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  referenceType: 'QUIZ',
                  referenceId: this.activeGame.id,
                  title: this.activeGame.title,
                  reflectionText: this.reflectionText
                })
              });
              const json = await res.json();
              if (json.success) {
                this.isJournalSaved = true;
                alert(json.message || 'Jurnal berhasil disimpan!');
              } else {
                if (json.error === 'Unauthorized') {
                  alert('Silakan login terlebih dahulu untuk menyimpan jurnal.');
                  window.location.href = '/login';
                } else {
                  alert(json.error || 'Gagal menyimpan jurnal.');
                }
              }
            } catch (e) {
              alert('Terjadi kesalahan jaringan.');
            }
          }
        };
      };
      
      // Global hook for Alpine component so links can trigger the game
      window.triggerPublicGame = function(id) {
          const gameEl = document.querySelector('[x-data="publicGamePlayerData()"]');
          if (gameEl && gameEl.__x) {
              gameEl.__x.$data.playGame(id);
          } else if (gameEl && Alpine) {
              Alpine.$data(gameEl).playGame(id);
          } else {
              // Wait for Alpine to init
              document.addEventListener('alpine:initialized', () => {
                  const el = document.querySelector('[x-data="publicGamePlayerData()"]');
                  Alpine.$data(el).playGame(id);
              }, {once: true});
          }
      };
    </script>
    ${WordSearchGameScript()}
    ${CrosswordGameScript()}
  `;
};
