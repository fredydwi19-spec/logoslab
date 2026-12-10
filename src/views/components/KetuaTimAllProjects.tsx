import { WordSearchGame, WordSearchGameScript } from "./WordSearchGame";
import { WordSearchEditorScript } from "./WordSearchEditor";
import { CrosswordGame, CrosswordGameScript } from "./CrosswordGame";
import { AdventurePreview, AdventurePreviewScript } from "./AdventurePreview";
import { ProjectHeader } from "./ProjectHeader";
import { escapeHtml } from "../../utils/html";

export const KetuaTimAllProjects = ({ allProjects, pembuatGames, pembuatMateris = [], pakars = [] }: { allProjects: any[], pembuatGames: any[], pembuatMateris?: any[], pakars?: any[] }) => {
  const allProjectsJson = JSON.stringify(allProjects).replace(/</g, '\\u003c');
  const pakarsJson = JSON.stringify(pakars).replace(/</g, '\\u003c');
  const pembuatOptions = pembuatGames.map(u => `<option value="${u.id}">${escapeHtml(u.name || u.username)}</option>`).join('');
  const pembuatMateriOptions = pembuatMateris.map(u => `<option value="${u.id}">${escapeHtml(u.name || u.username)}</option>`).join('');
  const pakarOptions = pakars.map(u => `<option value="${u.id}">${escapeHtml(u.name || u.username)}</option>`).join('');

  return `
    <script id="ketuaProjectsData" type="application/json">${allProjectsJson}</script>
    <script id="ketuaPakarsData" type="application/json">${pakarsJson}</script>

    <script>
      document.addEventListener('alpine:init', () => {
        Alpine.data('ketuaDashboard', () => ({
          activeProject: null,
          questions: [],
          materiContents: [],
          gameData: null,
          feedback: '',
          editMode: false,
          editProjectData: null,
          showPreview: false,
          previewLevel: 1,
          previewQuestions: [],
          gameLevelCount: 1,
          showAuditLog: false,
          currentQuestionIndex: 0,
          selectedAnswer: null,
          showExplanation: false,
          isCorrect: false,
          userFTBAnswers: [],
          allProjects: JSON.parse(document.getElementById('ketuaProjectsData').textContent || '[]'),
          pakars: JSON.parse(document.getElementById('ketuaPakarsData').textContent || '[]'),
          filterKey: '',
          filterValue: '',
          filterStart: '',
          filterEnd: '',
          appliedFilter: { key: '', value: '', start: '', end: '' },

          applyFilter() {
            this.appliedFilter = {
              key: this.filterKey,
              value: this.filterValue,
              start: this.filterStart,
              end: this.filterEnd
            };
          },

          resetFilter() {
            this.filterKey = '';
            this.filterValue = '';
            this.filterStart = '';
            this.filterEnd = '';
            this.appliedFilter = { key: '', value: '', start: '', end: '' };
          },

          applyDynamicFilter(list) {
            if (!list || !Array.isArray(list)) return [];
            
            const { key, value, start, end } = this.appliedFilter;

            // JIKA TIDAK ADA FILTER DITERAPKAN (kriteria kosong ATAU '-- Pilih Kriteria --' ATAU nilai filter kosong)
            if (!key || key === '' || (!value && !start && !end)) {
              return list; // RETURN 100% SELURUH PROYEK TANPA DIPOTONG
            }

            return list.filter(p => {
              if (key === 'title_game') {
                return p.title?.toLowerCase().includes(value.toLowerCase());
              }
              if (key === 'type_game') {
                return (p.type === 'MATERI' ? p.materiType : p.gameType) === value;
              }
              if (key === 'status') {
                return this.workflowStatus(p) === value;
              }
              if (key === 'deadline') {
                if (!p.deadline) return false;
                const d = new Date(p.deadline);
                const sd = start ? new Date(start) : null;
                const ed = end ? new Date(end) : null;
                if (sd && d < sd) return false;
                if (ed && d > ed) return false;
                return true;
              }
              return false;
            });
          },

          // Status kerja: untuk game terbit yang sedang menambah level, yang dipakai adalah status level baru
          workflowStatus(p) {
            return p && p.status === 'PUBLISHED' && p.levelReviewStatus ? p.levelReviewStatus : p?.status;
          },

          statusLabel(p) {
            if (!p) return '';
            if (p.status === 'PUBLISHED' && p.levelReviewStatus) return 'LEVEL BARU: ' + p.levelReviewStatus.replace(/_/g, ' ');
            return p.status.replace(/_/g, ' ');
          },

          getUserName(id) {
            const u = this.pakars.find(u => u.id === id);
            return u ? u.name || u.username : '-';
          },

          filteredActiveProjects() {
            return this.applyDynamicFilter(this.allProjects);
          },

          async openProject(id) {
            try {
              const res = await fetch('/api/projects/' + id);
              const json = await res.json();
              if (json.success) {
                this.activeProject = json.data;
                this.questions = json.data.questions || [];
                this.materiContents = json.data.materiContents || [];
                this.gameData = null;
                this.showAuditLog = false;
                if (this.activeProject.gameType === 'WORD_SEARCH') {
                  const wsRes = await fetch('/api/word-search/' + id);
                  const wsJson = await wsRes.json();
                  if (wsJson.success) this.gameData = wsJson.data;
                  this.gameLevelCount = wsJson.levelCount || 1;
                } else if (this.activeProject.gameType === 'CROSSWORD') {
                  const cwRes = await fetch('/api/crossword/' + id);
                  const cwJson = await cwRes.json();
                  if (cwJson.success) this.gameData = cwJson.data;
                  this.gameLevelCount = cwJson.levelCount || 1;
                } else if (this.activeProject.gameType === 'ADVENTURE') {
                  const advRes = await fetch('/api/adventure/' + id);
                  const advJson = await advRes.json();
                  if (advRes.ok) { this.gameData = advJson.scenes.length ? { scenes: advJson.scenes } : null; this.gameLevelCount = advJson.levelCount || 1; }
                }
              } else {
                alert('Gagal memuat proyek: ' + (json.error || 'Terjadi kesalahan'));
              }
            } catch (err) {
              console.error('openProject error:', err);
              alert('Gagal terhubung ke server.');
            }
          },

          closeProject() {
            this.activeProject = null;
            this.materiContents = [];
            this.showAuditLog = false;
            this.showPreview = false;
            this.feedback = '';
            this.stopSpeech();
          },

          modalType: 'GAME',
          // Klasifikasi minat proyek (sama dengan kategori di tabel game_interests)
          availableCategories: ['Biblical Knowledge', 'Eksegesis & Hermeneutik', 'Biblical Theory', 'Homiletika', 'Apologetika', 'Lainnya'],
          selectedCategories: [],

          openCreateModal(type = 'GAME') {
            this.editMode = false;
            this.editProjectData = null;
            this.modalType = type;
            this.selectedCategories = [];
            const form = document.getElementById('createGameForm');
            if (form) form.reset();
            document.getElementById('createGameModal').classList.remove('hidden');
          },

          editProject(p) {
            this.editMode = true;
            this.editProjectData = p;
            this.modalType = p.type;
            this.selectedCategories = p.category ? p.category.split(',').map(s=>s.trim()).filter(s=>s) : [];
            document.getElementById('createGameModal').classList.remove('hidden');
          },

          addCategory(val) {
            if (val && !this.selectedCategories.includes(val)) {
              this.selectedCategories.push(val);
            }
          },

          removeCategory(val) {
            this.selectedCategories = this.selectedCategories.filter(c => c !== val);
          },

          async deleteProject(id) {
            if (!confirm('Hapus proyek ini secara permanen? Semua data pemain yang terkait ikut terhapus: skor, pencapaian, progres baca, duel quiz, dan jurnal refleksi. Tindakan ini tidak dapat dibatalkan.')) return;
            const res = await fetch('/api/projects/' + id, { method: 'DELETE' });
            if (res.ok) window.location.reload();
            else {
              const json = await res.json();
              alert('Gagal menghapus proyek: ' + (json.error || 'Terjadi kesalahan'));
            }
          },

          // Tarik dari publikasi: konten hilang dari pemain dan kembali menjadi Draf untuk diperbaiki Pembuat
          async unpublishProject(p) {
            const reason = prompt('Tarik "' + p.title + '" dari publikasi? Pemain tidak bisa membukanya lagi sampai terbit ulang lewat review Pakar dan Ketua.\\n\\nTuliskan alasan untuk Pembuat:');
            if (reason === null) return;
            if (!reason.trim()) { alert('Alasan penarikan wajib diisi.'); return; }
            const res = await fetch('/api/projects/' + p.id + '/unpublish', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reason })
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok) window.location.reload();
            else alert('Gagal menarik proyek: ' + (json.error || 'Terjadi kesalahan'));
          },

          // --- Preview per level ---
          previewLevelCount() {
            const t = this.activeProject?.gameType;
            if (t === 'WORD_SEARCH' || t === 'CROSSWORD' || t === 'ADVENTURE') return Math.max(1, this.gameLevelCount || 1);
            return Math.max(1, ...this.questions.map(q => Number(q.level) || 1));
          },

          // Level yang belum terbit pada game yang sudah terbit (sedang menambah level)
          isNewPreviewLevel(level) {
            return this.activeProject?.status === 'PUBLISHED' && level > (this.activeProject.publishedLevelCount || 0);
          },

          async selectPreviewLevel(level) {
            this.previewLevel = level;
            this.currentQuestionIndex = 0;
            this.selectedAnswer = null;
            this.showExplanation = false;
            this.isCorrect = false;
            this.userFTBAnswers = [];
            const t = this.activeProject?.gameType;
            if (t === 'ADVENTURE') {
              const res = await fetch('/api/adventure/' + this.activeProject.id + '?level=' + level);
              const json = await res.json();
              // Lepas komponen Preview lama dulu agar cerita level yang dipilih dimulai dari awal
              this.gameData = null;
              await this.$nextTick();
              if (res.ok) this.gameLevelCount = Math.max(this.gameLevelCount || 1, json.levelCount || 1);
              this.gameData = res.ok && json.scenes.length ? { scenes: json.scenes } : null;
            } else if (t === 'WORD_SEARCH' || t === 'CROSSWORD') {
              const base = t === 'WORD_SEARCH' ? '/api/word-search/' : '/api/crossword/';
              const res = await fetch(base + this.activeProject.id + '?level=' + level);
              const json = await res.json();
              // Lepas komponen grid lama dulu agar grid level yang dipilih dimuat ulang
              this.gameData = null;
              await this.$nextTick();
              this.gameData = json.success ? json.data : null;
            } else {
              this.previewQuestions = this.questions.filter(q => (Number(q.level) || 1) === level);
            }
          },

          async previewGame() {
            if (this.activeProject?.type === 'MATERI') {
              const hasManualContent = this.activeProject?.materiType === 'MANUAL' && this.activeProject?.materialSections?.length > 0;
              const hasFileContent = this.activeProject?.materiType !== 'MANUAL' && this.materiContents.length > 0;
              
              if (!hasManualContent && !hasFileContent) {
                alert("Belum ada konten materi untuk di-preview.");
                return;
              }
              this.showPreview = true;
              return;
            }

            // Game: buka di level baru jika sedang menambah level, selain itu Level 1
            const firstNewLevel = (this.activeProject.publishedLevelCount || 0) + 1;
            const startLevel = this.activeProject.status === 'PUBLISHED' && firstNewLevel <= this.previewLevelCount() ? firstNewLevel : 1;
            await this.selectPreviewLevel(startLevel);
            const isGrid = ['WORD_SEARCH', 'CROSSWORD', 'ADVENTURE'].includes(this.activeProject?.gameType);
            if (isGrid ? !this.gameData : this.previewQuestions.length === 0) {
              alert('Belum ada isi game untuk di-preview.');
              return;
            }
            this.currentQuestionIndex = 0;
            this.selectedAnswer = null;
            this.showExplanation = false;
            this.isCorrect = false;
            this.userFTBAnswers = [];
            this.showPreview = true;
          },

          checkAnswerQuiz(opt) {
            if (this.showExplanation) return;
            this.selectedAnswer = opt;
            this.isCorrect = opt === this.previewQuestions[this.currentQuestionIndex].correctAnswer;
            this.showExplanation = true;
          },

          applyTooltips(text) {
             if (!text) return "";
             const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
             let html = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
             const glossary = this.activeProject?.materialGlossary || [];
             
             const sorted = [...glossary].sort((a, b) => b.word.length - a.word.length);
             
             sorted.forEach(g => {
                const regex = new RegExp(\`\\\\b(\${g.word})\\\\b\`, 'gi');
                html = html.replace(regex, (match) => {
                  return \`<span class="relative group cursor-help font-bold text-accent border-b-2 border-dotted border-accent hover:bg-orange-50 transition-colors rounded px-1">\${match}<span class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-primary text-white text-xs font-normal p-3 rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 z-50 leading-relaxed pointer-events-none">\${esc(g.definition)}</span></span>\`;
                });
             });
             return html;
          },

          renderFTB(q) {
            if (!q || !q.fullText) return '';
            // Teks soal di-escape dulu (cegah XSS), lalu kata jawaban diganti kotak isian (pencocokan teks biasa, bukan regex)
            const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
            let text = esc(q.fullText);
            const answers = q.answers || [];
            const sortedAnswers = [...answers].sort((a, b) => b.word.length - a.word.length);
            sortedAnswers.forEach((ans, i) => {
              const word = esc(ans.word);
              if (!word) return;
              const inputHtml = '<input type="text" class="ftb-input border-b-2 border-blue-800 outline-none text-center px-2 text-orange-600 bg-slate-50 rounded-t w-24 mx-1" placeholder="..." onchange="window.updateKetuaFTB(' + i + ', this.value)">';
              let out = '', rest = text, idx;
              while ((idx = rest.toLowerCase().indexOf(word.toLowerCase())) !== -1) {
                out += rest.slice(0, idx) + inputHtml;
                rest = rest.slice(idx + word.length);
              }
              text = out + rest;
            });
            window.updateKetuaFTB = (idx, val) => { this.userFTBAnswers[idx] = val; };
            return text;
          },

          checkAnswerFTB() {
            const q = this.previewQuestions[this.currentQuestionIndex];
            const answers = q.answers || [];
            let allCorrect = true;
            answers.forEach((ans, i) => {
              const userVal = (this.userFTBAnswers[i] || '').trim().toLowerCase();
              if (userVal !== ans.word.trim().toLowerCase()) allCorrect = false;
            });
            this.isCorrect = allCorrect;
            this.showExplanation = true;
          },

          nextQuestion() {
            if (this.currentQuestionIndex < this.previewQuestions.length - 1) {
              this.currentQuestionIndex++;
              this.selectedAnswer = null;
              this.showExplanation = false;
              this.userFTBAnswers = [];
            } else {
              this.showPreview = false;
            }
          },

          prevQuestion() {
            if (this.currentQuestionIndex > 0) {
              this.currentQuestionIndex--;
              this.selectedAnswer = null;
              this.showExplanation = false;
              this.userFTBAnswers = [];
            }
          },

          async submitReview(statusGiven) {
            if (statusGiven === 'REVISI' && !this.feedback) {
              alert("Mohon isi masukan/feedback untuk revisi.");
              return;
            }
            const res = await fetch('/api/projects/' + this.activeProject.id + '/review', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ statusGiven, feedback: this.feedback })
            });
            if (res.ok) window.location.reload();
            else {
              const err = await res.json();
              alert("Gagal submit review: " + (err.error || 'Terjadi kesalahan'));
            }
          }
        }));
      });

      function closeCreateGameModal() {
        document.getElementById('createGameModal').classList.add('hidden');
      }

      window.addEventListener('DOMContentLoaded', () => {
        const form = document.getElementById('createGameForm');
        if (form) {
          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData.entries());
            const projectId = data.id;
            delete data.id;

              const submitData = async (finalData) => {
                const url = projectId ? '/api/projects/' + projectId : '/api/projects';
                const method = projectId ? 'PATCH' : 'POST';
                // Type is handled in form visually via modalType logic, but we need to ensure it's set
                const currentModalType = Alpine.$data(document.querySelector('[x-data="ketuaDashboard()"]')).modalType;
                finalData.type = currentModalType;
                
                const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalData)
              });
              if (res.ok) window.location.reload();
              else {
                const err = await res.json();
                alert('Gagal memproses proyek: ' + (err.error || 'Terjadi kesalahan sistem'));
              }
            };

            const fileInput = document.getElementById('thumbnailFile');
            if (fileInput && fileInput.files.length > 0) {
              const file = fileInput.files[0];
              const reader = new FileReader();
              reader.onload = function(evt) {
                data.thumbnailUrl = evt.target.result;
                delete data.thumbnailFile;
                submitData(data);
              };
              reader.readAsDataURL(file);
            } else {
              delete data.thumbnailFile;
              submitData(data);
            }
          });
        }
      });
      // ===================== END KPI DASHBOARD COMPONENT =====================
    </script>

    <div class="space-y-8" x-data="ketuaDashboard()">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-primary p-4 md:p-6 rounded-xl shadow-lg border-b-4 border-highlight">
        <div class="flex items-center gap-4">
          <img src="/public/assets/Logo-LogosLAB.png" alt="Logos LAB" class="h-12 w-auto object-contain bg-white p-1 rounded shadow-sm" onerror="this.style.display='none'"/>
          <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">Manajemen Proyek Game</h2>
        </div>
        <div class="flex flex-wrap items-center gap-3 md:gap-4">
          <button @click="openCreateModal('GAME')" class="flex-1 md:flex-none bg-accent hover:bg-accent-hover text-white px-4 py-3 md:px-6 rounded-xl text-xs md:text-sm font-bold transition-all transform hover:scale-105 shadow-lg uppercase tracking-widest">
            + TAMBAH PROYEK GAME
          </button>
          <button @click="openCreateModal('MATERI')" class="flex-1 md:flex-none bg-accent hover:bg-accent-hover text-white px-4 py-3 md:px-6 rounded-xl text-xs md:text-sm font-bold transition-all transform hover:scale-105 shadow-lg uppercase tracking-widest">
            + TUGASKAN MATERI
          </button>
        </div>
      </div>

      <!-- List View -->
      <div x-show="!activeProject">
        <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-5 gap-4">
          <div>
            <h2 class="text-base md:text-lg font-semibold text-primary uppercase tracking-wider flex items-center gap-2">
              <span class="h-5 w-1.5 bg-highlight rounded-full"></span>
              Proyek Yang Sedang Dikerjakan
            </h2>
            <p class="text-xs md:text-sm text-slate-400 font-medium mt-1">Daftar seluruh proyek produksi dalam sistem</p>
          </div>
        </div>

        <!-- Tab Panel -->
        <div class="rounded-2xl overflow-hidden shadow-lg border border-slate-200 mb-0">

          <!-- Dynamic Filter -->
          <div class="flex flex-wrap items-center gap-3 w-full p-4 bg-slate-50/80 border-b border-slate-200">
            <div class="flex flex-col gap-1 w-48 shrink-0">
              <label class="text-[10px] font-black text-slate-500 uppercase tracking-widest">Kriteria Filter</label>
              <select x-model="filterKey" @change="filterValue=''; filterStart=''; filterEnd=''" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                <option value="">-- Pilih Kriteria --</option>
                <option value="title_game">Judul Game/Materi</option>
                <option value="type_game">Jenis</option>
                <option value="status">Status</option>
                <option value="deadline">Tanggal Deadline</option>
              </select>
            </div>
            <div class="flex flex-col gap-1 flex-1 min-w-[200px]">
              <label class="text-[10px] font-black text-slate-500 uppercase tracking-widest">Nilai Filter</label>
              
              <template x-if="filterKey === 'title_game'">
                <input type="text" x-model="filterValue" placeholder="Ketik pencarian..." class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
              </template>

              <template x-if="filterKey === 'type_game'">
                <select x-model="filterValue" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                  <option value="">-- Pilih Jenis --</option>
                  <option value="QUIZ">QUIZ</option>
                  <option value="FILL_THE_BLANK">FILL THE BLANK</option>
                  <option value="WORD_SEARCH">WORD SEARCH</option>
                  <option value="CROSSWORD">CROSSWORD</option>
                  <option value="ADVENTURE">ADVENTURE</option>
                  <option value="TEKS">TEKS (MATERI)</option>
                  <option value="VIDEO">VIDEO (MATERI)</option>
                  <option value="MANUAL">MANUAL (MATERI)</option>
                </select>
              </template>

              <template x-if="filterKey === 'status'">
                <select x-model="filterValue" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                  <option value="">-- Pilih Status --</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="REVIEW_PAKAR">REVIEW PAKAR</option>
                  <option value="REVISI_PAKAR">REVISI PAKAR</option>
                  <option value="ACCEPTED_PAKAR">ACCEPTED PAKAR</option>
                  <option value="REVIEW_KETUA">REVIEW KETUA</option>
                  <option value="REVISI_KETUA">REVISI KETUA</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="UNPUBLISHED">UNPUBLISHED</option>
                </select>
              </template>

              <template x-if="filterKey === 'deadline'">
                <div class="flex gap-2">
                  <input type="date" x-model="filterStart" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                  <span class="self-center font-bold text-slate-400">-</span>
                  <input type="date" x-model="filterEnd" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                </div>
              </template>

              <template x-if="!filterKey">
                <div class="w-full border-2 border-slate-200 border-dashed rounded-lg py-2 px-3 text-sm text-slate-400 italic bg-white text-center shadow-sm">Pilih kriteria terlebih dahulu</div>
              </template>
            </div>
            
            <div class="flex gap-2 ml-auto shrink-0 self-end">
              <button @click="applyFilter()" class="bg-primary text-highlight py-2.5 px-4 text-sm font-semibold rounded-lg shadow-md hover:bg-primary-dark transition-all uppercase tracking-widest flex items-center gap-2">
                TERAPKAN
              </button>
              <button @click="resetFilter()" class="bg-slate-200 text-slate-700 py-2.5 px-4 text-sm font-semibold rounded-lg shadow-sm hover:bg-slate-300 transition-all uppercase tracking-widest">
                RESET
              </button>
            </div>
          </div>

          <!-- Active Projects Table -->
          <p class="md:hidden bg-white px-4 pt-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Geser tabel ke samping <i class="bi bi-arrow-right"></i></p>
          <div class="overflow-x-auto bg-white">
          <table class="w-full text-left">
            <thead class="bg-slate-50">
              <tr class="text-slate-400 text-xs md:text-sm font-medium uppercase tracking-wider">
                <th class="px-6 py-4 font-black">Judul Game/Materi</th>
                <th class="px-6 py-4 font-black">Jenis</th>
                <th class="px-6 py-4 font-black">Deadline</th>
                <th class="px-6 py-4 font-black">PIC Pakar</th>
                <th class="px-6 py-4 font-black">Status</th>
                <th class="px-6 py-4 font-black text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="text-slate-600 divide-y divide-slate-50">
              <template x-for="p in filteredActiveProjects()" :key="p.id">
                <tr class="hover:bg-blue-50/40 transition-all group">
                  <td class="px-6 py-5">
                    <div class="font-semibold text-slate-800 text-base md:text-lg leading-tight group-hover:text-primary transition-colors" x-text="p.title"></div>
                    <div class="text-[10px] text-slate-400 font-bold mt-0.5" x-text="'#G' + p.id"></div>
                  </td>
                  <td class="px-6 py-5">
                    <span class="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-lg font-black uppercase border border-slate-200" x-text="p.type === 'MATERI' ? p.materiType : (p.gameType || '-')"></span>
                  </td>
                  <td class="px-6 py-5">
                    <span :class="new Date(p.deadline) < new Date() ? 'text-red-600 font-black' : 'text-slate-700 font-bold'" x-text="p.deadline ? new Date(p.deadline).toLocaleDateString('id-ID', {day:'2-digit', month:'short', year:'numeric'}) : '-'"></span>
                  </td>
                  <td class="px-6 py-5">
                    <span class="text-sm md:text-base font-medium text-slate-700" x-text="p.idPakar ? getUserName(p.idPakar) : 'Belum Ditentukan'"></span>
                  </td>
                  <td class="px-6 py-5">
                    <span class="inline-block whitespace-nowrap px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter"
                      :class="{
                        'bg-slate-100 text-slate-600 border border-slate-200': workflowStatus(p) === 'DRAFT',
                        'bg-blue-100 text-blue-800 border border-blue-200': workflowStatus(p) === 'REVIEW_PAKAR' || workflowStatus(p) === 'REVIEW_KETUA',
                        'bg-orange-100 text-accent-hover border border-orange-200': workflowStatus(p) === 'REVISI_PAKAR' || workflowStatus(p) === 'REVISI_KETUA',
                        'bg-highlight text-primary border border-highlight': workflowStatus(p) === 'ACCEPTED_PAKAR',
                        'bg-green-100 text-green-800 border border-green-200': workflowStatus(p) === 'PUBLISHED',
                        'bg-red-100 text-red-800 border border-red-200': workflowStatus(p) === 'UNPUBLISHED',
                      }"
                      x-text="statusLabel(p)">
                    </span>
                  </td>
                  <td class="px-6 py-5 align-middle">
                    <div class="flex items-center justify-end gap-2">
                      <!-- Info proyek hanya bisa diubah saat DRAFT (sama dengan aturan server) -->
                      <template x-if="p.status === 'DRAFT'">
                        <button @click="editProject(p)" class="bg-blue-500 text-white px-3 py-2 rounded-lg text-xs hover:bg-blue-600 transition-all shadow-md font-bold">Edit</button>
                      </template>
                      <template x-if="p.status === 'PUBLISHED'">
                        <button @click="unpublishProject(p)" title="Tarik dari publikasi dan kembalikan menjadi Draf" class="bg-white border border-accent text-accent px-3 py-2 rounded-lg text-xs hover:bg-orange-50 transition-all shadow-sm font-bold whitespace-nowrap"><i class="bi bi-arrow-down-circle"></i> Tarik</button>
                      </template>
                      <button @click="deleteProject(p.id)" class="bg-red-500 text-white px-3 py-2 rounded-lg text-xs hover:bg-red-600 transition-all shadow-md font-bold">Hapus</button>
                      <button @click="$dispatch('open-chat-drawer', { projectId: p.id, contextType: 'GENERAL', contextTargetId: null, targetName: p.title, userRole: window.USER_ROLE })" title="Diskusi Proyek" class="bg-indigo-100 text-indigo-700 border border-indigo-200 px-3 py-2 rounded-xl text-xs font-black hover:bg-indigo-200 shadow-sm transition-all uppercase tracking-widest flex items-center justify-center shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clip-rule="evenodd" /></svg>
                      </button>
                      <button @click="openProject(p.id)" class="bg-primary text-white px-4 py-2 rounded-lg text-xs font-black hover:bg-primary-dark shadow-md transition-all uppercase tracking-widest">DETAIL</button>
                    </div>
                  </td>
                </tr>
              </template>
              <template x-if="filteredActiveProjects().length === 0">
                <tr><td colspan="6" class="text-center py-16 text-slate-400 italic font-bold">
                  <div class="text-4xl mb-3 opacity-30">📭</div>
                  <div class="text-xs uppercase tracking-widest">Tidak ada proyek ditemukan.</div>
                </td></tr>
              </template>
            </tbody>
          </table>
          </div><!-- /overflow-x-auto -->
        </div><!-- /tab-panel -->
      </div><!-- /list view -->


      <!-- Detail View -->
      <div x-show="activeProject" style="display: none;" class="space-y-6">
        <button @click="closeProject()" class="text-slate-500 hover:text-slate-800 mb-4 flex items-center gap-2 font-bold transition-colors">
          ← Kembali ke Dashboard
        </button>

        ${ProjectHeader()}

        <div class="bg-white p-8 border-2 border-slate-100 rounded-2xl shadow-xl">
          <h4 class="font-black text-primary uppercase tracking-widest text-sm mb-6 flex items-center gap-2">
            <span class="h-3 w-3 bg-accent rounded-full animate-pulse"></span>
            Persetujuan Produksi
          </h4>
          <textarea x-model="feedback" class="w-full border-2 border-slate-100 rounded-xl p-4 h-40 focus:border-primary outline-none font-medium transition-all mb-6" placeholder="Tuliskan catatan atau instruksi pengerjaan..."></textarea>
          <div class="flex gap-4">
            <button @click="submitReview('REVISI')" class="flex-1 bg-white border-4 border-accent text-accent px-6 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-orange-50 transition-all shadow-lg">MINTA REVISI</button>
            <button @click="submitReview('ACCEPT')" class="flex-1 bg-primary text-highlight px-6 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-primary-dark transition-all shadow-lg">SETUJUI &amp; PUBLISH</button>
          </div>
        </div>
      </div>

      <!-- Preview Modal -->
      <div x-show="showPreview" style="display:none;" class="fixed inset-0 bg-black/80 flex items-center justify-center z-[100] backdrop-blur-sm">
        <div class="bg-white rounded-3xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden relative shadow-2xl border-4 border-primary">
          <button @click="showPreview = false" class="absolute top-6 right-6 text-slate-400 hover:text-red-500 z-10 text-3xl font-black">&times;</button>
          <div class="bg-primary p-6 text-white font-black text-center uppercase tracking-widest border-b-4 border-highlight">
            <span x-text="activeProject?.type === 'MATERI' ? 'PREVIEW MATERI: ' : 'SIMULASI GAME: '"></span> <span x-text="activeProject?.title" class="text-highlight"></span>
          </div>
          <div x-show="activeProject?.type === 'GAME' && previewLevelCount() > 1" class="flex flex-wrap items-center justify-center gap-2 bg-slate-100 px-4 py-3 border-b border-slate-200">
            <span class="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-1">Level</span>
            <template x-for="l in previewLevelCount()" :key="l">
              <button type="button" @click="selectPreviewLevel(l)" class="px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all" :class="previewLevel === l ? 'bg-primary text-highlight' : 'bg-white text-slate-600 border-2 border-slate-200 hover:border-primary'">
                <span x-text="'Level ' + l"></span>
                <span x-show="isNewPreviewLevel(l)" class="ml-1 bg-accent text-white px-1.5 py-0.5 rounded text-[9px]">Baru</span>
              </button>
            </template>
          </div>
          <div class="p-8 flex-1 overflow-y-auto bg-slate-50 flex items-center justify-center">
            
            <!-- MATERI PREVIEW -->
            <template x-if="activeProject?.type === 'MATERI'">
              <div class="w-full flex flex-col items-center gap-8">
                <template x-if="activeProject?.materiType === 'MANUAL'">
                  <div class="w-full max-w-4xl flex flex-col gap-6">
                    <div class="flex justify-end w-full">
                       <button @click="speakAllSections()" class="bg-primary hover:bg-primary-dark text-white px-6 py-2 rounded-full font-black text-xs uppercase tracking-widest shadow-md flex items-center gap-2">
                         <template x-if="isReading"><span>Jeda / Berhenti Baca Semua</span></template>
                         <template x-if="!isReading"><span>🔊 Bacakan Semua Kartu</span></template>
                       </button>
                    </div>
                    <style>
                      .flip-out { transform: rotateY(90deg); opacity: 0; }
                      .flip-in { transform: rotateY(0deg); opacity: 1; }
                      .flip-start { transform: rotateY(-90deg); opacity: 0; }
                    </style>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 w-full" style="perspective: 1200px;">
                      <template x-for="(section, idx) in activeProject?.materialSections || []" :key="idx">
                        <div x-data="{ flipped: false }" class="w-full relative min-h-[350px]">
                        
                        <!-- Front of Flashcard -->
                        <div x-show="!flipped" 
                             x-transition:leave="transition-all duration-300 ease-in"
                             x-transition:leave-start="flip-in"
                             x-transition:leave-end="flip-out"
                             @click="if(idx <= unlockedIdx) { flipped = true; if(idx === unlockedIdx) unlockedIdx++; }"
                             class="absolute inset-0 w-full h-full bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col items-center justify-center p-10 md:p-16 bg-gradient-to-br from-primary to-blue-900 text-white"
                             :class="idx > unlockedIdx ? 'opacity-60 cursor-not-allowed grayscale' : 'cursor-pointer hover:shadow-2xl hover:scale-[1.02] transition-transform'">
                           
                           <!-- Locked Overlay -->
                           <div x-show="idx > unlockedIdx" class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex flex-col items-center justify-center z-20 transition-all">
                              <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 text-highlight mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                              <span class="bg-primary text-white px-4 py-2 rounded-full font-bold text-sm shadow-xl border border-highlight/30">Buka kartu sebelumnya terlebih dahulu</span>
                           </div>

                           <div class="relative z-10 text-center w-full flex flex-col items-center h-full justify-center">
                             <span class="inline-block bg-accent text-white px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest mb-4 shadow-md" x-text="'KARTU MATERI ' + (idx + 1)"></span>
                             <h2 class="text-2xl md:text-4xl font-black text-center tracking-tight leading-tight" x-text="section.subTitle || 'Sub-Bab ' + (idx + 1)"></h2>
                             <button x-show="idx <= unlockedIdx" class="mt-8 flex items-center justify-center gap-2 text-highlight text-sm font-bold animate-bounce bg-white/10 px-6 py-3 rounded-full backdrop-blur-sm border border-white/20 hover:bg-white/20 transition-colors">
                               <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" /></svg>
                               Buka Kartu
                             </button>
                           </div>
                        </div>
                        
                        <!-- Back of Flashcard -->
                        <div x-show="flipped" style="display: none;" 
                             x-transition:enter="transition-all duration-300 ease-out delay-300"
                             x-transition:enter-start="flip-start"
                             x-transition:enter-end="flip-in"
                             class="w-full h-full flex flex-col bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
                          <div class="bg-primary text-white px-6 py-4 flex justify-between items-center min-h-[140px] border-b-4 border-highlight gap-4">
                            <div class="flex items-center gap-3 flex-1">
                              <button @click="flipped = false" class="shrink-0 bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors" title="Tutup Kartu">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                              </button>
                              <h2 class="text-xl md:text-2xl font-bold leading-tight" x-text="section.subTitle || 'Sub-Bab ' + (idx + 1)"></h2>
                            </div>
                            <!-- Speaker Button -->
                            <button @click="speakSection(idx)" class="shrink-0 bg-accent hover:bg-accent-hover px-4 py-2 rounded-full transition-colors flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest shadow-md">
                              <template x-if="speakingIdx === idx && !isPaused">
                                 <div class="flex items-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> Jeda</div>
                              </template>
                              <template x-if="speakingIdx === idx && isPaused">
                                 <div class="flex items-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /></svg> Lanjut</div>
                              </template>
                              <template x-if="speakingIdx !== idx">
                                 <div class="flex items-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5 19h4.586a2 2 0 001.414-.586l4.828-4.828A2 2 0 0016 12.172V7.828a2 2 0 00-.586-1.414l-4.828-4.828A2 2 0 009.172 1H5a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg> Dengar</div>
                              </template>
                            </button>
                          </div>
                          <div class="p-6 md:p-10 flex-1 text-slate-700 leading-relaxed text-sm md:text-base font-medium max-w-2xl mx-auto" style="white-space: pre-wrap;" x-html="applyTooltips(section.content)"></div>
                        </div>
                      </div>
                    </template>
                    </div>
                  </div>
                </template>
                <template x-if="activeProject?.materiType !== 'MANUAL'">
                  <div class="w-full flex flex-col items-center gap-8">
                    <template x-for="content in materiContents">
                      <div class="w-full max-w-4xl bg-white shadow-xl rounded-2xl overflow-hidden border border-slate-200">
                        <template x-if="content.contentType === 'IMAGE'">
                          <img :src="content.fileUrl" class="w-full h-auto object-contain" />
                        </template>
                        <template x-if="content.contentType === 'PDF' || content.contentType === 'PPT'">
                          <iframe :src="content.fileUrl" class="w-full h-[70vh] border-0"></iframe>
                        </template>
                        <template x-if="content.contentType === 'VIDEO'">
                          <video :src="content.fileUrl" controls class="w-full h-auto max-h-[70vh] bg-black"></video>
                        </template>
                        <template x-if="content.contentType === 'EMBED_URL'">
                          <iframe :src="content.fileUrl" class="w-full h-[500px] border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
                        </template>
                      </div>
                    </template>
                  </div>
                </template>
              </div>
            </template>

            <!-- GAME PREVIEW -->
            <div x-show="activeProject?.type === 'GAME'" class="text-center w-full max-w-2xl space-y-6" :class="activeProject?.gameType === 'ADVENTURE' ? 'self-start' : ''">
              <template x-if="activeProject?.gameType === 'WORD_SEARCH' && gameData">
                <div class="w-full">
                  ${WordSearchGame({ projectVar: 'activeProject', gameDataVar: 'gameData' })}
                </div>
              </template>
              <template x-if="activeProject?.gameType === 'ADVENTURE' && gameData">
                <div class="w-full">
                  ${AdventurePreview({})}
                </div>
              </template>
              <template x-if="activeProject?.gameType === 'CROSSWORD' && gameData">
                <div class="w-full">
                  ${CrosswordGame({ projectVar: 'activeProject', gameDataVar: 'gameData', isReadOnly: 'true' })}
                </div>
              </template>
              <template x-if="activeProject?.gameType !== 'WORD_SEARCH' && activeProject?.gameType !== 'CROSSWORD' && activeProject?.gameType !== 'ADVENTURE'">
                <div>
                  <div class="inline-block bg-primary text-highlight px-4 py-1 rounded-full text-[10px] font-black mb-4 uppercase tracking-widest" x-text="'PERTANYAAN ' + (currentQuestionIndex + 1) + ' / ' + previewQuestions.length"></div>
                  <template x-if="activeProject?.gameType === 'QUIZ'">
                    <div>
                      <h3 class="text-2xl font-black text-primary mb-8 leading-relaxed" x-text="previewQuestions[currentQuestionIndex]?.question"></h3>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <template x-for="opt in ['A','B','C','D']">
                          <button @click="checkAnswerQuiz(opt)"
                            :class="{
                              'border-yellow-400 bg-yellow-50': selectedAnswer === opt && !showExplanation,
                              'border-green-500 bg-green-50': showExplanation && opt === previewQuestions[currentQuestionIndex]?.correctAnswer,
                              'border-red-500 bg-red-50': showExplanation && selectedAnswer === opt && opt !== previewQuestions[currentQuestionIndex]?.correctAnswer,
                              'border-slate-100 bg-white hover:border-yellow-300': !showExplanation && selectedAnswer !== opt
                            }"
                            class="border-4 p-5 rounded-2xl text-primary font-black transition-all text-left flex items-center gap-3"
                            :disabled="showExplanation">
                            <span class="h-8 w-8 rounded-lg flex items-center justify-center font-black bg-slate-100 shrink-0" x-text="opt"></span>
                            <span x-text="previewQuestions[currentQuestionIndex]?.['option' + opt]"></span>
                          </button>
                        </template>
                      </div>
                    </div>
                  </template>
                  <template x-if="activeProject?.gameType === 'FILL_THE_BLANK'">
                    <div>
                      <div class="text-xl font-bold text-primary mb-8 leading-relaxed bg-white p-6 rounded-2xl shadow-inner border-2 border-slate-100" x-html="renderFTB(previewQuestions[currentQuestionIndex])"></div>
                      <button @click="checkAnswerFTB()" x-show="!showExplanation" class="bg-accent text-white px-8 py-3 rounded-xl font-black uppercase tracking-widest">PERIKSA JAWABAN</button>
                    </div>
                  </template>
                  <div x-show="showExplanation" class="mt-6 p-5 rounded-2xl border-2 border-dashed text-left" :class="isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'">
                    <p class="font-black text-sm uppercase" :class="isCorrect ? 'text-green-700' : 'text-red-700'" x-text="isCorrect ? 'Benar!' : 'Belum Tepat!'"></p>
                    <p class="text-sm text-slate-600 mt-1 italic" x-text="previewQuestions[currentQuestionIndex]?.explanation"></p>
                  </div>
                  <div class="flex gap-4 mt-6 justify-center">
                    <button @click="prevQuestion()" x-show="currentQuestionIndex > 0" class="bg-slate-100 text-slate-700 px-6 py-2 rounded-xl font-black">← Prev</button>
                    <button @click="nextQuestion()" x-show="showExplanation" class="bg-primary text-white px-6 py-2 rounded-xl font-black" x-text="currentQuestionIndex < previewQuestions.length - 1 ? 'Berikutnya →' : 'Selesai'"></button>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>
      </div>

      <!-- Create/Edit Modal -->
      <div id="createGameModal" class="fixed inset-0 bg-primary/40 backdrop-blur-sm hidden flex items-center justify-center z-[150] p-4">
        <div class="bg-white rounded-[2rem] w-full max-w-xl max-h-[90vh] shadow-2xl border-4 border-primary flex flex-col overflow-hidden">
          <div class="bg-primary p-6 text-white flex justify-between items-center border-b-4 border-highlight">
            <h3 class="font-black uppercase tracking-widest" x-text="(editMode ? 'Edit Proyek' : 'Penugasan Proyek Baru') + (modalType === 'MATERI' ? ' (Materi)' : ' (Game)')"></h3>
            <button onclick="closeCreateGameModal()" class="text-white/50 hover:text-white text-2xl">&times;</button>
          </div>
          <div class="overflow-y-auto flex-1 p-8">
            <form id="createGameForm" class="space-y-5">
              <input type="hidden" name="id" :value="editProjectData?.id">
              <div>
                <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2" x-text="modalType === 'MATERI' ? 'Judul Materi' : 'Judul Permainan'"></label>
                <input type="text" name="title" :value="editProjectData?.title" required class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold text-slate-700">
              </div>
              <div>
                <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2" x-text="modalType === 'MATERI' ? 'Deskripsi Materi' : 'Deskripsi Game'"></label>
                <textarea name="description" :value="editProjectData?.description" class="w-full border-2 border-slate-100 rounded-xl p-4 h-24 focus:border-primary outline-none font-medium text-slate-600 resize-none"></textarea>
              </div>
              <div>
                <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Instruksi</label>
                <textarea name="instructions" :value="editProjectData?.instructions" class="w-full border-2 border-slate-100 rounded-xl p-4 h-28 focus:border-primary outline-none font-medium text-slate-600 resize-none"></textarea>
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div x-show="modalType === 'GAME'">
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Jenis Game</label>
                  <select name="gameType" :value="editProjectData?.gameType" :required="modalType === 'GAME'" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                    <option value="QUIZ">Quiz</option>
                    <option value="FILL_THE_BLANK">Fill The Blank</option>
                    <option value="WORD_SEARCH">Word Search</option>
                    <option value="CROSSWORD">Crossword</option>
                    <option value="ADVENTURE">Adventure Studi Kasus</option>
                  </select>
                </div>
                <div x-show="modalType === 'GAME'">
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Nilai Minimal Lulus Level (%)</label>
                  <input type="number" name="passPercentage" min="1" max="100" step="1" value="70" :value="editProjectData?.passPercentage ?? 70" :required="modalType === 'GAME'" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold text-slate-700">
                  <p class="text-[10px] text-slate-400 mt-1">Pemain harus mencapai nilai ini untuk membuka level berikutnya.</p>
                </div>
                <div x-show="modalType === 'MATERI'">
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Jenis Materi</label>
                  <select name="materiType" :value="editProjectData?.materiType" :required="modalType === 'MATERI'" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                    <option value="TEKS">Teks (PDF/PPT/Gambar)</option>
                    <option value="VIDEO">Video</option>
                    <option value="MANUAL">Materi Teks Manual (Sub-Bab + Glosarium)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Klasifikasi Minat</label>
                  <div class="flex flex-wrap gap-2 mb-2">
                    <template x-for="cat in selectedCategories" :key="cat">
                      <span class="bg-primary text-white px-3 py-1 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 shadow-sm border border-highlight/30">
                        <span x-text="cat"></span>
                        <button type="button" @click="removeCategory(cat)" class="hover:text-highlight transition-colors focus:outline-none text-sm">&times;</button>
                      </span>
                    </template>
                  </div>
                  <select @change="addCategory($event.target.value); $event.target.value=''" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white text-slate-700">
                    <option value="">+ Tambah Minat...</option>
                    <template x-for="avail in availableCategories" :key="avail">
                      <option :value="avail" x-text="avail" x-show="!selectedCategories.includes(avail)"></option>
                    </template>
                  </select>
                  <input type="hidden" name="category" :value="selectedCategories.join(',')">
                </div>
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2" x-text="modalType === 'MATERI' ? 'PIC Pembuat Konten' : 'Pembuat Game'"></label>
                  <select name="idPembuat" :value="editProjectData?.idPembuat" required class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                    <option value="">Pilih PIC</option>
                    <template x-if="modalType === 'GAME'">
                      <optgroup label="Pembuat Game">${pembuatOptions}</optgroup>
                    </template>
                    <template x-if="modalType === 'MATERI'">
                      <optgroup label="Pembuat Materi">${pembuatMateriOptions}</optgroup>
                    </template>
                  </select>
                </div>
                <div>
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">PIC Pakar</label>
                  <select name="idPakar" :value="editProjectData?.idPakar" required class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                    <option value="">Pilih Pakar (wajib)</option>
                    ${pakarOptions}
                  </select>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Deadline</label>
                  <input type="date" name="deadline" :value="editProjectData?.deadline ? new Date(editProjectData.deadline).toISOString().split('T')[0] : ''" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold text-slate-700">
                </div>
                <div>
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Thumbnail (Opsional)</label>
                  <input type="file" id="thumbnailFile" name="thumbnailFile" accept="image/*" class="w-full border-2 border-slate-100 rounded-xl p-3 focus:border-primary outline-none font-bold text-slate-700 bg-white cursor-pointer file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-primary file:text-highlight hover:file:bg-primary-dark">
                </div>
              </div>
              <button type="submit" class="w-full bg-primary text-highlight py-4 rounded-xl font-black uppercase tracking-widest shadow-xl hover:bg-primary-dark transition-all">
                <span x-text="editMode ? 'SIMPAN PERUBAHAN' : 'TUGASKAN PROYEK'"></span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
    ${WordSearchEditorScript()}
    ${WordSearchGameScript()}
    ${CrosswordGameScript()}
    ${AdventurePreviewScript()}
  `;
};
