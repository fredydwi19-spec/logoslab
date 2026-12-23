import { projects, questionBank } from "../../db/schema";
import { WordSearchEditor, WordSearchEditorScript } from "./WordSearchEditor";
import { WordSearchGame, WordSearchGameScript } from "./WordSearchGame";
import { CrosswordEditor, CrosswordEditorScript } from "./CrosswordEditor";
import { CrosswordGame, CrosswordGameScript } from "./CrosswordGame";
import { ProjectHeader } from "./ProjectHeader";
import { TempatPaketScript, LencanaTempat } from "./TempatPaket";
import { PaginasiBar } from "./Paginasi";
import { PedomanSoalPanel, PedomanSoalScript } from "./PedomanSoalPanel";
import { tombolPanduan } from "./PanduanTim";

export const PembuatGameDashboard = ({ myProjects, publishedProjects, allUsers, analytics, acaraHtml = "" }: { myProjects: any[], publishedProjects: any[], allUsers: any[], analytics?: any, acaraHtml?: string }) => {
  const myProjectsJson = JSON.stringify(myProjects).replace(/</g, '\\u003c');
  const publishedProjectsJson = JSON.stringify(publishedProjects).replace(/</g, '\\u003c');
  const allUsersJson = JSON.stringify(allUsers).replace(/</g, '\\u003c');
  const analyticsJson = analytics ? JSON.stringify(analytics).replace(/</g, '\\u003c') : 'null';

  return `
    ${TempatPaketScript()}
    <script id="pembuatProjectsData" type="application/json">${myProjectsJson}</script>
    <script id="pembuatPublishedData" type="application/json">${publishedProjectsJson}</script>
    <script id="pembuatUsersData" type="application/json">${allUsersJson}</script>
    <script id="pembuatAnalyticsData" type="application/json">${analyticsJson}</script>
    <script>
      document.addEventListener('alpine:init', () => {
        // Menulis Bersama (Studio Paket tahap 2): logika penggabungan di public/js/sunting-bersama.js
        let SB = null;
        const muatSB = async () => (SB ||= await import('/public/js/sunting-bersama.js?v=1'));
        const kunciBaru = () => 'baru-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
        Alpine.data('pembuatDashboard', () => ({
            analytics: JSON.parse(document.getElementById('pembuatAnalyticsData').textContent),
            activeProject: null,
            questions: [],
            gameData: null,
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
            saveTimeout: null,
            // Menulis Bersama: soal terakhir tersimpan (id -> jejak isi), soal yang dihapus tapi belum terkirim, versi isi paket,
            // siapa yang hadir di editor, dan soal yang sedang kamu tulis
            tersinkron: {},
            terhapusIds: [],
            versiIsi: 0,
            hadir: [],
            sayaId: null,
            fokusId: null,
            sedangSimpan: false,
            simpanLagi: false,
            pesanBersama: '',
            hadirTimer: null,
            saveError: '', // pesan dari server bila soal gagal disimpan (soal lama tetap utuh)
            stagingSkipped: [], // baris CSV yang dilewati saat impor: [{ baris, alasan }]
            stagingQuestions: [],
            activeLevel: 1,
            levelCount: 1,
            menuTab: new URLSearchParams(window.location.search).get('tab') || 'dashboard',
            viewMode: new URLSearchParams(window.location.search).get('view') === 'all' ? 'all' : 'active',
            myProjects: JSON.parse(document.getElementById('pembuatProjectsData').textContent || '[]'),
            publishedProjects: JSON.parse(document.getElementById('pembuatPublishedData').textContent || '[]'),
            allUsers: JSON.parse(document.getElementById('pembuatUsersData').textContent || '[]'),
            activeTab: 'DRAFT',
            searchActive: '',
            searchPublished: '',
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
              if (!this.appliedFilter.key) {
                // If no filter is applied, we can still use searchActive if we want
                if (this.searchActive) {
                  return list.filter(p => p.title.toLowerCase().includes(this.searchActive.toLowerCase()));
                }
                return list;
              }
              return list.filter(p => {
                const { key, value, start, end } = this.appliedFilter;
                
                // Still allow searchActive
                if (this.searchActive && !p.title.toLowerCase().includes(this.searchActive.toLowerCase())) {
                  return false;
                }
                
                if (key === 'title_game') {
                  if (!value) return false;
                  return p.title?.toLowerCase().includes(value.toLowerCase());
                }
                if (key === 'type_game') {
                  if (!value) return false;
                  return p.gameType === value;
                }
                if (key === 'status') {
                  if (!value) return false;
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
              if (p.status === 'PUBLISHED' && p.levelReviewStatus) return 'Terbit · Level baru: ' + labelStatus(p.levelReviewStatus);
              return labelStatus(p.status);
            },

            getUserName(id) {
              const u = this.allUsers.find(u => u.id === id);
              return u ? u.name : '-';
            },

            filteredActiveProjects() {
              return this.applyDynamicFilter(this.myProjects);
            },

            filteredPublishedProjects() {
              return this.publishedProjects.filter(p =>
                !this.searchPublished || p.title.toLowerCase().includes(this.searchPublished.toLowerCase())
              );
            },

            async openProject(id) {
              try {
                const res = await fetch('/api/projects/' + id);
                const json = await res.json();
                if (json.success) {
                  const sameProject = this.activeProject?.id === json.data.id;
                  this.activeProject = json.data;
                  this.questions = json.data.questions || [];
                  this.mulaiBersama();
                  if (!sameProject) { this.levelCount = 1; this.activeLevel = 1; }
                  this.syncLevels();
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
                  }
                  this.checkLocalRecovery(id);
                  this.updateSaveIndicator('SYNCHRONIZED', 'bg-green-100 text-green-800');
                } else {
                  alert('Gagal memuat proyek: ' + (json.error || 'Terjadi kesalahan'));
                }
              } catch (err) {
                console.error('openProject error:', err);
                alert('Gagal terhubung ke server.');
              }
            },

            closeProject() {
              this.hentikanBersama();
              this.activeProject = null;
              this.questions = [];
              this.stagingQuestions = [];
              this.showAuditLog = false;
              this.showPreview = false;
            },

            isReadOnly() {
              if (!this.activeProject) return true;
              return !["DRAFT", "REVISI_PAKAR", "REVISI_KETUA"].includes(this.workflowStatus(this.activeProject));
            },

            // Level yang sudah terbit tidak bisa diubah (terbit bertahap)
            isLevelLocked(level) {
              return this.activeProject?.status === 'PUBLISHED' && level <= (this.activeProject.publishedLevelCount || 0);
            },

            isQuestionLocked(q) {
              return this.isReadOnly() || this.isLevelLocked(this.levelOf(q)) || !!this.dipegangOleh(q);
            },

            // ---------- Menulis Bersama (Studio Paket tahap 2) ----------
            sebagaiRekan() { return this.activeProject?.peranSunting === 'REKAN'; },
            pakaiSoalPerButir() { return ['QUIZ', 'FILL_THE_BLANK'].includes(this.activeProject?.gameType); },
            pastikanKunci() { for (const q of this.questions) if (!q._kunci) q._kunci = q.id ? 'id-' + q.id : kunciBaru(); },
            async mulaiBersama() {
              this.hentikanBersama();
              this.terhapusIds = []; this.hadir = []; this.fokusId = null; this.pesanBersama = ''; this.versiIsi = 0;
              this.pastikanKunci();
              if (this.pakaiSoalPerButir()) {
                const sb = await muatSB();
                this.tersinkron = Object.fromEntries(this.questions.filter(q => q.id).map(q => [q.id, sb.jejak(this.activeProject.gameType, q)]));
              }
              if (!this.activeProject?.peranSunting) return;
              this.kabarHadir(true);
              this.hadirTimer = setInterval(() => this.kabarHadir(), 3000);
            },
            hentikanBersama() {
              clearInterval(this.hadirTimer); this.hadirTimer = null;
              if (this.activeProject?.peranSunting) navigator.sendBeacon?.('/api/sunting/' + this.activeProject.id + '/keluar');
            },
            orangLain() { return this.hadir.filter(h => h.id !== this.sayaId); },
            // Nama orang lain yang sedang menulis soal ini (yang lebih dulu memegang soal menang)
            dipegangOleh(q) {
              if (!q || !q.id || !this.hadir.length) return null;
              const saya = this.hadir.find(h => h.id === this.sayaId);
              const lain = this.hadir.find(h => h.id !== this.sayaId && h.fokus === q.id);
              if (!lain) return null;
              if (saya && saya.fokus === q.id && saya.sejak <= lain.sejak) return null;
              return lain.name;
            },
            nomorSoal(id) { const i = this.questions.findIndex(q => q.id === id); return i < 0 ? null : i + 1; },
            fokusSoal(q) {
              clearTimeout(this.lepasTimer);
              if (!q.id || this.fokusId === q.id || this.isQuestionLocked(q)) return;
              this.fokusId = q.id;
              this.kabarHadir(true);
            },
            lepasFokus() {
              clearTimeout(this.lepasTimer);
              this.lepasTimer = setTimeout(async () => {
                if (!this.fokusId) return;
                // Simpan dulu sebelum melepas soal, supaya tulisanmu tidak ditolak bila orang lain langsung memegangnya
                clearTimeout(this.saveTimeout);
                await this.simpanSekarang();
                this.fokusId = null;
                this.kabarHadir(true);
              }, 400);
            },
            async kabarHadir(paksa) {
              const p = this.activeProject;
              if (!p || !p.peranSunting) return;
              // Tab yang tidak sedang dilihat tetap mengabari, tetapi tiap 9 detik saja (kehadiran hilang setelah 10 detik)
              this.hadirKe = (this.hadirKe || 0) + 1;
              if (document.hidden && !this.fokusId && !paksa && this.hadirKe % 3) return;
              try {
                const res = await fetch('/api/sunting/' + p.id + '/hadir', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fokus: this.fokusId, versi: this.versiIsi }) });
                if (!res.ok || this.activeProject?.id !== p.id) return;
                const json = await res.json();
                this.hadir = json.hadir || []; this.sayaId = json.saya;
                if (json.soal && this.pakaiSoalPerButir() && !this.sedangSimpan) {
                  const sb = await muatSB();
                  const sebelum = this.questions.map(q => q.id + ':' + sb.jejak(p.gameType, q)).join('|');
                  const g = sb.gabungSoal(p.gameType, this.questions, json.soal, this.tersinkron, new Set(this.terhapusIds));
                  this.questions = g.soal; this.tersinkron = g.tersinkron; this.versiIsi = json.versi;
                  this.pastikanKunci(); this.syncLevels();
                  const sesudah = this.questions.map(q => q.id + ':' + sb.jejak(p.gameType, q)).join('|');
                  if (sebelum !== sesudah && json.oleh) this.pesanBersama = 'Soal diperbarui oleh ' + json.oleh + '.';
                } else if (json.versiGrid !== undefined) {
                  const pertama = !this.versiIsi;
                  this.versiIsi = json.versi;
                  if (!pertama) window.dispatchEvent(new CustomEvent('sunting-grid', { detail: { versi: json.versiGrid, oleh: json.oleh } }));
                }
              } catch (e) { /* koneksi putus sebentar: coba lagi di kabar berikutnya */ }
            },
            async simpanSekarang() {
              const p = this.activeProject;
              if (!p || this.isReadOnly() || !this.pakaiSoalPerButir()) return;
              if (this.sedangSimpan) { this.simpanLagi = true; return; }
              const sb = await muatSB();
              const { ubah, hapus } = sb.hitungPerubahan(p.gameType, this.questions, this.tersinkron, new Set(this.terhapusIds));
              const localKey = 'project_draft_' + p.id;
              if (!ubah.length && !hapus.length) { localStorage.removeItem(localKey); this.updateSaveIndicator('CLOUD SYNCED', 'bg-green-600 text-white'); return; }
              this.sedangSimpan = true;
              this.updateSaveIndicator('UPLOADING...', 'bg-primary text-white animate-bounce');
              try {
                const res = await fetch('/api/sunting/' + p.id + '/sinkron', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ubah, hapus }) });
                const json = await res.json().catch(() => ({}));
                if (this.activeProject?.id !== p.id) return;
                if (!res.ok) {
                  this.saveError = json.error || 'Soal belum tersimpan. Periksa koneksi lalu ubah soal sekali lagi untuk menyimpan ulang.';
                  this.updateSaveIndicator('GAGAL SIMPAN', 'bg-red-600 text-white');
                  return;
                }
                sb.pasangNomor(this.questions, json.idBaru || {});
                this.terhapusIds = this.terhapusIds.filter(id => !hapus.includes(id));
                // Soal yang ditolak (sedang ditulis orang lain) dikembalikan ke versi server
                const ditolak = new Set(json.ditolak || []);
                const tersinkronLama = { ...this.tersinkron };
                for (const id of ditolak) delete tersinkronLama[id];
                if (ditolak.size) {
                  for (const q of this.questions) if (ditolak.has(q.id)) { const s = json.soal.find(x => x.id === q.id); if (s) Object.assign(q, s); }
                  this.terhapusIds = this.terhapusIds.filter(id => !ditolak.has(id));
                  this.pesanBersama = 'Sebagian perubahanmu dibatalkan karena soal itu sedang ditulis anggota tim lain.';
                }
                const g = sb.gabungSoal(p.gameType, this.questions, json.soal, tersinkronLama, new Set(this.terhapusIds));
                this.questions = g.soal; this.tersinkron = g.tersinkron; this.versiIsi = json.versi;
                this.pastikanKunci(); this.syncLevels();
                this.saveError = '';
                this.updateSaveIndicator('CLOUD SYNCED', 'bg-green-600 text-white');
                localStorage.removeItem(localKey);
              } catch (e) {
                this.saveError = 'Koneksi terputus. Soal disimpan sementara di browser dan dikirim ulang saat kamu mengubah soal lagi.';
                this.updateSaveIndicator('GAGAL SIMPAN', 'bg-red-600 text-white');
              } finally {
                this.sedangSimpan = false;
                if (this.simpanLagi) { this.simpanLagi = false; this.debouncedSave(); }
              }
            },

            updateSaveIndicator(text, classes) {
              const el = document.getElementById('saveStatus');
              if (!el) return;
              el.innerText = text;
              el.className = "text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter shadow-inner transition-all duration-500 " + classes;
            },

            // --- Level soal: Paket Soal tidak memakai level (semua Level 1); fungsi ini tetap untuk paket lama ---
            levelOf(q) {
              return Number(q.level) || 1;
            },

            syncLevels() {
              const highest = Math.max(1, ...this.questions.map(q => this.levelOf(q)));
              this.levelCount = Math.max(this.levelCount, highest);
              if (this.activeLevel > this.levelCount) this.activeLevel = 1;
            },

            levelQuestionCount(level) {
              return this.questions.filter(q => this.levelOf(q) === level).length;
            },

            questionNumberInLevel(idx) {
              const level = this.levelOf(this.questions[idx]);
              return this.questions.slice(0, idx + 1).filter(q => this.levelOf(q) === level).length;
            },

            addQuestion() {
              if (this.activeProject?.gameType === 'QUIZ') {
                this.questions.push({ _kunci: kunciBaru(), question: '', optionA: '', optionB: '', optionC: '', optionD: '', correctAnswer: 'A', difficulty: 'MUDAH', explanation: '', level: this.activeLevel });
              } else if (this.activeProject?.gameType === 'FILL_THE_BLANK') {
                this.questions.push({ _kunci: kunciBaru(), fullText: '', answers: [], difficulty: 'MUDAH', level: this.activeLevel });
              }
              this.debouncedSave();
            },

            removeQuestion(idx) {
              if (confirm('Hapus soal ini?')) {
                const q = this.questions[idx];
                if (q?.id) { this.terhapusIds.push(q.id); if (this.fokusId === q.id) this.fokusId = null; }
                this.questions.splice(idx, 1);
                this.debouncedSave();
              }
            },

            makeBlank(idx) {
              const textarea = document.getElementById('ftb-text-' + idx);
              if (!textarea) return;
              const selectedText = textarea.value.substring(textarea.selectionStart, textarea.selectionEnd).trim();
              if (!selectedText) { alert("Silakan sorot kata atau frasa terlebih dahulu."); return; }
              if (!this.questions[idx].answers) this.questions[idx].answers = [];
              this.questions[idx].answers.push({ word: selectedText, explanation: '' });
              this.debouncedSave();
            },

            debouncedSave() {
              if (this.isReadOnly()) return;
              const localKey = 'project_draft_' + this.activeProject.id;
              localStorage.setItem(localKey, JSON.stringify({ timestamp: Date.now(), questions: this.questions }));
              this.updateSaveIndicator('LOCAL SAVED', 'bg-orange-100 text-orange-800 animate-pulse');
              clearTimeout(this.saveTimeout);
              // Simpan per butir soal (Menulis Bersama): hanya soal yang berubah yang dikirim
              this.saveTimeout = setTimeout(() => this.simpanSekarang(), 1500);
            },

            checkLocalRecovery(id) {
              const localData = localStorage.getItem('project_draft_' + id);
              if (localData) {
                const parsed = JSON.parse(localData);
                if (confirm('Ditemukan draf pemulihan lokal (' + new Date(parsed.timestamp).toLocaleTimeString() + '). Ingin memulihkan?')) {
                  this.questions = parsed.questions;
                  this.pastikanKunci();
                  this.syncLevels();
                  this.debouncedSave();
                } else {
                  localStorage.removeItem('project_draft_' + id);
                }
              }
            },

            // Template dan impor CSV: public/js/csv-soal.js (paham tanda kutip, koma di dalam teks, dan titik koma dari Excel)
            async downloadTemplate() {
              const { templateCsv } = await import('/public/js/csv-soal.js?v=1');
              const blob = new Blob([templateCsv(this.activeProject.gameType)], { type: 'text/csv;charset=utf-8' });
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = "template_soal_" + this.activeProject.gameType.toLowerCase() + ".csv";
              a.click();
              window.URL.revokeObjectURL(url);
            },

            importCSV(e) {
              const file = e.target.files[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = async (event) => {
                const { soalDariCsv } = await import('/public/js/csv-soal.js?v=1');
                const hasil = soalDariCsv(this.activeProject.gameType, event.target.result);
                this.stagingQuestions = hasil.soal;
                this.stagingSkipped = hasil.dilewati;
                if (!hasil.soal.length) alert('Tidak ada soal yang terbaca dari file ini. Pakai CSV Template sebagai contoh susunan kolom.');
                e.target.value = '';
              };
              reader.readAsText(file);
            },

            commitStaging() {
              this.questions = [...this.questions, ...this.stagingQuestions.map(q => ({ ...q, _kunci: kunciBaru() }))];
              this.stagingQuestions = [];
              this.stagingSkipped = [];
              this.syncLevels();
              this.debouncedSave();
            },

            // --- Preview per level ---
            previewLevelCount() {
              const t = this.activeProject?.gameType;
              if (t === 'WORD_SEARCH' || t === 'CROSSWORD') return Math.max(1, this.gameLevelCount || 1);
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
              if (t === 'WORD_SEARCH' || t === 'CROSSWORD') {
                const base = t === 'WORD_SEARCH' ? '/api/word-search/' : '/api/crossword/';
                const res = await fetch(base + this.activeProject.id + '?level=' + level);
                const json = await res.json();
                // Lepas komponen grid lama dulu agar grid level yang dipilih dimuat ulang
                this.gameData = null;
                await this.$nextTick();
                this.gameData = json.success ? json.data : null;
              } else {
                this.previewQuestions = this.questions;
              }
            },

            async previewGame() {
              await this.selectPreviewLevel(1);
              const isGrid = ['WORD_SEARCH', 'CROSSWORD'].includes(this.activeProject?.gameType);
              if (isGrid ? !this.gameData : this.previewQuestions.length === 0) {
                alert('Paket belum berisi soal untuk dicoba.');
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
                const inputHtml = '<input type="text" class="ftb-input border-b-2 border-blue-800 outline-none text-center px-2 text-orange-600 bg-slate-50 rounded-t w-24 mx-1" placeholder="..." onchange="window.updateFTB(' + i + ', this.value)">';
                let out = '', rest = text, idx;
                while ((idx = rest.toLowerCase().indexOf(word.toLowerCase())) !== -1) {
                  out += rest.slice(0, idx) + inputHtml;
                  rest = rest.slice(idx + word.length);
                }
                text = out + rest;
              });
              window.updateFTB = (idx, val) => { this.userFTBAnswers[idx] = val; };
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

            async submitForReview() {
              const type = this.activeProject.gameType;
              if (type === 'WORD_SEARCH' || type === 'CROSSWORD') {
                // Editor TTS/Word Search menyimpan sendiri: pastikan tidak ada perubahan yang belum disimpan,
                // lalu periksa isi terbaru dari server (gameData bisa masih data saat paket dibuka)
                const editorEl = document.querySelector(type === 'WORD_SEARCH' ? '[x-data^="wordSearchEditor"]' : '[x-data^="crosswordEditor"]');
                const editor = editorEl && Alpine.$data(editorEl);
                if (editor && editor.isDirty && editor.isDirty()) { alert('Ada perubahan yang belum disimpan. Tekan "Simpan ke Cloud" dulu, lalu kirim lagi.'); return; }
                try {
                  const res = await fetch((type === 'WORD_SEARCH' ? '/api/word-search/' : '/api/crossword/') + this.activeProject.id + '?level=1', { cache: 'no-store' });
                  const json = await res.json();
                  if (json.success) this.gameData = json.data;
                } catch (e) { /* server tetap memeriksa saat dikirim */ }
                if (type === 'WORD_SEARCH' && !(this.gameData && this.gameData.words && this.gameData.words.length)) { alert("Minimal harus ada 8 kata Word Search yang tersimpan sebelum dikirim."); return; }
                if (type === 'CROSSWORD' && !(this.gameData && this.gameData.clues && this.gameData.clues.length)) { alert("Minimal harus ada 3 soal TTS yang tersimpan sebelum dikirim."); return; }
              } else {
                if (this.questions.length === 0) { alert('Paket belum berisi soal. Tulis minimal 1 soal sebelum dikirim.'); return; }
              }
              // Pedoman Soal: yang wajib harus terpenuhi dulu (server memeriksa hal yang sama)
              try {
                const pedoman = await import('/public/js/pedoman-soal.js?v=3');
                const items = type === 'WORD_SEARCH' ? this.gameData.words : type === 'CROSSWORD' ? this.gameData.clues : this.questions;
                const { errors } = pedoman.checkPaket(type, items);
                if (errors.length) {
                  const list = errors.slice(0, 5).map(e => '- ' + pedoman.describeIssue(type, e)).join('\\n');
                  alert('Paket belum sesuai Pedoman Soal:\\n' + list + (errors.length > 5 ? '\\n...dan ' + (errors.length - 5) + ' lagi.' : '') + '\\n\\nLihat kotak Pedoman Soal di editor.');
                  return;
                }
              } catch (e) { /* pedoman gagal dimuat: server tetap memeriksa */ }
              const target = this.workflowStatus(this.activeProject) === 'REVISI_KETUA' ? 'Ketua Tim' : 'Pakar';
              if (!confirm('Kirim paket ke ' + target + ' untuk di-review?')) return;
              const res = await fetch('/api/projects/' + this.activeProject.id + '/review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ statusGiven: 'SUBMIT', feedback: 'Dikirim untuk ditinjau.' })
              });
              if (res.ok) window.location.reload();
              else {
                const err = await res.json().catch(() => ({}));
                alert(err.error || "Gagal mengirim untuk review");
              }
            }
          }));
      });
    </script>

    <div class="bg-white p-0 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden" x-data="pembuatDashboard()">
      <div class="bg-primary p-6 border-b-4 border-highlight flex items-center justify-between">
        <div class="flex items-center gap-4">
          <h2 class="text-lg md:text-xl font-bold text-white uppercase tracking-widest leading-tight" x-text="activeProject ? 'Workspace Paket Soal' : (menuTab === 'dashboard' ? 'Dashboard Analitik' : (viewMode === 'all' ? 'Semua Paket Saya' : 'Paket Soal Saya'))"></h2>
          ${tombolPanduan("pembuat-soal", "Panduan Pembuat Soal", { gelap: true })}
        </div>
        <div class="flex items-center gap-4">
           <span x-show="activeProject" id="saveStatus" class="text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter shadow-inner transition-all duration-500">CLOUD SYNC ACTIVE</span>
           <div class="flex gap-2" x-show="!activeProject && menuTab === 'projects'">
           </div>
        </div>
      </div>
      
      <div class="p-8">

        <!-- Acara Mingguan: target paket dari Ketua Tim (HTML sudah di-escape di KetuaAcara.tsx) -->
        ${acaraHtml ? `<div x-show="menuTab === 'dashboard' && !activeProject" class="mb-6">${acaraHtml}</div>` : ""}
        <!-- ANALYTICS WIDGETS -->
        <template x-if="menuTab === 'dashboard' && !activeProject && analytics">
          <div class="space-y-6 mb-8">
            <!-- SECTION 1: PUBLISHED GAME METRICS (milik saya & seluruh platform) -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="bg-gradient-to-r from-primary to-blue-600 rounded-2xl p-6 text-white shadow-xl flex items-center justify-between hover:scale-[1.02] transition-transform">
                <div>
                  <p class="text-xs font-bold uppercase tracking-widest text-blue-200 mb-1">Paket Saya Terbit</p>
                  <h3 class="text-4xl font-black text-highlight" x-text="analytics.globalStats.myPublishedGames"></h3>
                </div>
                <div class="text-5xl opacity-80"><i class="bi bi-controller"></i></div>
              </div>
              <div class="bg-gradient-to-r from-accent to-orange-500 rounded-2xl p-6 text-white shadow-xl flex items-center justify-between hover:scale-[1.02] transition-transform">
                <div>
                  <p class="text-xs font-bold uppercase tracking-widest text-orange-200 mb-1">Total Paket Terbit di Platform</p>
                  <h3 class="text-4xl font-black" x-text="analytics.globalStats.totalPublishedGames"></h3>
                </div>
                <div class="text-5xl opacity-80"><i class="bi bi-globe"></i></div>
              </div>
            </div>

            <!-- SECTION 2: KEY PERFORMANCE INDEX (KPI Creator) -->
            <div class="bg-slate-50 border border-slate-200 rounded-3xl p-6 shadow-sm">
              <div class="flex items-center gap-3 mb-6">
                <span class="h-6 w-1.5 bg-primary rounded-full"></span>
                <h3 class="text-lg font-bold text-primary uppercase tracking-widest">KPI Creator</h3>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                  <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Paket Dikerjakan</p>
                  <p class="text-2xl font-black text-primary" x-text="analytics.creatorKpi.totalAssignedGames"></p>
                </div>
                <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                  <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Paket Sedang Dikerjakan</p>
                  <p class="text-2xl font-black text-accent" x-text="analytics.creatorKpi.activeGamesCount"></p>
                </div>
                <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                  <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Rata-rata Sampai Terbit</p>
                  <p class="text-sm font-black text-green-600 mt-2" x-text="analytics.creatorKpi.avgCompletionTimeFormatted"></p>
                </div>
                <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                  <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Rata-rata Revisi per Paket</p>
                  <p class="text-2xl font-black text-accent-hover" x-text="analytics.creatorKpi.avgRevisionCount"></p>
                </div>
              </div>
              <!-- Tabel Peringkat Kecepatan Pengerjaan -->
              <div class="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden" x-data="Object.assign(paginasi('peringkat-pembuat-soal'), { sortAsc: true })">
                <div class="bg-slate-100 p-4 border-b border-slate-200 flex justify-between items-center">
                  <h4 class="text-xs font-bold text-primary uppercase tracking-widest">Peringkat Kecepatan Pengerjaan Paket</h4>
                  <button @click="sortAsc = !sortAsc; analytics.creatorKpi.speedRankedProjects.reverse()" class="text-[10px] bg-white border border-slate-300 px-3 py-1.5 rounded-lg font-black uppercase tracking-tighter text-slate-600 hover:bg-slate-50 transition-colors flex items-center gap-2">
                    <i class="bi" :class="sortAsc ? 'bi-sort-numeric-down' : 'bi-sort-numeric-up'"></i>
                    <span x-text="sortAsc ? 'Tercepat -> Terlambat' : 'Terlambat -> Tercepat'"></span>
                  </button>
                </div>
                <div>
                  <template x-if="analytics.creatorKpi.speedRankedProjects.length === 0">
                    <div class="p-6 text-center text-xs text-slate-400 font-bold italic">Belum ada paket yang terbit.</div>
                  </template>
                  <table class="w-full text-left border-collapse" x-show="analytics.creatorKpi.speedRankedProjects.length > 0">
                    <tbody>
                      <template x-for="(proj, idx) in pgPotong(analytics.creatorKpi.speedRankedProjects)" :key="proj.id">
                        <tr class="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                          <td class="p-3 pl-4">
                            <span class="w-6 h-6 inline-flex items-center justify-center rounded-full text-[10px] font-black" :class="pgAwal(analytics.creatorKpi.speedRankedProjects) + idx === 0 && sortAsc ? 'bg-highlight text-primary' : 'bg-slate-100 text-slate-500'" x-text="pgAwal(analytics.creatorKpi.speedRankedProjects) + idx + 1"></span>
                          </td>
                          <td class="p-3 text-sm font-semibold text-primary" x-text="proj.title"></td>
                          <td class="p-3 text-xs font-bold text-slate-500 text-right pr-4" x-text="proj.durationFormatted"></td>
                        </tr>
                      </template>
                    </tbody>
                  </table>
                </div>
                ${PaginasiBar("analytics.creatorKpi.speedRankedProjects")}
              </div>
            </div>

            <!-- SECTION 3: soal saya yang sudah terbit di Bank Soal -->
            <div class="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
              <div class="flex items-center gap-3 mb-4">
                <span class="h-6 w-1.5 bg-highlight rounded-full"></span>
                <h3 class="text-sm font-bold text-primary uppercase tracking-widest">Soal Saya di Bank Soal</h3>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <template x-for="b in (analytics.soalSaya || [])" :key="b.bentuk">
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <p class="text-[10px] font-black uppercase tracking-widest text-slate-400" x-text="b.label"></p>
                    <p class="text-xl font-black text-primary leading-tight"><span x-text="b.terbit"></span> <span class="text-xs font-bold text-slate-400" x-text="b.satuan"></span></p>
                    <p class="text-[10px] font-bold text-slate-500 mt-1" x-text="b.dijawab ? 'Dijawab ' + b.dijawab + ' kali · ' + b.persenBenar + '% benar' : 'Belum dijawab pemain'"></p>
                  </div>
                </template>
              </div>
              <div class="mt-4" x-show="(analytics.soalTeratas || []).length > 0">
                <p class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Paling sering dijawab</p>
                <div class="space-y-2">
                  <template x-for="(q, i) in (analytics.soalTeratas || [])" :key="i">
                    <div class="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100">
                      <span class="shrink-0 text-[9px] font-black uppercase tracking-wide text-accent bg-accent/10 px-2 py-0.5 rounded-full" x-text="q.bentuk"></span>
                      <p class="flex-1 min-w-0 text-xs font-semibold text-slate-700 truncate" :title="q.teks" x-text="q.teks"></p>
                      <span class="shrink-0 text-[10px] font-bold text-slate-400" x-text="q.dijawab + 'x'"></span>
                      <span class="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-full" :class="q.persenBenar >= 70 ? 'bg-success/10 text-success' : q.persenBenar >= 40 ? 'bg-highlight/20 text-primary' : 'bg-error/10 text-error'" x-text="q.persenBenar + '% benar'"></span>
                    </div>
                  </template>
                </div>
              </div>
              <p class="mt-3 text-[11px] text-slate-400">Soal dari Paket Soal Anda yang sudah terbit, dimainkan di gedung Logos World.</p>
            </div>
          </div>
        </template>

        <!-- ======= VIEW: PROYEK DIKERJAKAN (ACTIVE) ======= -->
        <div x-show="menuTab === 'projects' && viewMode === 'active' && !activeProject">
          <!-- Header + Search -->
          <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-5 gap-4">
            <div>
              <h2 class="text-base md:text-lg font-semibold text-primary uppercase tracking-wider flex items-center gap-2">
                <span class="h-5 w-1.5 bg-highlight rounded-full"></span>
                Paket Yang Sedang Dikerjakan
              </h2>
              <p class="text-xs md:text-sm text-slate-400 font-medium mt-1">Paket Soal yang ditugaskan kepada Anda</p>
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
                  <option value="title_game">Judul Paket</option>
                  <option value="type_game">Bentuk Soal</option>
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
                    <option value="">-- Pilih Bentuk Soal --</option>
                    <option value="QUIZ">QUIZ</option>
                    <option value="FILL_THE_BLANK">FILL THE BLANK</option>
                    <option value="WORD_SEARCH">WORD SEARCH</option>
                    <option value="CROSSWORD">CROSSWORD</option>
                  </select>
                </template>

                <template x-if="filterKey === 'status'">
                  <select x-model="filterValue" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                    <option value="">-- Pilih Status --</option>
                    <option value="DRAFT">Draf</option>
                    <option value="REVIEW_PAKAR">Ditinjau Pakar</option>
                    <option value="REVISI_PAKAR">Revisi dari Pakar</option>
                    <option value="ACCEPTED_PAKAR">Disetujui Pakar</option>
                    <option value="REVIEW_KETUA">Ditinjau Ketua</option>
                    <option value="REVISI_KETUA">Revisi dari Ketua</option>
                    <option value="PUBLISHED">Terbit</option>
                    <option value="UNPUBLISHED">Tidak terbit</option>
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
                <button @click="resetFilter()" class="bg-primary-soft text-primary hover:bg-primary/15 py-2.5 px-4 text-sm font-semibold rounded-lg transition-all uppercase tracking-widest">
                  RESET
                </button>
              </div>
            </div>

            <!-- Active Projects Table -->
            <p class="md:hidden px-4 pt-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Geser tabel ke samping <i class="bi bi-arrow-right"></i></p>
            <div x-data="paginasi('pembuat-soal-aktif')">
            <div class="overflow-x-auto bg-white">
            <table class="w-full text-left">
              <thead class="bg-slate-50">
                <tr class="text-slate-400 text-xs md:text-sm font-medium uppercase tracking-wider">
                  <th class="px-6 py-4 font-black">Judul Paket</th>
                  <th class="px-6 py-4 font-black">Jenis</th>
                  <th class="px-6 py-4 font-black">Deadline</th>
                  <th class="px-6 py-4 font-black">PIC Pakar</th>
                  <th class="px-6 py-4 font-black">Status</th>
                  <th class="px-6 py-4 font-black text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="text-slate-600 divide-y divide-slate-50">
                <template x-for="p in pgPotong(filteredActiveProjects())" :key="p.id">
                  <tr class="hover:bg-primary-soft/40 transition-all group">
                    <td class="px-6 py-5">
                      <div class="font-semibold text-slate-800 text-base md:text-lg leading-tight group-hover:text-primary transition-colors" x-text="p.title"></div>
                      <span x-show="p.sebagaiRekan" class="mt-1 inline-flex items-center gap-1 rounded-full bg-highlight-soft border border-highlight/40 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-primary"><i class="bi bi-people-fill"></i> Rekan · <span x-text="getUserName(p.idPembuat)"></span></span>
                      <div class="text-[10px] text-slate-400 font-bold mt-0.5" x-text="'#G' + p.id"></div>
                    </td>
                    <td class="px-6 py-5">
                      <span class="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-lg font-black uppercase border border-slate-200" x-text="p.gameType || '-'"></span>${LencanaTempat()}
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
                        <a x-show="!p.type || p.type === 'GAME'" :href="'/dashboard/kanvas/' + p.id" title="Kanvas Rancangan" aria-label="Kanvas Rancangan" class="bg-primary-soft text-primary border border-primary/15 px-3 py-2 rounded-xl text-xs font-black hover:bg-primary/15 transition-all flex items-center justify-center shrink-0"><i class="bi bi-diagram-3 text-base leading-none"></i></a>
                        <button @click="$dispatch('open-chat-drawer', { projectId: p.id, contextType: 'GENERAL', contextTargetId: null, targetName: p.title, userRole: window.USER_ROLE })" title="Diskusi Paket" class="bg-primary-soft text-primary border border-primary/15 px-3 py-2 rounded-xl text-xs font-black hover:bg-primary/15 transition-all uppercase tracking-widest flex items-center justify-center shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clip-rule="evenodd" /></svg>
                        </button>
                        <button x-show="workflowStatus(p) === 'DRAFT' || workflowStatus(p) === 'UNPUBLISHED'" @click="openProject(p.id)" class="bg-primary text-white px-5 py-2 rounded-xl text-xs font-black hover:bg-primary-dark transition-all shadow-md uppercase tracking-widest">KERJAKAN</button>
                        <button x-show="['REVISI_PAKAR', 'REVISI_KETUA'].includes(workflowStatus(p))" @click="openProject(p.id)" class="bg-accent text-white px-5 py-2 rounded-xl text-xs font-black hover:bg-accent-hover transition-all shadow-md uppercase tracking-widest">PERBAIKI</button>
                        <button x-show="['REVIEW_PAKAR', 'REVIEW_KETUA', 'ACCEPTED_PAKAR', 'PUBLISHED'].includes(workflowStatus(p))" @click="openProject(p.id)" class="bg-primary-soft text-primary hover:bg-primary/15 border border-primary/15 px-5 py-2 rounded-xl text-xs font-black transition-all uppercase tracking-widest">DETAIL</button>
                      </div>
                    </td>
                  </tr>
                </template>
                <template x-if="filteredActiveProjects().length === 0">
                  <tr><td colspan="6" class="text-left sm:text-center pl-6 sm:pl-0 py-16 text-slate-400 italic font-bold">
                    <div class="text-4xl mb-3 opacity-30">📭</div>
                    <div class="text-xs uppercase tracking-widest">Tidak ada paket dalam kategori ini.</div>
                  </td></tr>
                </template>
              </tbody>
            </table>
            </div><!-- /overflow-x-auto -->
            ${PaginasiBar("filteredActiveProjects()")}
            </div><!-- /paginasi -->
          </div><!-- /tab-panel -->
        </div><!-- /viewMode active -->

        <!-- ======= VIEW: SEMUA PROYEK SAYA (PUBLISHED) ======= -->
        <div x-show="menuTab === 'projects' && viewMode === 'all' && !activeProject">
          <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
              <h2 class="text-lg font-black text-primary uppercase tracking-wider flex items-center gap-2">
                <span class="h-5 w-1.5 bg-green-500 rounded-full"></span>
                Paket Telah Terbit
              </h2>
              <p class="text-xs text-slate-400 font-bold mt-1">Paket yang sudah terbit; soalnya dimainkan di gedung Logos World (tidak bisa diubah)</p>
            </div>
          </div>

          <!-- Search -->
          <div class="flex justify-end mb-6">
            <div class="relative w-full md:w-72">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input type="text" x-model="searchPublished" placeholder="Cari judul paket..." class="w-full border-2 border-slate-100 rounded-xl pl-9 pr-4 py-2 text-sm font-bold focus:border-green-400 outline-none shadow-inner">
            </div>
          </div>

          <!-- Published Projects Table -->
          <p class="md:hidden px-4 pt-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Geser tabel ke samping <i class="bi bi-arrow-right"></i></p>
          <div x-data="paginasi('pembuat-soal-terbit')">
          <div class="overflow-x-auto rounded-2xl border border-slate-100 shadow-sm">
            <table class="w-full text-left">
              <thead class="bg-slate-50">
                <tr class="text-slate-400 text-xs uppercase tracking-widest">
                  <th class="px-6 py-4 font-black">Judul Paket</th>
                  <th class="px-6 py-4 font-black">Bentuk Soal</th>
                  <th class="px-6 py-4 font-black">Deadline</th>
                  <th class="px-6 py-4 font-black">Tanggal Publish</th>
                  <th class="px-6 py-4 font-black text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="text-slate-600 divide-y divide-slate-50">
                <template x-for="p in pgPotong(filteredPublishedProjects())" :key="p.id">
                  <tr class="hover:bg-green-50/40 transition-all group">
                    <td class="px-6 py-5">
                      <div class="font-black text-slate-800 group-hover:text-green-700 transition-colors" x-text="p.title"></div>
                      <div class="text-[10px] text-slate-400 font-bold mt-0.5" x-text="'#G' + p.id"></div>
                    </td>
                    <td class="px-6 py-5">
                      <span class="text-[10px] bg-green-100 text-green-700 px-2 py-1 rounded-lg font-black uppercase border border-green-200" x-text="p.gameType || '-'"></span>${LencanaTempat()}
                    </td>
                    <td class="px-6 py-5">
                      <span class="text-slate-700 font-bold" x-text="p.deadline ? new Date(p.deadline).toLocaleDateString('id-ID', {day:'2-digit', month:'short', year:'numeric'}) : '-'"></span>
                    </td>
                    <td class="px-6 py-5">
                      <div class="flex items-center gap-2">
                        <span class="h-2 w-2 bg-green-400 rounded-full animate-pulse"></span>
                        <span class="text-green-700 font-black text-sm" x-text="p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('id-ID', {day:'2-digit', month:'short', year:'numeric'}) : '-'"></span>
                      </div>
                    </td>
                    <td class="px-6 py-5 align-middle">
                      <div class="flex items-center justify-end gap-2">
                        <a x-show="!p.type || p.type === 'GAME'" :href="'/dashboard/kanvas/' + p.id" title="Kanvas Rancangan" aria-label="Kanvas Rancangan" class="bg-primary-soft text-primary border border-primary/15 px-3 py-2 rounded-xl text-xs font-black hover:bg-primary/15 transition-all flex items-center justify-center shrink-0"><i class="bi bi-diagram-3 text-base leading-none"></i></a>
                        <button @click="$dispatch('open-chat-drawer', { projectId: p.id, contextType: 'GENERAL', contextTargetId: null, targetName: p.title, userRole: window.USER_ROLE })" title="Diskusi Paket" class="bg-primary-soft text-primary border border-primary/15 px-3 py-2 rounded-xl text-xs font-black hover:bg-primary/15 transition-all uppercase tracking-widest flex items-center justify-center shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clip-rule="evenodd" /></svg>
                        </button>
                        <span x-show="p.levelReviewStatus" class="text-[10px] bg-highlight-soft text-primary border border-highlight/40 px-2 py-1 rounded-lg font-black uppercase whitespace-nowrap" x-text="statusLabel(p)"></span>
                        <button @click="openProject(p.id)" class="bg-primary-soft text-primary hover:bg-primary/15 border border-primary/15 px-5 py-2 rounded-xl text-xs font-black transition-all uppercase tracking-widest">LIHAT DETAIL</button>
                      </div>
                    </td>
                  </tr>
                </template>
                <template x-if="filteredPublishedProjects().length === 0">
                  <tr><td colspan="5" class="text-left sm:text-center pl-6 sm:pl-0 py-16 text-slate-400 italic font-bold">
                    <div class="text-4xl mb-3 opacity-30">🏆</div>
                    <div class="text-xs uppercase tracking-widest">Belum ada paket yang terbit.</div>
                  </td></tr>
                </template>
              </tbody>
            </table>
          </div>
          ${PaginasiBar("filteredPublishedProjects()")}
          </div><!-- /paginasi -->
        </div>

        <!-- Editor View -->
        <div x-show="activeProject" style="display: none;" class="space-y-6">
          <button @click="closeProject()" class="text-slate-500 hover:text-slate-800 mb-4 flex items-center gap-2">
            ← Kembali
          </button>

          ${ProjectHeader()}

          <template x-if="activeProject?.gameType === 'WORD_SEARCH'">
             <div class="mb-10">
                <div class="bg-white p-3 sm:p-8 rounded-[2.5rem] border-2 border-slate-100 shadow-xl">
                   ${WordSearchEditor({ projectVar: 'activeProject' })}
                </div>
             </div>
          </template>
          
          <template x-if="activeProject?.gameType === 'CROSSWORD'">
              <div class="mb-10">
                 <div class="bg-white p-3 sm:p-8 rounded-[2.5rem] border-2 border-slate-100 shadow-xl">
                    ${CrosswordEditor({ projectVar: 'activeProject' })}
                 </div>
              </div>
          </template>


          <div x-show="activeProject?.gameType !== 'WORD_SEARCH' && activeProject?.gameType !== 'CROSSWORD'" class="space-y-6 mb-10">
            <div class="flex flex-col sm:flex-row justify-between items-center bg-slate-50 p-6 rounded-2xl border-2 border-slate-200 gap-4">
              <div class="flex items-center gap-3">
                <div class="h-8 w-1.5 bg-primary rounded-full"></div>
                <div>
                  <h3 class="text-sm font-black text-primary uppercase tracking-widest">Editor Konten</h3>
                  <p class="text-[10px] text-slate-400 font-bold">Kelola butir soal interaktif</p>
                </div>
              </div>
              <div class="flex flex-wrap gap-2 justify-center">
                 <button @click="downloadTemplate()" class="text-[10px] font-black uppercase bg-white border-2 border-slate-200 px-4 py-2 rounded-lg hover:border-primary transition-all flex items-center gap-2">
                   CSV Template
                 </button>
                 <label class="text-[10px] font-black uppercase bg-highlight text-primary px-4 py-2 rounded-lg cursor-pointer hover:bg-[#FFD54F] transition-all flex items-center gap-2 shadow-sm">
                   Import CSV
                   <input type="file" accept=".csv" @change="importCSV" class="hidden">
                 </label>
                 <button @click="previewGame()" class="text-[10px] font-black uppercase bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-dark transition-all flex items-center gap-2 shadow-md">
                   Preview Soal
                 </button>
              </div>
            </div>
          </div>

          <!-- Staging Validation UI -->
          <template x-if="stagingQuestions.length > 0">
            <div class="bg-primary-soft/60 border-4 border-primary/20 p-8 rounded-3xl space-y-6 mb-10 shadow-xl">
               <div class="flex justify-between items-center">
                  <h4 class="text-lg font-black text-primary uppercase">Validasi Import Soal (<span x-text="stagingQuestions.length"></span>)</h4>
                  <div class="flex gap-2">
                     <button @click="stagingQuestions = []; stagingSkipped = []" class="bg-white text-slate-400 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest">Batal</button>
                     <button @click="commitStaging()" class="bg-primary hover:bg-primary-dark text-white px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-lg transition-all">Konfirmasi Tambah</button>
                  </div>
               </div>
               <p x-show="stagingSkipped.length" class="text-[11px] font-bold text-orange-800 bg-orange-50 rounded-lg p-3"><i class="bi bi-lightbulb"></i> <span x-text="stagingSkipped.length + ' baris dilewati: ' + stagingSkipped.slice(0, 5).map(d => 'baris ' + d.baris + ' (' + d.alasan + ')').join(', ') + (stagingSkipped.length > 5 ? ', …' : '')"></span></p>
               <div class="max-h-64 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                  <template x-for="(sq, sidx) in stagingQuestions" :key="sidx">
                     <div class="bg-white p-4 rounded-xl shadow-sm text-xs border border-primary-soft">
                        <p class="font-bold text-primary mb-2" x-text="sq.question || sq.fullText"></p>
                        <div class="flex gap-4 opacity-60 font-black uppercase text-[8px]">
                           <span x-text="'TYPE: ' + (sq.question ? 'QUIZ' : 'FTB')"></span>
                           <span x-text="'TINGKAT: ' + (sq.difficulty || 'MUDAH')"></span>
                           <span x-show="sq.question" x-text="'JAWABAN: ' + sq.correctAnswer + '. ' + (sq['option' + sq.correctAnswer] || '')"></span>
                           <span x-show="sq.fullText" x-text="'KATA RUMPANG: ' + ((sq.answers || []).map(a => a.word).join(', ') || '-')"></span>
                        </div>
                     </div>
                  </template>
               </div>
            </div>
          </template>

          <!-- Menulis Bersama (Studio Paket tahap 2): siapa yang sedang di editor ini -->
          <div x-show="activeProject?.peranSunting && (orangLain().length || sebagaiRekan() || (activeProject?.rekan || []).length || activeProject?.gameType === 'QUIZ')" class="flex flex-col gap-3 rounded-2xl border-2 border-primary/15 bg-primary-soft/60 p-4 md:flex-row md:items-center">
            <div class="flex items-center gap-3">
              <span class="h-10 w-10 shrink-0 rounded-xl bg-primary text-highlight flex items-center justify-center text-lg"><i class="bi bi-people-fill"></i></span>
              <div>
                <p class="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-1">Menulis bersama ${tombolPanduan("menulis-bersama", "Panduan Menulis Bersama")}</p>
                <p class="text-[11px] font-bold text-slate-500" x-text="pakaiSoalPerButir() ? 'Soal tersimpan otomatis per butir dan langsung terlihat oleh anggota tim. Soal yang sedang ditulis orang lain dikunci sementara.' : 'Tekan Simpan setelah menulis. Bila anggota tim menyimpan lebih dulu, daftarmu digabungkan dengan daftarnya.'"></p>
              </div>
            </div>
            <div class="flex flex-wrap gap-2 md:ml-auto">
              <span class="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-white"><i class="bi bi-person-fill text-highlight"></i> Kamu<span x-show="sebagaiRekan()" class="text-highlight">· rekan</span></span>
              <template x-for="h in orangLain()" :key="h.id">
                <span class="inline-flex items-center gap-1.5 rounded-full bg-white border border-primary/20 px-3 py-1 text-[11px] font-bold text-primary">
                  <span class="h-2 w-2 rounded-full bg-success animate-pulse"></span>
                  <span x-text="h.name"></span>
                  <span x-show="h.fokus && nomorSoal(h.fokus)" class="text-slate-500" x-text="'· soal ' + nomorSoal(h.fokus)"></span>
                </span>
              </template>
              <span x-show="!orangLain().length" class="text-[11px] font-bold text-slate-400 self-center">Belum ada anggota tim lain di editor ini.</span>
              <a :href="'/dashboard/kanvas/' + activeProject?.id" class="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-600 hover:border-primary"><i class="bi bi-diagram-3"></i> Kanvas</a>
              <a x-show="activeProject?.gameType === 'QUIZ'" :href="'/dashboard/uji-main/' + activeProject?.id" class="inline-flex items-center gap-1.5 rounded-full bg-accent text-white px-3 py-1 text-[11px] font-bold hover:bg-accent-hover"><i class="bi bi-clipboard2-check"></i> Uji main</a>
            </div>
          </div>
          <p x-show="pesanBersama" x-transition class="flex items-center gap-2 rounded-xl border border-highlight/40 bg-highlight-soft px-4 py-2 text-xs font-bold text-primary"><i class="bi bi-arrow-repeat"></i> <span x-text="pesanBersama"></span> <button type="button" @click="pesanBersama = ''" class="ml-auto text-slate-400 hover:text-primary" aria-label="Tutup"><i class="bi bi-x-lg"></i></button></p>

          <template x-if="isReadOnly()">
            <div class="bg-red-50 text-red-600 p-3 rounded text-sm mb-4 font-bold border border-red-200">
               Paket dalam status <span x-text="statusLabel(activeProject)"></span> dan bersifat Read-Only.
            </div>
          </template>

          <div x-show="activeProject?.gameType !== 'WORD_SEARCH' && activeProject?.gameType !== 'CROSSWORD'" class="space-y-6">
            <div class="flex flex-wrap items-center gap-2 bg-slate-50 p-4 rounded-2xl border-2 border-slate-200">
              <span class="text-[10px] font-black text-slate-500 uppercase tracking-widest">Isi Paket</span>
              <span class="bg-primary text-highlight text-[10px] font-black px-2 py-0.5 rounded-full" x-text="questions.length + ' soal'"></span>
              <span class="sm:ml-auto text-[10px] text-slate-400 font-bold">Tulis soal baru. Setiap soal punya tingkat sendiri (Mudah/Sedang/Sulit<span x-show="activeProject?.gameType === 'QUIZ'">/Bonus</span>).</span>
            </div>
            <template x-if="activeProject?.gameType === 'QUIZ' || activeProject?.gameType === 'FILL_THE_BLANK'">
              <div>${PedomanSoalPanel('activeProject.gameType', 'questions')}</div>
            </template>
            <div x-show="saveError" role="alert" class="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-4 text-xs font-bold text-red-600">
              <i class="bi bi-exclamation-triangle-fill mt-0.5"></i>
              <span><span x-text="saveError"></span> Soal yang terakhir tersimpan tetap aman; perbaiki isian lalu ubah soal untuk menyimpan ulang.</span>
            </div>
            <div x-show="questions.length === 0" class="text-center py-8 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 text-xs font-bold uppercase">
              Paket belum berisi soal.
            </div>

            <template x-for="(q, idx) in questions" :key="q._kunci || idx">
              <div @focusin="fokusSoal(q)" @focusout="lepasFokus()" class="bg-white border-2 rounded-[2.5rem] p-10 shadow-xl relative group transition-all hover:border-highlight" :class="dipegangOleh(q) ? 'border-highlight bg-highlight-soft/30' : (fokusId && fokusId === q.id && orangLain().length ? 'border-primary/40' : 'border-slate-100')">
                <div x-show="dipegangOleh(q)" class="mb-4 ml-4 inline-flex items-center gap-2 rounded-full bg-highlight px-3 py-1 text-[10px] font-black uppercase tracking-widest text-primary"><i class="bi bi-pencil-fill"></i> <span x-text="'Sedang ditulis ' + dipegangOleh(q)"></span></div>
                <div class="absolute -left-4 top-10 bg-primary text-white h-10 w-10 rounded-xl flex items-center justify-center font-black shadow-lg" x-text="idx + 1"></div>
                <button x-show="!isQuestionLocked(q)" @click="removeQuestion(idx)" class="absolute -right-3 -top-3 bg-error text-white h-10 w-10 rounded-full flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 transition-all hover:scale-110 z-10">&times;</button>
                
                <!-- Quiz Editor -->
                <template x-if="activeProject?.gameType === 'QUIZ'">
                  <div class="space-y-8 pl-4">
                    <div>
                      <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Butir Pertanyaan</label>
                      <textarea x-model="q.question" @input="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full border-2 border-slate-100 rounded-2xl p-6 h-32 focus:border-primary outline-none font-bold text-xl text-primary bg-white transition-all shadow-inner" placeholder="Tuliskan pertanyaan di sini..."></textarea>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <template x-for="opt in ['A', 'B', 'C', 'D']">
                        <div class="relative">
                          <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2" x-text="'Pilihan ' + opt"></label>
                          <input type="text" x-model="q['option' + opt]" @input="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold text-slate-700 bg-white transition-all pl-12 shadow-sm" :placeholder="'Opsi ' + opt">
                          <div class="absolute left-4 top-10 font-black text-primary" x-text="opt + '.'"></div>
                        </div>
                      </template>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-slate-50">
                      <div>
                        <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Jawaban Benar</label>
                        <select x-model="q.correctAnswer" @change="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-black bg-white cursor-pointer text-primary shadow-sm">
                          <option value="A">Opsi A</option><option value="B">Opsi B</option><option value="C">Opsi C</option><option value="D">Opsi D</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Tingkat</label>
                        <select x-model="q.difficulty" @change="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-black bg-white cursor-pointer text-primary shadow-sm">
                          <option value="MUDAH">Mudah · Gerbang Domba</option>
                          <option value="SEDANG">Sedang · Gerbang Lembah</option>
                          <option value="SULIT">Sulit · Gerbang Air</option>
                          <option value="BONUS">Bonus (paling sulit) · Gerbang Timur</option>
                        </select>
                        <p class="mt-1 text-[10px] font-bold text-slate-400">Tingkat menentukan gerbang tempat soal ini diujikan di Penjaga Gerbang (5 soal, 20 detik per soal, 2 XP per jawaban benar). Menara Pantau dan Arena Duel juga bisa memilih soal per tingkat.</p>
                      </div>
                    </div>
                    <div>
                      <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Penjelasan Edukatif</label>
                      <textarea x-model="q.explanation" @input="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full border-2 border-slate-100 rounded-xl p-4 h-24 focus:border-primary outline-none font-medium text-slate-600 italic bg-white transition-all shadow-sm" placeholder="Berikan alasan mengapa jawaban tersebut benar..."></textarea>
                    </div>
                  </div>
                </template>

                <!-- FTB Editor -->
                <template x-if="activeProject?.gameType === 'FILL_THE_BLANK'">
                  <div class="space-y-6 pl-4">
                     <div>
                        <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 flex justify-between">
                           Teks Lengkap (Blok teks lalu klik 'Jadikan Blank')
                           <button x-show="!isQuestionLocked(q)" @click="makeBlank(idx)" class="bg-highlight text-primary px-4 py-1 rounded-full hover:bg-yellow-400 transition-all shadow-sm flex items-center gap-2 font-black text-[10px] uppercase">
                             Jadikan Blank
                           </button>
                        </label>
                        <textarea :id="'ftb-text-' + idx" x-model="q.fullText" @input="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full border-2 border-slate-100 rounded-2xl p-6 h-40 focus:border-primary outline-none font-bold text-xl text-primary bg-white transition-all shadow-inner" placeholder="Tuliskan kalimat di sini..."></textarea>
                     </div>
                     <div>
                        <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Tingkat</label>
                        <select x-model="q.difficulty" @change="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full md:w-72 border-2 border-slate-100 rounded-xl p-3 focus:border-primary outline-none font-black bg-white cursor-pointer text-primary shadow-sm">
                          <option value="MUDAH">Mudah · 1 batu</option>
                          <option value="SEDANG">Sedang · 2 batu</option>
                          <option value="SULIT">Sulit · 3 batu</option>
                        </select>
                        <p class="mt-1 text-[10px] font-bold text-slate-400">Di Tembok Nehemia pemain memilih ronde Mudah, Sedang, atau Sulit; setiap jawaban benar memasang batu sesuai tingkat soal.</p>
                     </div>
                     <div class="space-y-3">
                        <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest">Daftar Kata Rumpang</label>
                        <template x-for="(ans, aidx) in q.answers" :key="aidx">
                           <div class="bg-slate-50 p-4 rounded-xl flex flex-col md:flex-row gap-4 items-start border border-slate-100">
                              <div class="flex-none">
                                 <div class="text-[8px] font-black text-blue-400 uppercase mb-1">KATA</div>
                                 <div class="bg-primary text-white px-3 py-1 rounded font-black text-sm" x-text="ans.word"></div>
                              </div>
                              <div class="flex-1 w-full">
                                 <div class="text-[8px] font-black text-blue-400 uppercase mb-1">PENJELASAN</div>
                                 <input type="text" x-model="ans.explanation" @input="debouncedSave()" :disabled="isQuestionLocked(q)" class="w-full bg-white border-2 border-slate-100 rounded-lg p-2 text-xs font-bold focus:border-primary outline-none transition-all" placeholder="Mengapa kata ini penting?">
                              </div>
                              <button x-show="!isQuestionLocked(q)" @click="q.answers.splice(aidx, 1); debouncedSave()" class="text-red-400 hover:text-red-600 pt-5 font-black">&times;</button>
                           </div>
                        </template>
                        <template x-if="!q.answers?.length">
                           <div class="text-center py-6 bg-slate-50 rounded-xl border-2 border-dashed border-slate-100 text-slate-400 text-xs font-bold uppercase italic opacity-50">Belum ada kata rumpang.</div>
                        </template>
                     </div>
                  </div>
                </template>
              </div>
            </template>

            <button x-show="!isReadOnly()" @click="addQuestion()" class="w-full border-4 border-dashed border-slate-200 rounded-[2.5rem] p-10 text-slate-400 font-black uppercase tracking-[0.3em] hover:border-primary hover:text-primary transition-all flex flex-col items-center gap-4 group">
               <div class="h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-primary group-hover:text-highlight transition-all transform group-hover:rotate-90">
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M12 4v16m8-8H4" /></svg>
               </div>
               <span>Tambah butir soal baru</span>
            </button>
          </div>

          <!-- Kirim ke Pakar: untuk semua bentuk soal (Quiz, FTB, TTS, Word Search) -->
          <p x-show="!isReadOnly() && sebagaiRekan()" class="pt-4 pb-6 text-center text-xs font-bold text-slate-500"><i class="bi bi-info-circle"></i> Kamu rekan di paket ini. Pembuat utama yang mengirim paket ke Pakar setelah semua soal selesai.</p>
          <div x-show="!isReadOnly() && !sebagaiRekan()" class="pt-4 pb-6 flex flex-col items-center gap-3">
             <button @click="submitForReview()" class="bg-accent text-white px-12 py-5 rounded-[2rem] font-black uppercase tracking-[0.3em] shadow-2xl hover:bg-accent-hover transition-all transform hover:scale-110 active:scale-95 flex items-center gap-4">
                <span>KIRIM KE PAKAR</span>
                <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
             </button>
             <p class="text-xs text-slate-400 font-bold"
                x-text="workflowStatus(activeProject) === 'REVISI_KETUA' ? '→ Hasil revisi dari Ketua diperiksa ulang oleh Pakar, lalu diteruskan ke Ketua Tim' : '→ Paket akan dikirim ke Pakar yang ditugaskan untuk review isi'">
             </p>
          </div>
        </div>
      </div>

      <!-- Preview Game Modal -->
      <div x-show="showPreview" 
           @open-preview.window="gameData = $event.detail; showPreview = true;"
           style="display:none;" 
           class="fixed inset-0 bg-black/90 flex items-center justify-center z-[9999] backdrop-blur-md">
         <div class="bg-white rounded-[3rem] w-full shadow-2xl overflow-hidden flex flex-col relative border-4 border-white/20 transition-all duration-500"
              :class="activeProject?.gameType === 'WORD_SEARCH' || activeProject?.gameType === 'CROSSWORD' ? 'max-w-[95vw] h-[95vh]' : 'max-w-4xl h-[85vh]'">
            <button @click="showPreview = false" class="absolute top-6 right-6 text-slate-400 hover:text-accent z-10 text-3xl transition-colors font-black">&times;</button>
            <div class="bg-primary p-6 text-white font-black text-center uppercase tracking-[0.2em] border-b-8 border-highlight flex justify-between px-10">
              <div class="flex gap-2">
                <span class="text-white/40">PREVIEW SOAL:</span>
                <span x-text="activeProject?.title" class="text-highlight"></span>
              </div>
              <div class="flex gap-4 text-[10px]">
                <span class="bg-white/10 px-3 py-1 rounded-full text-white" x-text="activeProject?.gameType"></span>
              </div>
            </div>
            <div class="p-0 flex-1 overflow-y-auto bg-slate-50 relative flex flex-col">
               <template x-if="activeProject?.gameType !== 'WORD_SEARCH' && activeProject?.gameType !== 'CROSSWORD'">
                 <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-4 pointer-events-none z-20">
                    <button @click="prevQuestion()" x-show="currentQuestionIndex > 0" class="pointer-events-auto bg-white/80 hover:bg-white text-primary p-4 rounded-full shadow-xl transition-all hover:scale-110 border border-slate-200">
                       <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M15 19l-7-7 7-7" /></svg>
                    </button>
                    <button @click="nextQuestion()" x-show="currentQuestionIndex < previewQuestions.length - 1" class="pointer-events-auto bg-white/80 hover:bg-white text-primary p-4 rounded-full shadow-xl transition-all hover:scale-110 border border-slate-200">
                       <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M9 5l7 7-7 7" /></svg>
                    </button>
                 </div>
               </template>

               <div class="text-center w-full flex-1 flex flex-col justify-center">
                  <template x-if="activeProject?.gameType !== 'WORD_SEARCH' && activeProject?.gameType !== 'CROSSWORD'">
                    <div class="inline-block mx-auto bg-primary text-highlight px-4 py-1 rounded-full text-[10px] font-black mb-4 uppercase tracking-widest mt-10" x-text="'PERTANYAAN ' + (currentQuestionIndex + 1) + ' / ' + previewQuestions.length"></div>
                  </template>
                  
                  <!-- Quiz Content -->
                  <template x-if="activeProject?.gameType === 'QUIZ'">
                    <div>
                      <h3 class="text-base md:text-lg font-bold text-primary mb-6 leading-relaxed" x-text="previewQuestions[currentQuestionIndex]?.question"></h3>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <template x-for="opt in ['A', 'B', 'C', 'D']">
                           <button @click="checkAnswerQuiz(opt)" 
                              :class="{
                                'border-highlight bg-yellow-50': selectedAnswer === opt,
                                'border-green-500 bg-green-50': showExplanation && opt === previewQuestions[currentQuestionIndex]?.correctAnswer,
                                'border-red-500 bg-red-50': showExplanation && selectedAnswer === opt && opt !== previewQuestions[currentQuestionIndex]?.correctAnswer,
                                'border-slate-100 bg-white': selectedAnswer !== opt && !(showExplanation && opt === previewQuestions[currentQuestionIndex]?.correctAnswer)
                              }"
                              class="border-4 p-4 rounded-xl text-primary font-bold transition-all text-left flex items-center gap-3 group disabled:cursor-default text-sm"
                              :disabled="showExplanation">
                              <span class="h-8 w-8 rounded-lg flex-shrink-0 flex items-center justify-center font-bold" 
                                    :class="showExplanation && opt === previewQuestions[currentQuestionIndex]?.correctAnswer ? 'bg-green-500 text-white' : 'bg-slate-100 group-hover:bg-highlight text-slate-400'">
                                <span x-text="opt"></span>
                              </span>
                              <span x-text="previewQuestions[currentQuestionIndex]?.['option' + opt]"></span>
                           </button>
                         </template>
                      </div>
                    </div>
                  </template>

                  <!-- FTB Content -->
                  <template x-if="activeProject?.gameType === 'FILL_THE_BLANK'">
                    <div>
                      <div class="text-2xl font-bold text-primary mb-10 leading-relaxed bg-white p-8 rounded-3xl shadow-inner border-2 border-slate-100" 
                           x-html="renderFTB(previewQuestions[currentQuestionIndex])"></div>
                      <div class="mt-8 flex justify-center">
                        <button @click="checkAnswerFTB()" x-show="!showExplanation" class="bg-accent text-white px-8 py-3 rounded-xl font-black uppercase tracking-widest shadow-lg hover:bg-accent-hover transition-all">PERIKSA JAWABAN</button>
                      </div>
                    </div>
                  </template>


                  <!-- Word Search Content -->
                  <template x-if="showPreview && activeProject?.gameType === 'WORD_SEARCH' && gameData">
                    <div class="w-full">
                       ${WordSearchGame({ projectVar: 'activeProject', gameDataVar: 'gameData' })}
                    </div>
                  </template>
                  
                  <template x-if="showPreview && activeProject?.gameType === 'CROSSWORD' && gameData">
                    <div class="w-full h-full flex items-center justify-center p-4 bg-primary/5" :key="'cw-' + activeProject.id + '-' + (gameData?.updatedAt || Date.now())">
                       ${CrosswordGame({ projectVar: 'activeProject', gameDataVar: 'gameData', isReadOnly: 'true' })}
                    </div>
                  </template>

                  <!-- Explanation Box -->
                  <div x-show="showExplanation" x-transition class="mt-8 p-6 rounded-2xl text-left border-2 border-dashed"
                       :class="isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'">
                     <div class="flex items-center gap-3 mb-2">
                        <template x-if="isCorrect">
                           <span class="bg-green-500 text-white p-1 rounded-full"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" /></svg></span>
                        </template>
                        <template x-if="!isCorrect">
                           <span class="bg-red-500 text-white p-1 rounded-full"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" /></svg></span>
                        </template>
                        <span class="font-black text-xs uppercase tracking-widest" :class="isCorrect ? 'text-green-800' : 'text-red-800'" x-text="isCorrect ? 'Luar Biasa!' : 'Belum Tepat!'"></span>
                     </div>
                     <div class="space-y-3">
                        <template x-if="activeProject?.gameType === 'QUIZ'">
                          <p class="text-sm font-bold text-slate-700 italic" x-text="previewQuestions[currentQuestionIndex]?.explanation"></p>
                        </template>
                        <template x-if="activeProject?.gameType === 'FILL_THE_BLANK'">
                          <div class="space-y-2">
                            <template x-for="(ans, aidx) in previewQuestions[currentQuestionIndex]?.answers" :key="aidx">
                              <div class="text-xs font-bold border-l-4 pl-3" :class="userFTBAnswers[aidx]?.toLowerCase() === ans.word.toLowerCase() ? 'border-green-400' : 'border-red-400'">
                                <span class="text-primary uppercase tracking-tighter" x-text="ans.word"></span>: 
                                <span class="text-slate-500 italic" x-text="ans.explanation"></span>
                              </div>
                            </template>
                          </div>
                        </template>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      </div>
    </div>
    ${WordSearchEditorScript()}
    ${WordSearchGameScript()}
    ${CrosswordEditorScript()}
    ${CrosswordGameScript()}
    ${PedomanSoalScript()}
  `;
};
