import { GradasiEmas, Menorah, RantingZaitun, GarisHias } from "./OrnamenAlkitab";

export const MateriViewer = ({ projectVar = 'activeMateri', contentVar = 'materiContents' }: { projectVar?: string; contentVar?: string } = {}) => {
  return `
    <div x-data="materiViewerData()" x-init="initViewer()" class="h-full flex flex-col">
      <!-- Viewer Header -->
      <div class="bg-primary bg-[radial-gradient(ellipse_at_0%_0%,rgba(92,107,192,.45),transparent_55%),linear-gradient(135deg,#1A237E,#121858)] p-4 md:p-6 text-white flex justify-between items-center gap-3 shadow-md z-10 shrink-0">
        <div class="flex items-center gap-4 min-w-0">
          <!-- Back Button -->
          <a href="/" onclick="if(window.history.length > 1) { window.history.back(); return false; }" class="bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors flex items-center justify-center" title="Kembali">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </a>
          <div class="min-w-0">
            <div class="text-[10px] font-black text-highlight uppercase tracking-widest mb-1 whitespace-nowrap">
              <span x-text="${projectVar}?.materiType === 'VIDEO' ? '🎬 MATERI VIDEO' : (${projectVar}?.materiType === 'MANUAL' ? '📋 MATERI MANUAL' : '📄 MATERI TEKS')"></span>
            </div>
            <h2 class="text-base md:text-lg font-bold line-clamp-1 md:line-clamp-none" x-text="${projectVar}?.title"></h2>
          </div>
        </div>
        
        <!-- Timer/Progress -->
        <div class="flex items-center gap-2 md:gap-4 shrink-0">
          <!-- Text to Speech Button (TEKS / MANUAL) -->
          <div x-show="${projectVar}?.materiType === 'TEKS' || ${projectVar}?.materiType === 'MANUAL'" class="flex items-center gap-2">
            <button 
              @click="${projectVar}?.materiType === 'MANUAL' ? speakAllSections() : toggleSpeech()"
              class="bg-white/10 hover:bg-white/20 text-white p-2 text-sm rounded-full font-bold text-xs transition-colors flex items-center gap-2 border border-white/20">
              <template x-if="isExtracting">
                 <span><i class="bi bi-hourglass-split"></i> Ekstrak Teks...</span>
              </template>
              <template x-if="!isExtracting">
                <div class="flex items-center gap-2">
                  <svg x-show="!isReading || isPaused" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5 19h4.586a2 2 0 001.414-.586l4.828-4.828A2 2 0 0016 12.172V7.828a2 2 0 00-.586-1.414l-4.828-4.828A2 2 0 009.172 1H5a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                  <svg x-show="isReading && !isPaused" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <span x-text="isReading ? (isPaused ? 'Lanjutkan' : 'Jeda') : 'Bacakan'"></span>
                </div>
              </template>
            </button>
            <button 
              x-show="isReading"
              @click="stopSpeech()"
              class="bg-white/15 hover:bg-white/25 text-white p-2 rounded-full transition-colors flex items-center justify-center border border-white/30">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <div class="bg-white/10 rounded-full p-2 text-sm flex items-center gap-2 border border-white/20">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-highlight" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            <span class="font-mono font-bold text-sm" x-text="formatTime(timeSpentSeconds)">00:00</span>
          </div>
          
          <!-- Claim Button (Shown when requirements met) -->
          <button 
            x-show="canClaim && !isClaimed" 
            @click="claimAchievement()"
            class="bg-accent text-white px-6 py-2 rounded-full font-black uppercase tracking-widest text-xs shadow-lg hover:bg-accent-hover transition-all transform hover:scale-105 flex items-center gap-2 animate-bounce">
            <span>Klaim Reward</span>
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm0 10a1 1 0 011 1v1h1a1 1 0 110 2H6v1a1 1 0 11-2 0v-1H3a1 1 0 110-2h1v-1a1 1 0 011-1zM12 2a1 1 0 01.967.744L14.146 7.2 17.5 9.134a1 1 0 010 1.732l-3.354 1.935-1.18 4.455a1 1 0 01-1.933 0L9.854 12.8 6.5 10.866a1 1 0 010-1.732l3.354-1.935 1.18-4.455A1 1 0 0112 2z" clip-rule="evenodd" /></svg>
          </button>

          <!-- Claimed Badge -->
          <div x-show="isClaimed" class="bg-green-500 text-white p-2 text-sm rounded-full font-black uppercase tracking-widest text-xs shadow-inner flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" /></svg>
            Selesai
          </div>
        </div>
      </div>

      <!-- Progress Bar (Teks / Manual) -->
      <div x-show="${projectVar}?.materiType === 'TEKS' || ${projectVar}?.materiType === 'MANUAL'" class="w-full h-1 bg-primary-soft z-20 shrink-0">
        <div class="h-full bg-accent transition-all" :style="\`width: \${scrollPercentage}%\`"></div>
      </div>

      <!-- Viewer Content Area -->
      <div class="flex-1 overflow-y-auto bg-page relative" id="materi-scroll-container" @scroll.passive="handleScroll">

        <div class="max-w-5xl mx-auto py-10 px-4 md:px-8 space-y-10 flex flex-col items-center">
          
          <!-- OLD VIEWER: PDF, IMAGE, VIDEO, EMBED -->
          <div x-show="${projectVar}?.materiType !== 'MANUAL'" class="w-full space-y-10">
            <template x-for="content in ${contentVar}" :key="content.id">
              <div class="w-full bg-white shadow-xl rounded-2xl overflow-hidden border border-slate-200">
                
                <!-- IMAGE -->
                <template x-if="content.contentType === 'IMAGE'">
                  <img :src="content.fileUrl" class="w-full h-auto object-contain" />
                </template>
                
                <!-- PDF / PPT -->
                <template x-if="content.contentType === 'PDF' || content.contentType === 'PPT'">
                  <iframe :src="content.fileUrl" class="w-full h-[80vh] border-0"></iframe>
                </template>
                
                <!-- VIDEO UPLOAD -->
                <template x-if="content.contentType === 'VIDEO'">
                  <video 
                    :src="content.fileUrl" 
                    controls 
                    class="w-full h-auto max-h-[80vh] bg-black materi-video"
                    @timeupdate="handleTimeUpdate"
                    @ended="handleVideoEnded"
                  ></video>
                </template>
                
                <!-- EMBED URL (e.g. YouTube) -->
                <template x-if="content.contentType === 'EMBED_URL'">
                  <iframe :src="content.fileUrl" class="w-full h-[600px] border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
                </template>

              </div>
            </template>
          </div>

          <!-- MATERI MANUAL: gulungan kitab perkamen (satu sub-bab = satu bagian gulungan) dengan ornamen emas -->
          <style>
            .gulungan-rol { position: relative; height: 22px; margin: 0 -10px; border-radius: 11px; z-index: 2;
              background: linear-gradient(#A0714A, #6B4423 45%, #3E2612); box-shadow: 0 4px 8px rgba(59,42,20,.35); }
            .gulungan-rol::before, .gulungan-rol::after { content: ''; position: absolute; top: -6px; width: 16px; height: 34px; border-radius: 8px;
              background: linear-gradient(90deg, #8A6D12, #F2D77A 50%, #8A6D12); box-shadow: 0 2px 4px rgba(59,42,20,.4); }
            .gulungan-rol::before { left: -8px; }
            .gulungan-rol::after { right: -8px; }
            .gulungan-kertas { position: relative; margin: -4px 0; min-height: 320px; background-color: #F6ECD3;
              background-image: radial-gradient(circle at 18% 22%, rgba(233,215,174,.75), transparent 38%),
                radial-gradient(circle at 82% 68%, rgba(233,215,174,.65), transparent 42%),
                radial-gradient(circle at 50% 100%, rgba(233,215,174,.6), transparent 50%);
              box-shadow: inset 0 12px 14px -10px rgba(59,42,20,.45), inset 0 -12px 14px -10px rgba(59,42,20,.45),
                inset 16px 0 18px -14px rgba(138,109,18,.35), inset -16px 0 18px -14px rgba(138,109,18,.35); }
            .gulungan-bingkai { position: absolute; inset: 14px 10px; border: 1px solid rgba(201,162,39,.5); border-radius: 4px; pointer-events: none; }
            .gulungan-kertas.tutup { animation: gulung-tutup .34s ease-in forwards; }
            .gulungan-kertas.buka { animation: gulung-buka .52s ease-out; }
            @keyframes gulung-tutup { from { clip-path: inset(0 0 0 0); } to { clip-path: inset(0 0 100% 0); } }
            @keyframes gulung-buka { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0 0 0 0); } }
            @media (prefers-reduced-motion: reduce) { .gulungan-kertas.tutup, .gulungan-kertas.buka { animation: none; } }
          </style>
          ${GradasiEmas()}
          <div x-show="${projectVar}?.materiType === 'MANUAL'" class="w-full flex flex-col items-center" @keydown.window="tombolGulungan($event)">
            <div class="flex flex-col items-center text-center gap-2 mb-6">
              ${Menorah("w-14 h-14")}
              <p class="text-[11px] font-black uppercase tracking-[.3em] text-emas-tua">Gulungan Kitab</p>
              <h1 class="text-2xl md:text-3xl font-black text-primary leading-tight" x-text="${projectVar}?.title"></h1>
              ${GarisHias("w-56 h-4")}
            </div>

            <p x-show="!(${projectVar}?.materialSections || []).length" class="text-muted text-sm">Gulungan ini belum berisi bagian.</p>

            <div x-show="(${projectVar}?.materialSections || []).length" x-ref="gulungan" class="w-full max-w-3xl px-2 scroll-mt-4">
              <div class="gulungan-rol" aria-hidden="true"></div>
              <div class="gulungan-kertas" :class="gulunganAnim">
                <div class="gulungan-bingkai" aria-hidden="true"></div>
                <template x-for="(section, idx) in ${projectVar}?.materialSections || []" :key="idx">
                  <section x-show="idx === gulunganIdx" class="relative px-6 sm:px-12 pt-9 pb-8 sm:pt-11 sm:pb-10" :aria-label="'Bagian ' + (idx + 1)">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <p class="text-[11px] font-black uppercase tracking-[.25em] text-emas-tua" x-text="'Bagian ' + (idx + 1) + ' dari ' + (${projectVar}?.materialSections || []).length"></p>
                        <h2 class="mt-1 text-xl md:text-2xl font-black text-perkamen-tinta leading-snug" x-text="section.subTitle || 'Sub-Bab ' + (idx + 1)"></h2>
                      </div>
                      <button type="button" @click="speakSection(idx)" class="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-solid border-emas/60 bg-perkamen-tua/60 hover:bg-perkamen-tua px-3 py-1.5 text-xs font-black uppercase tracking-widest text-perkamen-tinta transition-colors cursor-pointer">
                        <i class="bi" :class="speakingIdx === idx ? (isPaused ? 'bi-play-fill' : 'bi-pause-fill') : 'bi-volume-up-fill'"></i>
                        <span x-text="speakingIdx === idx ? (isPaused ? 'Lanjut' : 'Jeda') : 'Dengar'"></span>
                      </button>
                    </div>
                    <div class="mt-3 mb-5 flex justify-center">${GarisHias("w-40 h-3")}</div>
                    <div class="text-perkamen-tinta leading-loose text-[15px] md:text-base font-medium" style="white-space: pre-wrap;" x-html="applyTooltips(section.content)"></div>
                    <div class="mt-8 flex items-center justify-center gap-1" aria-hidden="true">
                      ${RantingZaitun("w-20 h-7")}
                      <svg class="w-4 h-4" viewBox="0 0 20 20"><path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z" fill="url(#emas-gradasi)"/></svg>
                      ${RantingZaitun("w-20 h-7", true)}
                    </div>
                  </section>
                </template>
              </div>
              <div class="gulungan-rol" aria-hidden="true"></div>

              <!-- Navigasi bagian gulungan -->
              <div class="mt-6 flex items-center justify-between gap-3">
                <button type="button" @click="keBagian(gulunganIdx - 1)" :disabled="gulunganIdx === 0" class="inline-flex items-center gap-1 rounded-full border border-solid border-primary-soft bg-white px-4 py-2 text-sm font-bold text-primary hover:bg-primary-soft disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
                  <i class="bi bi-chevron-left"></i><span class="hidden sm:inline">Sebelumnya</span>
                </button>
                <div class="flex flex-wrap justify-center gap-2">
                  <template x-for="(section, idx) in ${projectVar}?.materialSections || []" :key="'titik' + idx">
                    <button type="button" @click="keBagian(idx)" :disabled="idx > gulunganTerjauh" :aria-label="'Bagian ' + (idx + 1)" :title="section.subTitle"
                      class="w-3 h-3 rounded-full border-0 p-0 transition-all disabled:cursor-not-allowed cursor-pointer"
                      :class="idx === gulunganIdx ? 'bg-emas scale-125 ring-2 ring-emas-muda' : (idx <= gulunganTerjauh ? 'bg-emas-muda' : 'bg-perkamen-tua')"></button>
                  </template>
                </div>
                <button type="button" @click="keBagian(gulunganIdx + 1)" :disabled="gulunganIdx >= (${projectVar}?.materialSections || []).length - 1" class="inline-flex items-center gap-1 rounded-full border-0 bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
                  <span class="hidden sm:inline">Berikutnya</span><i class="bi bi-chevron-right"></i>
                </button>
              </div>
              <p x-show="gulunganIdx === (${projectVar}?.materialSections || []).length - 1" class="mt-4 text-center text-sm font-semibold text-emas-tua">
                <i class="bi bi-check2-circle"></i> Semua bagian gulungan sudah dibuka. Lanjutkan ke bagian di bawah.
              </p>
            </div>

            <!-- Quiz Slot at the end of Manual Material -->
            <div x-show="(${projectVar}?.questions || []).length > 0" class="mt-16 w-full max-w-3xl bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
              <div class="bg-primary-dark text-highlight p-2 text-sm.5 text-sm rounded-lg flex justify-between items-center font-black uppercase tracking-widest text-sm text-center justify-center">
                 🎯 Kuis Evaluasi Materi
              </div>
              <div class="p-6 md:p-6 text-center">
                <div class="inline-block bg-primary text-highlight px-4 py-1 rounded-full text-[10px] font-black mb-4 uppercase tracking-widest" x-text="'PERTANYAAN ' + (currentQuestionIndex + 1) + ' / ' + ${projectVar}?.questions?.length"></div>
                
                <h3 class="text-lg font-black text-primary mb-8 leading-relaxed" x-text="(${projectVar}?.questions || [])[currentQuestionIndex]?.question"></h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <template x-for="opt in ['A','B','C','D']">
                    <button @click="checkAnswerQuiz(opt)"
                      :class="{
                        'border-yellow-400 bg-yellow-50': selectedAnswer === opt && !showExplanation,
                        'border-green-500 bg-green-50': showExplanation && opt === (${projectVar}?.questions || [])[currentQuestionIndex]?.correctAnswer,
                        'border-red-500 bg-red-50': showExplanation && selectedAnswer === opt && opt !== (${projectVar}?.questions || [])[currentQuestionIndex]?.correctAnswer,
                        'border-slate-100 bg-white hover:border-yellow-300': !showExplanation && selectedAnswer !== opt
                      }"
                      class="border-4 p-5 rounded-2xl text-primary font-black transition-all text-left flex items-center gap-3"
                      :disabled="showExplanation">
                      <span class="h-8 w-8 rounded-lg flex items-center justify-center font-black bg-slate-100 shrink-0" x-text="opt"></span>
                      <span x-text="(${projectVar}?.questions || [])[currentQuestionIndex]?.[ 'option' + opt ]"></span>
                    </button>
                  </template>
                </div>

                <div x-show="showExplanation" class="mt-6 p-5 rounded-2xl border-2 border-dashed text-left" :class="isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'">
                  <p class="font-black text-sm uppercase" :class="isCorrect ? 'text-green-700' : 'text-red-700'" x-text="isCorrect ? 'Benar!' : 'Belum Tepat!'"></p>
                  <p class="text-sm text-slate-600 mt-1 italic" x-text="(${projectVar}?.questions || [])[currentQuestionIndex]?.explanation"></p>
                </div>
                
                <div class="flex gap-4 mt-6 justify-center">
                  <button @click="nextQuestion()" x-show="showExplanation && currentQuestionIndex < (${projectVar}?.questions || []).length - 1" class="bg-primary text-white px-6 py-2 rounded-xl font-black">Berikutnya →</button>
                  <div x-show="showExplanation && currentQuestionIndex === (${projectVar}?.questions || []).length - 1" class="text-green-600 font-black flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> Kuis Selesai! Gulir ke bawah untuk Klaim Reward.
                  </div>
                </div>
              </div>
            </div>
            
            <!-- Reflection Section -->
            <div class="mt-16 w-full max-w-3xl bg-white p-6 rounded-[2rem] border-2 border-slate-100 shadow-lg text-left">
               <label class="block text-primary font-bold text-sm mb-2">Apa renungan atau hal berkesan yang kamu dapatkan hari ini?</label>
               <textarea x-model="reflectionText" class="w-full h-24 p-4 border-2 border-slate-200 rounded-xl focus:border-primary focus:ring-0 text-sm font-medium transition-colors" placeholder="Tuliskan renungan pribadimu..."></textarea>
               <button @click="saveJournal()" class="mt-4 w-full bg-primary hover:bg-primary-dark text-white py-3 rounded-xl font-bold text-sm shadow-md transition-colors flex items-center justify-center gap-2" :class="{'opacity-50 cursor-not-allowed': !reflectionText.trim() || isJournalSaved}" :disabled="!reflectionText.trim() || isJournalSaved">
                 <span x-text="isJournalSaved ? 'Tersimpan ke Jurnal! ✅' : 'Simpan ke Jurnal (+20 XP)'"></span>
               </button>
            </div>
          </div>
          
          <!-- Intersection Target for Text Content -->
          <div x-show="${projectVar}?.materiType === 'TEKS' || ${projectVar}?.materiType === 'MANUAL'" id="materi-end-target" class="h-10 w-full flex items-center justify-center opacity-50">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-widest">Akhir Dokumen</span>
          </div>

        </div>
      </div>
      
      <!-- Confetti Canvas -->
      <canvas id="confetti-canvas" class="fixed inset-0 pointer-events-none z-[999]" style="display:none;"></canvas>
    </div>
  `;
};

export const MateriViewerScript = ({ contentVar = 'materiContents' }: { contentVar?: string } = {}) => {
  return `
    <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.6.0/dist/confetti.browser.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js"></script>
    <script>
      if(window['pdfjs-dist/build/pdf']) {
        window['pdfjs-dist/build/pdf'].GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
      }

      window.materiViewerData = function() {
        return {
          activeMateri: window.activeMateri || null,
          timeSpentSeconds: 0,
          scrollPercentage: 0,
          videoWatchedPercentage: 0,
          canClaim: false,
          isClaimed: false,
          timerInterval: null,
          syncInterval: null,
          lastVideoTime: 0,
          
          isReading: false,
          isPaused: false,
          utterance: null,
          extractedText: "",
          isExtracting: false,
          
          // MANUAL Type variables
          primed: false,
          speakingIdx: null,
          // Gulungan: bagian yang sedang dibuka, bagian terjauh yang sudah dibaca, dan kelas animasi gulung
          gulunganIdx: 0,
          gulunganTerjauh: 0,
          gulunganAnim: 'buka',
          gulunganSibuk: false,
          currentQuestionIndex: 0,
          selectedAnswer: null,
          showExplanation: false,
          isCorrect: false,
          reflectionText: '',
          isJournalSaved: false,

          initViewer() {
            // Start timer
            this.timerInterval = setInterval(() => {
              this.timeSpentSeconds++;
              this.checkEligibility();
            }, 1000);

            // Materi MANUAL: progres dihitung dari bagian gulungan yang sudah dibuka
            if (this.activeMateri?.materiType === 'MANUAL') {
              this.catatBagian(0);
              setTimeout(() => { this.gulunganAnim = ''; }, 600);
            }

            // Setup intersection observer for text content
            setTimeout(() => {
              const target = document.getElementById('materi-end-target');
              if (target) {
                const observer = new IntersectionObserver((entries) => {
                  if (entries[0].isIntersecting && this.activeMateri?.materiType !== 'MANUAL') {
                    this.scrollPercentage = 100;
                    this.checkEligibility();
                  }
                }, { threshold: 0.8 });
                observer.observe(target);
              }
            }, 1000);

            // Sync progress to server every 10 seconds
            this.syncInterval = setInterval(() => {
              this.syncProgress();
            }, 10000);
            
            // Load initial progress
            this.loadProgress();
          },

          handleScroll(e) {
            if (this.activeMateri?.materiType === 'MANUAL') return;
            const container = e.target;
            const scrollTotal = container.scrollHeight - container.clientHeight;
            if (scrollTotal > 0) {
              const currentScroll = Math.max(this.scrollPercentage, Math.floor((container.scrollTop / scrollTotal) * 100));
              this.scrollPercentage = currentScroll;
              this.checkEligibility();
            }
          },

          handleTimeUpdate(e) {
            const video = e.target;
            if (video.duration) {
              // Prevent skipping hacking (if user jumps > 10 seconds forward)
              if (video.currentTime - this.lastVideoTime > 10) {
                video.currentTime = this.lastVideoTime; // rollback
                return;
              }
              
              this.lastVideoTime = video.currentTime;
              const currentPct = Math.floor((video.currentTime / video.duration) * 100);
              // Only increase
              if (currentPct > this.videoWatchedPercentage) {
                this.videoWatchedPercentage = currentPct;
                this.checkEligibility();
              }
            }
          },

          handleVideoEnded() {
            this.videoWatchedPercentage = 100;
            this.checkEligibility();
          },

          checkEligibility() {
            if (this.isClaimed) return;
            
            // Assuming we can access activeMateri from parent scope, else default to TEKS logic
            const isVideo = this.activeMateri?.materiType === 'VIDEO';
            
            if (isVideo) {
              if (this.videoWatchedPercentage >= 90) {
                this.canClaim = true;
              }
            } else {
              // Teks logic: 2 minutes minimum + scrolled to bottom
              if (this.timeSpentSeconds >= 120 && this.scrollPercentage >= 95) {
                this.canClaim = true;
              }
            }
          },

          formatTime(seconds) {
            const m = Math.floor(seconds / 60).toString().padStart(2, '0');
            const s = (seconds % 60).toString().padStart(2, '0');
            return \`\${m}:\${s}\`;
          },
          
          async toggleSpeech() {
            if (this.isExtracting) return;
            
            if (!this.primed) {
                // Prime the speech engine synchronously with the click event
                const prime = new SpeechSynthesisUtterance("");
                prime.volume = 0;
                window.speechSynthesis.speak(prime);
                window.speechSynthesis.cancel();
                this.primed = true;
            }

            if (this.isReading) {
              if (this.isPaused) {
                window.speechSynthesis.resume();
                this.isPaused = false;
              } else {
                window.speechSynthesis.pause();
                this.isPaused = true;
              }
              return;
            }
            
            if (this.extractedText) {
              this.playText(this.extractedText);
              return;
            }

            const pdfjsLib = window['pdfjs-dist/build/pdf'];
            if (!pdfjsLib) {
               alert("Sistem pembaca PDF belum dimuat. Coba beberapa saat lagi.");
               return;
            }

            this.isExtracting = true;
            let fullText = "";
            
            const contents = ${contentVar} || [];
            
            for (const content of contents) {
              if (content.contentType === 'PDF') {
                try {
                  let pdfData = content.fileUrl;
                  let docInitParams = { url: pdfData };

                  if (pdfData.startsWith('data:application/pdf;base64,')) {
                    const base64 = pdfData.replace('data:application/pdf;base64,', '');
                    const binary = atob(base64);
                    const len = binary.length;
                    const bytes = new Uint8Array(len);
                    for (let i = 0; i < len; i++) {
                      bytes[i] = binary.charCodeAt(i);
                    }
                    docInitParams = { data: bytes };
                  }

                  const pdf = await pdfjsLib.getDocument(docInitParams).promise;
                  for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.map(item => item.str).join(' ');
                    fullText += pageText + ' ';
                  }
                } catch(e) {
                  console.error('Failed to read PDF:', e);
                }
              }
            }
            
            this.isExtracting = false;
            
            if (fullText.trim().length > 0) {
              this.extractedText = fullText;
              this.playText(fullText);
            } else {
              alert("Maaf, tidak ada teks yang dapat dibaca di dalam file PDF tersebut.");
            }
          },
          
          playText(text) {
            console.log("Extracted Text Length:", text.length);
            
            // Clean up text
            let cleanText = text.replace(/\\s+/g, ' ').trim();
            if (!cleanText) return;

            // Robust chunking: split into chunks of max 150 characters to prevent API silent failure
            const chunks = [];
            let currentStr = cleanText;
            while(currentStr.length > 0) {
              if (currentStr.length <= 150) {
                chunks.push(currentStr);
                break;
              }
              let splitIndex = currentStr.lastIndexOf(' ', 150);
              if (splitIndex === -1) splitIndex = 150;
              chunks.push(currentStr.substring(0, splitIndex));
              currentStr = currentStr.substring(splitIndex).trim();
            }
            
            this.isReading = true;
            this.isPaused = false;
            
            let currentIndex = 0;
            
            // Cancel any ongoing speech first
            window.speechSynthesis.cancel();
            
            const speakNext = () => {
              if (!this.isReading) return;
              
              if (currentIndex >= chunks.length) {
                this.isReading = false;
                this.isPaused = false;
                return;
              }
              
              const utterance = new SpeechSynthesisUtterance(chunks[currentIndex].trim());
              utterance.lang = 'id-ID';
              
              utterance.onend = () => {
                currentIndex++;
                speakNext();
              };
              
              utterance.onerror = (e) => {
                console.error("SpeechSynthesis Error:", e);
                currentIndex++;
                speakNext();
              };
              
              window.speechSynthesis.speak(utterance);
            };
            
            speakNext();
          },
          
          stopSpeech() {
            if (window.speechSynthesis) {
              window.speechSynthesis.cancel();
            }
            this.isReading = false;
            this.isPaused = false;
            this.speakingIdx = null;
          },

          // MANUAL TTS Logic
          speakSection(idx) {
            const sections = this.activeMateri?.materialSections || [];
            const section = sections[idx];
            if (!section) return;

            if (this.speakingIdx === idx) {
              if (this.isPaused) {
                window.speechSynthesis.resume();
                this.isPaused = false;
              } else {
                window.speechSynthesis.pause();
                this.isPaused = true;
              }
              return;
            }

            // Stop any ongoing speech
            window.speechSynthesis.cancel();
            
            const plainText = section.content.replace(/<[^>]*>/g, '');
            this.speakingIdx = idx;
            this.isReading = true;
            this.isPaused = false;

            const utterance = new SpeechSynthesisUtterance(plainText);
            utterance.lang = 'id-ID';
            utterance.onend = () => {
              this.speakingIdx = null;
              this.isReading = false;
              this.isPaused = false;
            };
            window.speechSynthesis.speak(utterance);
          },

          speakAllSections() {
            const sections = this.activeMateri?.materialSections || [];
            if (sections.length === 0) return;
            
            if (this.isReading) {
               this.stopSpeech();
               return;
            }

            let currentIndex = 0;
            this.isReading = true;
            this.isPaused = false;
            window.speechSynthesis.cancel();

            const speakNext = () => {
              if (currentIndex >= sections.length || !this.isReading) {
                this.stopSpeech();
                return;
              }
              
              this.speakingIdx = currentIndex;
              if (this.gulunganIdx !== currentIndex) this.keBagian(currentIndex);
              const plainText = sections[currentIndex].content.replace(/<[^>]*>/g, '');
              const utterance = new SpeechSynthesisUtterance(plainText);
              utterance.lang = 'id-ID';
              
              utterance.onend = () => {
                currentIndex++;
                speakNext();
              };
              
              window.speechSynthesis.speak(utterance);
            };

            speakNext();
          },

          // Pindah ke bagian gulungan lain: gulung tertutup, ganti isi, lalu buka lagi
          keBagian(i) {
            const n = (this.activeMateri?.materialSections || []).length;
            if (i < 0 || i >= n || i === this.gulunganIdx || i > this.gulunganTerjauh + 1 || this.gulunganSibuk) return;
            const ganti = () => { this.gulunganIdx = i; this.catatBagian(i); this.gulirKeGulungan(); };
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { ganti(); return; }
            this.gulunganSibuk = true;
            this.gulunganAnim = 'tutup';
            setTimeout(() => {
              ganti();
              this.gulunganAnim = 'buka';
              setTimeout(() => { this.gulunganAnim = ''; this.gulunganSibuk = false; }, 520);
            }, 340);
          },

          catatBagian(i) {
            const n = (this.activeMateri?.materialSections || []).length;
            if (!n) return;
            this.gulunganTerjauh = Math.max(this.gulunganTerjauh, i);
            this.scrollPercentage = Math.max(this.scrollPercentage, Math.round((this.gulunganTerjauh + 1) / n * 100));
            this.checkEligibility();
          },

          gulirKeGulungan() {
            const el = this.$refs.gulungan;
            const box = document.getElementById('materi-scroll-container');
            if (el && box && el.getBoundingClientRect().top < box.getBoundingClientRect().top) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },

          // Panah kiri/kanan di papan ketik membuka bagian sebelumnya/berikutnya (kecuali sedang mengetik)
          tombolGulungan(e) {
            if (this.activeMateri?.materiType !== 'MANUAL') return;
            const t = e.target;
            if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return;
            if (e.key === 'ArrowRight') this.keBagian(this.gulunganIdx + 1);
            else if (e.key === 'ArrowLeft') this.keBagian(this.gulunganIdx - 1);
          },

          applyTooltips(text) {
             if (!text) return "";
             const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
             let html = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
             const glossary = this.activeMateri?.materialGlossary || [];
             
             // Sort by length descending to prevent partial match issues
             const sorted = [...glossary].sort((a, b) => b.word.length - a.word.length);
             
             sorted.forEach(g => {
                // simple case-insensitive regex for whole word
                const regex = new RegExp(\`\\\\b(\${g.word})\\\\b\`, 'gi');
                html = html.replace(regex, (match) => {
                  return \`<span class="relative group cursor-help font-bold text-accent border-b-2 border-dotted border-accent hover:bg-orange-50 transition-colors rounded px-1">\${match}<span class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-primary text-white text-xs font-normal p-3 rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 z-50 leading-relaxed pointer-events-none">\${esc(g.definition)}</span></span>\`;
                });
             });
             return html;
          },
          
          checkAnswerQuiz(opt) {
            if (this.showExplanation) return;
            this.selectedAnswer = opt;
            const q = (this.activeMateri?.questions || [])[this.currentQuestionIndex];
            this.isCorrect = opt === q.correctAnswer;
            this.showExplanation = true;
          },

          nextQuestion() {
            this.currentQuestionIndex++;
            this.selectedAnswer = null;
            this.showExplanation = false;
            this.isCorrect = false;
          },
          
          async loadProgress() {
            if (!this.activeMateri) return;
            try {
              const res = await fetch(\`/api/materi/\${this.activeMateri.id}/progress\`);
              const json = await res.json();
              if (json.success && json.data) {
                this.timeSpentSeconds = Math.max(this.timeSpentSeconds, json.data.timeSpentSeconds || 0);
                this.scrollPercentage = Math.max(this.scrollPercentage, json.data.scrollPercentage || 0);
                this.videoWatchedPercentage = Math.max(this.videoWatchedPercentage, json.data.videoWatchedPercentage || 0);
                this.isClaimed = json.data.isCompleted || false;
                // Gulungan yang dulu sudah dibaca boleh dibuka langsung ke bagian mana pun yang pernah dicapai
                const n = (this.activeMateri?.materialSections || []).length;
                if (this.activeMateri?.materiType === 'MANUAL' && n) {
                  this.gulunganTerjauh = Math.max(this.gulunganTerjauh, Math.min(n, Math.ceil(this.scrollPercentage / 100 * n)) - 1);
                }
              }
            } catch(e) { console.error('Error loading progress:', e); }
          },

          async syncProgress() {
            if (!this.activeMateri || this.isClaimed) return;
            try {
              await fetch(\`/api/materi/\${this.activeMateri.id}/progress\`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  scrollPercentage: this.scrollPercentage,
                  timeSpentSeconds: this.timeSpentSeconds,
                  videoWatchedPercentage: this.videoWatchedPercentage
                })
              });
            } catch(e) { console.error('Error syncing progress:', e); }
          },

          async claimAchievement() {
            if (!this.activeMateri || this.isClaimed) return;
            try {
              const res = await fetch(\`/api/materi/\${this.activeMateri.id}/claim-achievement\`, {
                method: 'POST'
              });
              const json = await res.json();
              
              if (json.success) {
                this.isClaimed = true;
                this.canClaim = false;
                this.fireConfetti();
                alert('Selamat! Anda mendapatkan achievement untuk materi ini!');
              } else {
                alert(json.error || 'Gagal mengklaim achievement');
              }
            } catch(e) {
              console.error('Error claiming achievement:', e);
              alert('Terjadi kesalahan jaringan.');
            }
          },

          fireConfetti() {
            if (typeof confetti === 'function') {
              const canvas = document.getElementById('confetti-canvas');
              if (canvas) canvas.style.display = 'block';
              
              var duration = 3000;
              var end = Date.now() + duration;

              (function frame() {
                confetti({
                  particleCount: 5,
                  angle: 60,
                  spread: 55,
                  origin: { x: 0 },
                  colors: ['#FFC107', '#1A237E', '#FF5722']
                });
                confetti({
                  particleCount: 5,
                  angle: 120,
                  spread: 55,
                  origin: { x: 1 },
                  colors: ['#FFC107', '#1A237E', '#FF5722']
                });

                if (Date.now() < end) {
                  requestAnimationFrame(frame);
                } else {
                  if(canvas) canvas.style.display = 'none';
                }
              }());
            }
          },

          async saveJournal() {
            if (!this.reflectionText.trim() || this.isJournalSaved) return;
            try {
              const res = await fetch('/api/journals/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  referenceType: 'MATERIAL',
                  referenceId: this.activeMateri.id,
                  title: this.activeMateri.title,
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
          },
          
          // Cleanup when component is destroyed
          destroy() {
            if(this.timerInterval) clearInterval(this.timerInterval);
            if(this.syncInterval) clearInterval(this.syncInterval);
            this.stopSpeech();
          }
        };
      };
    </script>
  `;
};
