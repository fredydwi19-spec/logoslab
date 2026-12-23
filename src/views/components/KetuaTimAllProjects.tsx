import { WordSearchGame, WordSearchGameScript } from "./WordSearchGame";
import { WordSearchEditorScript } from "./WordSearchEditor";
import { CrosswordGame, CrosswordGameScript } from "./CrosswordGame";
import { ProjectHeader } from "./ProjectHeader";
import { TempatPaketScript, LencanaTempat } from "./TempatPaket";
import { PaginasiBar } from "./Paginasi";
import { PreviewSoalPeninjau } from "./PreviewSoalPeninjau";
import { escapeHtml } from "../../utils/html";
import { PILIHAN_TEMPAT } from "../../utils/tempatPaket";
import { tombolPanduan } from "./PanduanTim";

export const KetuaTimAllProjects = ({ allProjects, pembuatGames, pembuatMateris = [], pakars = [] }: { allProjects: any[], pembuatGames: any[], pembuatMateris?: any[], pakars?: any[] }) => {
  const allProjectsJson = JSON.stringify(allProjects).replace(/</g, '\\u003c');
  const pakarsJson = JSON.stringify(pakars).replace(/</g, '\\u003c');
  const pembuatOptions = pembuatGames.map(u => `<option value="${u.id}">${escapeHtml(u.name || u.username)}</option>`).join('');
  const pembuatMateriOptions = pembuatMateris.map(u => `<option value="${u.id}">${escapeHtml(u.name || u.username)}</option>`).join('');
  const tempatOptions = PILIHAN_TEMPAT.map(t => `<option value="${t.value}" :disabled="${t.value ? 'true' : 'false'} && !bisaKeKota(formGameType)">${escapeHtml(t.label)}</option>`).join('');
  const pakarOptions = pakars.map(u => `<option value="${u.id}">${escapeHtml(u.name || u.username)}</option>`).join('');

  return `
    ${TempatPaketScript()}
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
          formGameType: 'QUIZ',      // bentuk soal di formulir (menentukan apakah kota sekitar boleh dipilih)
          formKota: '',              // pilihan Kota di formulir ('' = Yerusalem)
          formGedung: '',            // pilihan Gedung di formulir ('' = semua gedung bentuk soal itu di kota itu)
          tempatGedung: '',
          tempatProject: null,       // paket yang sedang diubah tempatnya
          tempatValue: '',
          tempatBusy: false,
          showPreview: false,
          previewLevel: 1,
          previewQuestions: [],
          gameLevelCount: 1,
          showAuditLog: false,
          currentQuestionIndex: 0,
          allProjects: JSON.parse(document.getElementById('ketuaProjectsData').textContent || '[]'),
          pakars: JSON.parse(document.getElementById('ketuaPakarsData').textContent || '[]'),
          filterKey: '',
          filterValue: '',
          filterStart: '',
          filterEnd: '',
          appliedFilter: { key: '', value: '', start: '', end: '' },
          petaTerbuka: localStorage.getItem('ketua-peta-isi') !== 'tutup', // Peta Isi Kota terbuka/tertutup (diingat browser)

          // ---------- Peta Isi Kota: status isi setiap gedung di Yerusalem dan kota sekitar ----------
          togglePeta() { this.petaTerbuka = !this.petaTerbuka; localStorage.setItem('ketua-peta-isi', this.petaTerbuka ? 'buka' : 'tutup'); },
          hitungIsi(cocok) {
            let terbit = 0, proses = 0;
            this.allProjects.forEach((p) => {
              if (!cocok(p)) return;
              if (p.status === 'PUBLISHED') terbit++;
              else if (p.status !== 'UNPUBLISHED') proses++;
            });
            return { terbit, proses };
          },
          petaIsi() {
            const T = window.TEMPAT_PAKET;
            return T.pilihan.map((t) => {
              const kota = t.value || null;
              const di = kota ? 'sekitar' : 'yerusalem';
              const rows = T.gedung.filter((g) => g.di === di).map((g) => {
                const satu = gedungUntuk(kota, g.bentuk).length <= 1;
                const isi = g.bentuk === 'MATERI'
                  ? this.hitungIsi((p) => p.type === 'MATERI') // semua materi tampil di Rumah Ibadat
                  : this.hitungIsi((p) => p.type === 'GAME' && p.gameType === g.bentuk && (p.kota || null) === kota && (!p.gedung || p.gedung === g.key));
                return { key: g.key, gameType: g.bentuk === 'MATERI' ? null : g.bentuk, gedungKey: satu ? '' : g.key, gedung: g.nama, bentuk: T.namaBentuk[g.bentuk] || g.bentuk, ...isi };
              });
              return { kota, nama: kota ? T.nama[kota] : 'Yerusalem', rows };
            });
          },
          // Yerusalem tetap memakai soal Bank walau belum ada paket tema; gedung kota sekitar benar-benar kosong tanpa paket
          statusIsi(tempat, row) {
            if (row.terbit > 0) return 'terbit';
            if (row.proses > 0) return 'proses';
            return tempat.kota ? 'kosong' : 'bank';
          },
          jumlahKosong() {
            return this.petaIsi().reduce((n, t) => n + t.rows.filter((r) => this.statusIsi(t, r) === 'kosong').length, 0);
          },
          labelIsi(tempat, row) {
            const st = this.statusIsi(tempat, row);
            if (st === 'terbit') return row.terbit + ' terbit' + (row.proses ? ' · ' + row.proses + ' proses' : '');
            if (st === 'proses') return row.proses + ' dalam proses';
            if (st === 'kosong') return 'Kosong';
            return row.gameType ? 'Soal Bank saja' : 'Belum ada';
          },
          buatDiSini(tempat, row) {
            if (!row.gameType) { this.openCreateModal('MATERI'); return; }
            this.openCreateModal('GAME');
            this.formGameType = row.gameType;
            this.formKota = tempat.kota || '';
            this.formGedung = row.gedungKey;
            this.$nextTick(() => {
              const sel = document.querySelector('#createGameForm [name="gameType"]');
              if (sel) sel.value = row.gameType;
            });
          },
          lihatDaftar(tempat) {
            this.filterKey = 'tempat';
            this.filterValue = tempat.kota || 'yerusalem';
            this.filterStart = ''; this.filterEnd = '';
            this.applyFilter();
            this.$nextTick(() => document.getElementById('daftar-proyek-ketua')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
          },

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
              if (key === 'tempat') {
                return p.type === 'GAME' && (p.kota || 'yerusalem') === value;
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

          openCreateModal(type = 'GAME') {
            this.editMode = false;
            this.editProjectData = null;
            this.modalType = type;
            this.formGameType = 'QUIZ';
            const form = document.getElementById('createGameForm');
            if (form) form.reset();
            this.formKota = '';
            this.formGedung = '';
            document.getElementById('createGameModal').classList.remove('hidden');
          },

          editProject(p) {
            this.editMode = true;
            this.editProjectData = p;
            this.modalType = p.type;
            this.formGameType = p.gameType || 'QUIZ';
            this.formKota = p.kota || '';
            this.formGedung = p.gedung || '';
            document.getElementById('createGameModal').classList.remove('hidden');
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

          // Tempat paket dipakai (Yerusalem atau kota sekitar): bisa diubah kapan saja, juga setelah terbit
          openTempat(p) { this.tempatProject = p; this.tempatValue = p.kota || ''; this.tempatGedung = p.gedung || ''; },
          async simpanTempat() {
            const p = this.tempatProject;
            if (!p || this.tempatBusy) return;
            this.tempatBusy = true;
            try {
              const res = await fetch('/api/projects/' + p.id + '/tempat', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kota: this.tempatValue, gedung: this.tempatGedung }) });
              const json = await res.json().catch(() => ({}));
              if (!res.ok) { alert('Gagal mengubah tempat: ' + (json.error || 'Terjadi kesalahan')); return; }
              p.kota = json.kota || null;
              p.gedung = json.gedung || null;
              if (this.activeProject && this.activeProject.id === p.id) { this.activeProject.kota = p.kota; this.activeProject.gedung = p.gedung; }
              this.tempatProject = null;
            } catch (e) {
              alert('Gagal terhubung ke server.');
            } finally { this.tempatBusy = false; }
          },

          // Tarik dari publikasi: konten hilang dari pemain dan kembali menjadi Draf untuk diperbaiki Pembuat
          async unpublishProject(p) {
            const reason = prompt('Tarik "' + p.title + '" dari publikasi? ' + (p.type === 'GAME' ? 'Soalnya keluar dari Bank Soal dan tidak dimainkan lagi di gedung Logos World' : 'Pemain tidak bisa membukanya lagi') + ' sampai terbit ulang lewat review Pakar dan Ketua.\\n\\nTuliskan alasan untuk Pembuat:');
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

            await this.selectPreviewLevel(1);
            const isGrid = ['WORD_SEARCH', 'CROSSWORD'].includes(this.activeProject?.gameType);
            if (isGrid ? !this.gameData : this.previewQuestions.length === 0) {
              alert('Paket belum berisi soal untuk dicoba.');
              return;
            }
            this.currentQuestionIndex = 0;
            this.showPreview = true;
          },

          // Bacakan materi manual (sama dengan dashboard Pakar)
          speakingIdx: null,
          isReading: false,
          isPaused: false,
          
          stopSpeech() {
            if (window.speechSynthesis) {
              window.speechSynthesis.cancel();
            }
            this.isReading = false;
            this.isPaused = false;
            this.speakingIdx = null;
          },

          speakSection(idx) {
            const sections = this.activeProject?.materialSections || [];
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
            const sections = this.activeProject?.materialSections || [];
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

            submitData(data);
          });
        }
      });
      // ===================== END KPI DASHBOARD COMPONENT =====================
    </script>

    <div class="space-y-8" x-data="ketuaDashboard()">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-primary p-4 md:p-6 rounded-xl shadow-lg border-b-4 border-highlight">
        <div class="flex items-center gap-4">
          <img src="/public/assets/Logo-LogosLAB.png" alt="Logos LAB" class="h-12 w-auto object-contain bg-white p-1 rounded shadow-sm" onerror="this.style.display='none'"/>
          <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">Manajemen Paket Soal & Materi</h2>
          ${tombolPanduan("ketua", "Panduan Ketua Tim", { gelap: true })}
        </div>
        <div class="flex flex-wrap items-center gap-3 md:gap-4">
          <button @click="openCreateModal('GAME')" class="flex-1 md:flex-none bg-accent hover:bg-accent-hover text-white px-4 py-3 md:px-6 rounded-xl text-xs md:text-sm font-bold transition-all transform hover:scale-105 shadow-lg uppercase tracking-widest">
            + TUGASKAN PAKET SOAL
          </button>
          <button @click="openCreateModal('MATERI')" class="flex-1 md:flex-none bg-white/15 hover:bg-white/25 border border-white/30 text-white px-4 py-3 md:px-6 rounded-xl text-xs md:text-sm font-bold transition-all uppercase tracking-widest">
            + TUGASKAN MATERI
          </button>
        </div>
      </div>

      <!-- Peta Isi Kota: isi setiap gedung permainan per tempat -->
      <section x-show="!activeProject" class="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <button type="button" @click="togglePeta()" class="w-full flex items-center justify-between gap-3 px-4 md:px-6 py-4 text-left hover:bg-primary-soft/40 transition-all">
          <div class="flex items-center gap-3 min-w-0">
            <span class="h-10 w-10 shrink-0 rounded-xl bg-primary text-highlight flex items-center justify-center text-lg"><i class="bi bi-map-fill"></i></span>
            <div class="min-w-0">
              <h2 class="text-base md:text-lg font-semibold text-primary uppercase tracking-wider">Peta Isi Kota</h2>
              <p class="text-xs md:text-sm text-slate-500 font-medium">
                <template x-if="jumlahKosong() > 0"><span><span class="font-black text-red-700" x-text="jumlahKosong() + ' gedung kota sekitar'"></span> belum punya paket soal.</span></template>
                <template x-if="jumlahKosong() === 0"><span>Semua gedung kota sekitar sudah punya paket soal.</span></template>
              </p>
            </div>
          </div>
          <i class="bi text-primary text-xl" :class="petaTerbuka ? 'bi-chevron-up' : 'bi-chevron-down'"></i>
        </button>
        <div x-show="petaTerbuka" class="border-t border-slate-100 p-4 md:p-6 bg-slate-50/60">
          <!-- Yerusalem: semua gedung permainan dan Rumah Ibadat -->
          <template x-for="t in petaIsi().filter(t => !t.kota)" :key="'yerusalem'">
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
                <div class="flex items-center gap-2"><i class="bi bi-geo-alt-fill text-primary"></i><span class="font-bold text-primary">Yerusalem</span><span class="hidden sm:inline text-[10px] font-black uppercase tracking-widest text-slate-400">Kota utama</span></div>
                <button type="button" @click="lihatDaftar(t)" class="shrink-0 text-xs font-bold text-primary hover:underline whitespace-nowrap">Lihat paket <i class="bi bi-arrow-right"></i></button>
              </div>
              <div class="grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 divide-slate-100">
                <template x-for="r in t.rows" :key="r.key">
                  <div class="px-4 py-3 flex flex-col gap-2 sm:border-t sm:border-slate-100">
                    <div>
                      <div class="text-sm font-bold text-slate-800 leading-snug" x-text="r.gedung"></div>
                      <div class="text-[10px] font-black uppercase tracking-widest text-slate-400" x-text="r.bentuk"></div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 mt-auto">
                  <span class="inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-bold border"
                    :class="{
                      'bg-green-100 text-green-800 border-green-200': statusIsi(t, r) === 'terbit',
                      'bg-highlight/30 text-primary border-highlight': statusIsi(t, r) === 'proses',
                      'bg-red-100 text-red-800 border-red-200': statusIsi(t, r) === 'kosong',
                      'bg-slate-100 text-slate-600 border-slate-200': statusIsi(t, r) === 'bank',
                    }">
                    <i class="bi" :class="{ 'bi-check-circle-fill': statusIsi(t, r) === 'terbit', 'bi-hourglass-split': statusIsi(t, r) === 'proses', 'bi-exclamation-circle-fill': statusIsi(t, r) === 'kosong', 'bi-collection': statusIsi(t, r) === 'bank' }"></i>
                    <span x-text="labelIsi(t, r)"></span>
                  </span>
                  <button type="button" @click="buatDiSini(t, r)" :title="'Tugaskan ' + (r.gameType ? 'paket ' + r.bentuk + ' untuk ' + r.gedung + ' di ' + t.nama : 'materi untuk Rumah Ibadat')" class="shrink-0 bg-primary-soft text-primary hover:bg-primary/15 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap"><i class="bi bi-plus-lg"></i> Buat di sini</button>
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </template>

          <!-- Kota sekitar: satu baris per kota, kolom Rumah Belajar (Quiz) dan Diskusi Warga (TTS) -->
          <div class="mt-4 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="hidden md:grid grid-cols-[10rem_1fr_1fr_7rem] gap-3 px-4 py-2 bg-slate-50 text-[10px] font-black uppercase tracking-widest text-slate-400">
              <span>Kota sekitar</span><span>Rumah Belajar · Quiz</span><span>Diskusi Warga · TTS</span><span></span>
            </div>
            <template x-for="t in petaIsi().filter(t => t.kota)" :key="t.kota">
              <div class="grid md:grid-cols-[10rem_1fr_1fr_7rem] gap-x-3 gap-y-2 items-center px-4 py-3 border-t border-slate-100">
                <div class="flex items-center justify-between gap-2">
                  <span class="flex items-center gap-2"><i class="bi bi-geo-alt-fill text-highlight"></i><span class="font-bold text-primary" x-text="t.nama"></span></span>
                  <button type="button" @click="lihatDaftar(t)" class="md:hidden text-xs font-bold text-primary hover:underline whitespace-nowrap">Lihat paket <i class="bi bi-arrow-right"></i></button>
                </div>
                <template x-for="r in t.rows" :key="r.key">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="md:hidden w-full text-[10px] font-black uppercase tracking-widest text-slate-400" x-text="r.gedung + ' · ' + r.bentuk"></span>
                  <span class="inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-bold border"
                    :class="{
                      'bg-green-100 text-green-800 border-green-200': statusIsi(t, r) === 'terbit',
                      'bg-highlight/30 text-primary border-highlight': statusIsi(t, r) === 'proses',
                      'bg-red-100 text-red-800 border-red-200': statusIsi(t, r) === 'kosong',
                      'bg-slate-100 text-slate-600 border-slate-200': statusIsi(t, r) === 'bank',
                    }">
                    <i class="bi" :class="{ 'bi-check-circle-fill': statusIsi(t, r) === 'terbit', 'bi-hourglass-split': statusIsi(t, r) === 'proses', 'bi-exclamation-circle-fill': statusIsi(t, r) === 'kosong', 'bi-collection': statusIsi(t, r) === 'bank' }"></i>
                    <span x-text="labelIsi(t, r)"></span>
                  </span>
                  <button type="button" @click="buatDiSini(t, r)" :title="'Tugaskan ' + (r.gameType ? 'paket ' + r.bentuk + ' untuk ' + r.gedung + ' di ' + t.nama : 'materi untuk Rumah Ibadat')" class="shrink-0 bg-primary-soft text-primary hover:bg-primary/15 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap"><i class="bi bi-plus-lg"></i> Buat di sini</button>
                  </div>
                </template>
                <button type="button" @click="lihatDaftar(t)" class="hidden md:inline text-right text-xs font-bold text-primary hover:underline whitespace-nowrap">Lihat paket <i class="bi bi-arrow-right"></i></button>
              </div>
            </template>
          </div>
          <p class="mt-4 text-[11px] text-slate-500 leading-snug"><b>Terbit</b> = sudah dimainkan pemain. <b>Proses</b> = sedang dibuat atau diperiksa. <b>Kosong</b> = gedung kota itu belum bisa dimainkan. <b>Soal Bank saja</b> = gedung Yerusalem tetap memakai soal Bank Soal, tetapi belum ada paket tema untuk dipilih pemain.</p>
        </div>
      </section>

      <!-- List View -->
      <div x-show="!activeProject" id="daftar-proyek-ketua" class="scroll-mt-4">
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
                <option value="title_game">Judul Paket/Materi</option>
                <option value="type_game">Jenis</option>
                <option value="status">Status</option>
                <option value="tempat">Tempat Paket</option>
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
                  <option value="TEKS">TEKS (MATERI)</option>
                  <option value="VIDEO">VIDEO (MATERI)</option>
                  <option value="MANUAL">MANUAL (MATERI)</option>
                </select>
              </template>

              <template x-if="filterKey === 'tempat'">
                <select x-model="filterValue" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                  <option value="">-- Pilih Tempat --</option>
                  ${PILIHAN_TEMPAT.map(t => `<option value="${t.value || 'yerusalem'}">${escapeHtml(t.value ? t.label : 'Yerusalem')}</option>`).join('')}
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
          <p class="md:hidden bg-white px-4 pt-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Geser tabel ke samping <i class="bi bi-arrow-right"></i></p>
          <div x-data="paginasi('ketua-proyek')">
          <div class="overflow-x-auto bg-white">
          <table class="w-full text-left">
            <thead class="bg-slate-50">
              <tr class="text-slate-400 text-xs md:text-sm font-medium uppercase tracking-wider">
                <th class="px-6 py-4 font-black">Judul Paket/Materi</th>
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
                    <div class="text-[10px] text-slate-400 font-bold mt-0.5" x-text="(p.type === 'MATERI' ? '#M' : '#G') + p.id"></div>
                  </td>
                  <td class="px-6 py-5">
                    <span class="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded-lg font-black uppercase border border-slate-200" x-text="p.type === 'MATERI' ? p.materiType : (p.gameType || '-')"></span>${LencanaTempat()}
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
                      <!-- Info proyek bisa diubah saat Draf atau Revisi (sama dengan aturan server; saat Revisi bentuk soal dikunci) -->
                      <template x-if="['DRAFT', 'REVISI_PAKAR', 'REVISI_KETUA'].includes(p.status)">
                        <button @click="editProject(p)" class="bg-primary-soft text-primary hover:bg-primary/15 px-3 py-2 rounded-lg text-xs transition-all font-bold">Edit</button>
                      </template>
                      <template x-if="p.type === 'GAME'">
                        <button @click="openTempat(p)" title="Atur di kota dan gedung mana paket ini dipakai" class="bg-white border border-primary/30 text-primary px-3 py-2 rounded-lg text-xs hover:bg-primary-soft transition-all font-bold whitespace-nowrap"><i class="bi bi-geo-alt"></i> Tempat</button>
                      </template>
                      <template x-if="p.status === 'PUBLISHED'">
                        <button @click="unpublishProject(p)" title="Tarik dari publikasi dan kembalikan menjadi Draf" class="bg-white border border-accent text-accent px-3 py-2 rounded-lg text-xs hover:bg-orange-50 transition-all shadow-sm font-bold whitespace-nowrap"><i class="bi bi-arrow-down-circle"></i> Tarik</button>
                      </template>
                      <button @click="deleteProject(p.id)" class="bg-white border border-error/40 text-error px-3 py-2 rounded-lg text-xs hover:bg-error/10 transition-all font-bold">Hapus</button>
                      <a x-show="!p.type || p.type === 'GAME'" :href="'/dashboard/kanvas/' + p.id" title="Kanvas Rancangan" aria-label="Kanvas Rancangan" class="bg-primary-soft text-primary border border-primary/15 px-3 py-2 rounded-xl text-xs font-black hover:bg-primary/15 transition-all flex items-center justify-center shrink-0"><i class="bi bi-diagram-3 text-base leading-none"></i></a>
                      <button @click="$dispatch('open-chat-drawer', { projectId: p.id, contextType: 'GENERAL', contextTargetId: null, targetName: p.title, userRole: window.USER_ROLE })" title="Diskusi Proyek" class="bg-primary-soft text-primary border border-primary/15 px-3 py-2 rounded-xl text-xs font-black hover:bg-primary/15 transition-all uppercase tracking-widest flex items-center justify-center shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clip-rule="evenodd" /></svg>
                      </button>
                      <!-- Tombol tegas hanya saat proyek menunggu keputusan Ketua; selain itu tombol lembut untuk melihat -->
                      <button @click="openProject(p.id)" :class="['ACCEPTED_PAKAR', 'REVIEW_KETUA'].includes(workflowStatus(p)) ? 'bg-primary text-highlight hover:bg-primary-dark shadow-md' : 'bg-primary-soft text-primary hover:bg-primary/15'" class="px-4 py-2 rounded-lg text-xs font-black transition-all uppercase tracking-widest whitespace-nowrap" x-text="['ACCEPTED_PAKAR', 'REVIEW_KETUA'].includes(workflowStatus(p)) ? 'REVIEW AKHIR' : 'DETAIL'">DETAIL</button>
                    </div>
                  </td>
                </tr>
              </template>
              <template x-if="filteredActiveProjects().length === 0">
                <tr><td colspan="6" class="text-left sm:text-center pl-6 sm:pl-0 py-16 text-slate-400 italic font-bold">
                  <div class="text-4xl mb-3 opacity-30">📭</div>
                  <div class="text-xs uppercase tracking-widest">Tidak ada proyek ditemukan.</div>
                </td></tr>
              </template>
            </tbody>
          </table>
          </div><!-- /overflow-x-auto -->
          ${PaginasiBar("filteredActiveProjects()")}
          </div><!-- /paginasi -->
        </div><!-- /tab-panel -->
      </div><!-- /list view -->


      <!-- Detail View -->
      <div x-show="activeProject" style="display: none;" class="space-y-6">
        <button @click="closeProject()" class="text-slate-500 hover:text-slate-800 mb-4 flex items-center gap-2 font-bold transition-colors">
          ← Kembali ke Dashboard
        </button>

        ${ProjectHeader()}

        <!-- Kotak persetujuan hanya muncul setelah Pakar menyetujui (sama dengan aturan di server: POST /api/projects/:id/review) -->
        <div x-show="!['ACCEPTED_PAKAR', 'REVIEW_KETUA', 'REVISI_KETUA'].includes(workflowStatus(activeProject))" class="bg-white p-6 border-2 border-slate-100 rounded-2xl shadow-sm flex items-start gap-3">
          <i class="bi text-2xl shrink-0" :class="workflowStatus(activeProject) === 'PUBLISHED' ? 'bi-check-circle-fill text-success' : 'bi-hourglass-split text-highlight'"></i>
          <div>
            <p class="font-black text-primary" x-text="workflowStatus(activeProject) === 'PUBLISHED' ? 'Sudah terbit' : (['REVIEW_PAKAR'].includes(workflowStatus(activeProject)) ? 'Menunggu tinjauan Pakar' : 'Sedang dikerjakan Pembuat')"></p>
            <p class="text-sm text-muted mt-1" x-text="workflowStatus(activeProject) === 'PUBLISHED' ? 'Konten ini sudah tampil untuk pemain.' : 'Tombol Setujui & Publish muncul di sini setelah Pakar yang ditugaskan (' + (activeProject?.pakarName || '-') + ') menyetujui. Ketua tidak bisa menerbitkan sebelum ditinjau Pakar.'"></p>
          </div>
        </div>

        <div x-show="['ACCEPTED_PAKAR', 'REVIEW_KETUA', 'REVISI_KETUA'].includes(workflowStatus(activeProject))" class="bg-white p-8 border-2 border-slate-100 rounded-2xl shadow-xl">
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
          <button @click="showPreview = false; stopSpeech()" aria-label="Tutup" class="absolute top-4 right-4 sm:top-5 sm:right-6 bg-transparent border-0 cursor-pointer text-white/70 hover:text-highlight z-10 text-3xl leading-none font-black">&times;</button>
          <div class="bg-primary py-5 px-12 sm:p-6 sm:px-16 text-white font-black text-center uppercase tracking-widest border-b-4 border-highlight text-sm sm:text-base">
            <span x-text="activeProject?.type === 'MATERI' ? 'PREVIEW MATERI: ' : 'PREVIEW SOAL: '"></span> <span x-text="activeProject?.title" class="text-highlight"></span>
          </div>
          <div class="p-8 flex-1 overflow-y-auto bg-slate-50 flex [align-items:safe_center] justify-center">
            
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
                        <div x-data="{ flipped: true }" class="w-full relative min-h-[350px]"><!-- Peninjau: semua kartu langsung terbuka, tidak perlu dibuka berurutan -->
                        
                        <!-- Front of Flashcard -->
                        <div x-show="!flipped" 
                             x-transition:leave="transition-all duration-300 ease-in"
                             x-transition:leave-start="flip-in"
                             x-transition:leave-end="flip-out"
                             @click="flipped = true"
                             class="absolute inset-0 w-full h-full bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col items-center justify-center p-10 md:p-16 bg-gradient-to-br from-primary to-blue-900 text-white cursor-pointer hover:shadow-2xl hover:scale-[1.02] transition-transform">
                           

                           <div class="relative z-10 text-center w-full flex flex-col items-center h-full justify-center">
                             <span class="inline-block bg-accent text-white px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest mb-4 shadow-md" x-text="'KARTU MATERI ' + (idx + 1)"></span>
                             <h2 class="text-2xl md:text-4xl font-black text-center tracking-tight leading-tight" x-text="section.subTitle || 'Sub-Bab ' + (idx + 1)"></h2>
                             <button class="mt-8 flex items-center justify-center gap-2 text-highlight text-sm font-bold animate-bounce bg-white/10 px-6 py-3 rounded-full backdrop-blur-sm border border-white/20 hover:bg-white/20 transition-colors">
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
                            <button @click="speakSection(idx)" class="shrink-0 bg-white/15 hover:bg-white/25 border border-white/30 px-4 py-2 rounded-full transition-colors flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest shadow-md">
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

            <!-- GAME PREVIEW: kunci langsung terlihat (komponen bersama) -->
            ${PreviewSoalPeninjau()}
          </div>
        </div>
      </div>

      <!-- Atur tempat paket (Yerusalem atau kota sekitar); bisa kapan saja, juga setelah terbit -->
      <div x-show="tempatProject" x-cloak @keydown.escape.window="tempatProject = null" class="fixed inset-0 bg-primary/40 backdrop-blur-sm flex items-center justify-center z-[160] p-4" role="dialog" aria-modal="true" aria-labelledby="tempatTitle">
        <div class="bg-white rounded-[2rem] w-full max-w-md shadow-2xl border-4 border-primary overflow-hidden" @click.outside="tempatProject = null">
          <div class="bg-primary p-5 text-white flex justify-between items-center border-b-4 border-highlight">
            <h3 id="tempatTitle" class="font-black uppercase tracking-widest text-sm"><i class="bi bi-geo-alt-fill text-highlight"></i> Tempat Paket Soal</h3>
            <button type="button" @click="tempatProject = null" class="text-white/50 hover:text-white text-2xl" aria-label="Tutup">&times;</button>
          </div>
          <div class="p-6 space-y-4">
            <p class="font-bold text-slate-800" x-text="tempatProject?.title"></p>
            <div>
              <label for="tempatSelect" class="block text-xs font-medium text-slate-400 uppercase tracking-widest mb-2">Kota</label>
              <select id="tempatSelect" x-model="tempatValue" @change="tempatGedung = ''" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                ${PILIHAN_TEMPAT.map(t => `<option value="${t.value}" :disabled="${t.value ? 'true' : 'false'} && !bisaKeKota(tempatProject?.gameType)">${escapeHtml(t.label)}</option>`).join('')}
              </select>
              <label class="block text-xs font-medium text-slate-400 uppercase tracking-widest mb-2 mt-4">Gedung</label>
              <select @change="tempatGedung = $event.target.value" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                  <template x-for="g in pilihanGedung(tempatValue, tempatProject?.gameType)" :key="g.value + g.label">
                    <option :value="g.value" :selected="g.value === tempatGedung" x-text="g.label"></option>
                  </template>
                </select>
              <p class="mt-2 text-xs text-slate-600 leading-snug"><i class="bi bi-info-circle text-primary"></i> <span x-text="'Dimainkan di ' + gedungPaketTim({ type: 'GAME', gameType: tempatProject?.gameType, kota: tempatValue, gedung: tempatGedung }) + '.'"></span></p>
              <p x-show="tempatProject && !bisaKeKota(tempatProject.gameType)" class="mt-1 text-[11px] text-slate-500">Kota sekitar hanya punya gedung Quiz dan TTS, jadi paket ini selalu di Kota Yerusalem.</p>
              <p x-show="tempatProject?.status === 'PUBLISHED'" class="mt-1 text-[11px] text-slate-500">Paket ini sudah terbit: perubahan langsung berlaku di gedung (paling lama sekitar 1 menit). Pembuat dan Pakar mendapat pemberitahuan.</p>
            </div>
            <div class="flex gap-3">
              <button type="button" @click="tempatProject = null" class="flex-1 bg-slate-100 text-slate-600 py-3 rounded-xl font-bold">Batal</button>
              <button type="button" @click="simpanTempat()" :disabled="tempatBusy" class="flex-1 bg-primary text-highlight py-3 rounded-xl font-black uppercase tracking-widest disabled:opacity-60">Simpan</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Create/Edit Modal -->
      <div id="createGameModal" class="fixed inset-0 bg-primary/40 backdrop-blur-sm hidden flex items-center justify-center z-[150] p-4">
        <div class="bg-white rounded-[2rem] w-full max-w-xl max-h-[90vh] shadow-2xl border-4 border-primary flex flex-col overflow-hidden">
          <div class="bg-primary p-6 text-white flex justify-between items-center border-b-4 border-highlight">
            <h3 class="font-black uppercase tracking-widest" x-text="modalType === 'MATERI' ? (editMode ? 'Edit Proyek Materi' : 'Penugasan Materi Baru') : (editMode ? 'Edit Paket Soal' : 'Penugasan Paket Soal Baru')"></h3>
            <button onclick="closeCreateGameModal()" class="text-white/50 hover:text-white text-2xl">&times;</button>
          </div>
          <div class="overflow-y-auto flex-1 p-8">
            <form id="createGameForm" class="space-y-5">
              <input type="hidden" name="id" :value="editProjectData?.id">
              <div>
                <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2" x-text="modalType === 'MATERI' ? 'Judul Materi' : 'Judul Paket (Tema)'"></label>
                <input type="text" name="title" :value="editProjectData?.title" required class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold text-slate-700">
              </div>
              <div>
                <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2" x-text="modalType === 'MATERI' ? 'Deskripsi Materi' : 'Deskripsi Paket'"></label>
                <textarea name="description" :value="editProjectData?.description" class="w-full border-2 border-slate-100 rounded-xl p-4 h-24 focus:border-primary outline-none font-medium text-slate-600 resize-none"></textarea>
                <p x-show="modalType === 'GAME'" class="mt-1 text-[11px] text-slate-500 leading-snug">Untuk paket Word Search, deskripsi ini tampil kepada pemain sebagai keterangan tema di Gulungan Rusak. Untuk bentuk soal lain hanya dibaca tim.</p>
              </div>
              <div>
                <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Instruksi</label>
                <textarea name="instructions" :value="editProjectData?.instructions" class="w-full border-2 border-slate-100 rounded-xl p-4 h-28 focus:border-primary outline-none font-medium text-slate-600 resize-none"></textarea>
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div x-show="modalType === 'GAME'">
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Bentuk Soal</label>
                  <select name="gameType" :value="editProjectData?.gameType" @change="formGameType = $event.target.value; formGedung = ''; if (!bisaKeKota(formGameType)) formKota = ''" :required="modalType === 'GAME'" :disabled="editMode && editProjectData && editProjectData.status !== 'DRAFT'" class="disabled:bg-slate-50 disabled:text-slate-400 w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                    <option value="QUIZ">Quiz</option>
                    <option value="FILL_THE_BLANK">Fill The Blank</option>
                    <option value="WORD_SEARCH">Word Search</option>
                    <option value="CROSSWORD">Teka-Teki Silang (TTS)</option>
                  </select>
                </div>
                <!-- Paket Soal tidak memakai level; nilai lulus disimpan tetap (bawaan 70) -->
                <input type="hidden" name="passPercentage" :value="editProjectData?.passPercentage ?? 70">
                <div x-show="modalType === 'GAME'" class="flex items-end">
                  <p class="text-[11px] text-slate-500 leading-snug">Satu paket = satu tema dan satu bentuk soal. Setelah terbit, soalnya masuk Bank Soal dan dimainkan di gedung Logos World.</p>
                </div>
                <div x-show="modalType === 'MATERI'">
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Jenis Materi</label>
                  <select name="materiType" :value="editProjectData?.materiType" :required="modalType === 'MATERI'" :disabled="editMode && editProjectData && editProjectData.status !== 'DRAFT'" class="disabled:bg-slate-50 disabled:text-slate-400 w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                    <option value="TEKS">Teks (PDF/PPT/Gambar)</option>
                    <option value="VIDEO">Video</option>
                    <option value="MANUAL">Materi Teks Manual (Sub-Bab + Glosarium)</option>
                  </select>
                </div>
              </div>
              <div x-show="modalType === 'GAME'">
                <div class="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Kota</label>
                    <select name="kota" x-model="formKota" @change="formGedung = ''" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                      ${tempatOptions}
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Gedung</label>
                    <select name="gedung" @change="formGedung = $event.target.value" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                  <template x-for="g in pilihanGedung(formKota, formGameType)" :key="g.value + g.label">
                    <option :value="g.value" :selected="g.value === formGedung" x-text="g.label"></option>
                  </template>
                </select>
                  </div>
                </div>
                <p class="mt-1 text-[11px] text-slate-500 leading-snug" x-text="'Setelah terbit, dimainkan di ' + gedungPaketTim({ type: 'GAME', gameType: formGameType, kota: formKota, gedung: formGedung }) + '.' + (bisaKeKota(formGameType) ? ' Gedung yang tampil hanya gedung yang memainkan bentuk soal ini.' : ' Kota sekitar hanya punya gedung Quiz dan TTS.')"></p>
              </div>
              <div x-show="modalType === 'MATERI'" class="rounded-xl bg-primary-soft px-4 py-3 text-xs text-primary leading-snug">
                <i class="bi bi-geo-alt-fill"></i> Setelah terbit, materi ditampilkan di <b>Rumah Ibadat</b>, Kota Yerusalem.
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2" x-text="modalType === 'MATERI' ? 'PIC Pembuat Konten' : 'Pembuat Soal'"></label>
                  <select name="idPembuat" :value="editProjectData?.idPembuat" required class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold bg-white">
                    <option value="">Pilih PIC</option>
                    <template x-if="modalType === 'GAME'">
                      <optgroup label="Pembuat Soal">${pembuatOptions}</optgroup>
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
              <p x-show="editMode && editProjectData && editProjectData.status !== 'DRAFT'" class="text-[11px] text-slate-500 leading-snug -mt-2"><i class="bi bi-info-circle"></i> Sedang direvisi: bentuk soal tidak bisa diubah. Pembuat yang dipilih memperbaiki isinya lalu mengirim ulang ke Pakar. Paket awal dari soal lama perlu dialihkan ke Pembuat Soal di sini sebelum diperbaiki.</p>
              <div>
                <div>
                  <label class="block text-xs md:text-sm font-medium text-slate-400 uppercase tracking-widest mb-2">Deadline</label>
                  <input type="date" name="deadline" :value="editProjectData?.deadline ? new Date(editProjectData.deadline).toISOString().split('T')[0] : ''" class="w-full border-2 border-slate-100 rounded-xl p-4 focus:border-primary outline-none font-bold text-slate-700">
                </div>
              </div>
              <button type="submit" class="w-full bg-primary text-highlight py-4 rounded-xl font-black uppercase tracking-widest shadow-xl hover:bg-primary-dark transition-all">
                <span x-text="editMode ? 'SIMPAN PERUBAHAN' : (modalType === 'GAME' ? 'TUGASKAN PAKET SOAL' : 'TUGASKAN MATERI')"></span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
    ${WordSearchEditorScript()}
    ${WordSearchGameScript()}
    ${CrosswordGameScript()}
  `;
};
