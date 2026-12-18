import { ProjectHeader } from "./ProjectHeader";
import { PaginasiBar } from "./Paginasi";

export const PembuatMateriDashboard = ({ myProjects, publishedProjects, allUsers, analytics }: { myProjects: any[], publishedProjects: any[], allUsers: any[], analytics?: any }) => {
  const myProjectsJson = JSON.stringify(myProjects).replace(/</g, '\\u003c');
  const publishedProjectsJson = JSON.stringify(publishedProjects).replace(/</g, '\\u003c');
  const allUsersJson = JSON.stringify(allUsers).replace(/</g, '\\u003c');
  const analyticsJson = analytics ? JSON.stringify(analytics).replace(/</g, '\\u003c') : 'null';

  return `
    <script id="pembuatMateriProjectsData" type="application/json">${myProjectsJson}</script>
    <script id="pembuatMateriPublishedData" type="application/json">${publishedProjectsJson}</script>
    <script id="pembuatMateriUsersData" type="application/json">${allUsersJson}</script>
    <script id="pembuatMateriAnalyticsData" type="application/json">${analyticsJson}</script>
    <script>
      document.addEventListener('alpine:init', () => {
        Alpine.data('pembuatMateriDashboard', () => ({
          analytics: JSON.parse(document.getElementById('pembuatMateriAnalyticsData').textContent),
          activeProject: null,
          materiContents: [],
          sections: [],
          glossaryItems: [],
          savingSections: false,
          savingGlossary: false,
          showPreview: false,
          showAuditLog: false,
          myProjects: JSON.parse(document.getElementById('pembuatMateriProjectsData').textContent || '[]'),
          publishedProjects: JSON.parse(document.getElementById('pembuatMateriPublishedData').textContent || '[]'),
          allUsers: JSON.parse(document.getElementById('pembuatMateriUsersData').textContent || '[]'),
          activeTab: 'DRAFT',
          menuTab: new URLSearchParams(window.location.search).get('tab') || 'dashboard',
          searchActive: '',
          searchPublished: '',
          uploading: false,
          uploadStatus: '',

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
              if (this.searchActive) {
                return list.filter(p => p.title.toLowerCase().includes(this.searchActive.toLowerCase()));
              }
              return list;
            }
            return list.filter(p => {
              const { key, value, start, end } = this.appliedFilter;
              
              if (this.searchActive && !p.title.toLowerCase().includes(this.searchActive.toLowerCase())) {
                return false;
              }
              
              if (key === 'title_materi') {
                if (!value) return false;
                return p.title?.toLowerCase().includes(value.toLowerCase());
              }
              if (key === 'type_materi') {
                if (!value) return false;
                return p.materiType === value;
              }
              if (key === 'status') {
                if (!value) return false;
                return p.status === value;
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
                this.activeProject = json.data;
                this.materiContents = json.data.materiContents || [];
                if (this.activeProject.materiType === 'MANUAL') {
                  const secRes = await fetch('/api/projects/' + id + '/sections');
                  const secJson = await secRes.json();
                  if (secJson.success) this.sections = secJson.data;

                  const glosRes = await fetch('/api/projects/' + id + '/glossary');
                  const glosJson = await glosRes.json();
                  if (glosJson.success) this.glossaryItems = glosJson.data;
                }
                this.showAuditLog = false;
                this.showPreview = false;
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
            this.sections = [];
            this.glossaryItems = [];
            this.showAuditLog = false;
            this.showPreview = false;
          },

          isReadOnly() {
            if (!this.activeProject) return true;
            return !["DRAFT", "REVISI_PAKAR", "REVISI_KETUA"].includes(this.activeProject.status);
          },

          async handleFileUpload(e) {
            if (this.isReadOnly()) return;
            const files = e.target.files;
            if (!files.length) return;
            
            // Setiap file diunggah ke server (disimpan di public/uploads/materi/), lalu daftar lampiran disimpan
            this.uploading = true;
            const failed = [];
            let added = 0;
            for (let i = 0; i < files.length; i++) {
              const file = files[i];
              this.uploadStatus = 'Mengunggah ' + (i + 1) + ' dari ' + files.length + ': ' + file.name;
              try {
                const form = new FormData();
                form.append('file', file);
                const res = await fetch('/api/projects/' + this.activeProject.id + '/materi-upload', { method: 'POST', body: form });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) { failed.push(json.error || ('"' + file.name + '": gagal diunggah.')); continue; }
                this.materiContents.push(json.data);
                added++;
              } catch (err) {
                failed.push('"' + file.name + '": koneksi terputus saat mengunggah.');
              }
            }
            this.uploading = false;
            this.uploadStatus = '';
            e.target.value = '';
            if (added > 0) await this.saveContents();
            if (failed.length > 0) alert('Sebagian file tidak diunggah:\\n- ' + failed.join('\\n- '));
          },

          addEmbedUrl() {
            const url = (prompt("Masukkan URL Embed (YouTube/Vimeo dll):") || '').trim();
            if (url && !url.startsWith('https://')) {
              alert('Tautan harus diawali https://');
              return;
            }
            if (url) {
              this.materiContents.push({
                contentType: 'EMBED_URL',
                fileUrl: url,
                fileName: url,
                fileSize: 0
              });
              this.saveContents();
            }
          },

          removeContent(idx) {
            if (confirm('Hapus konten ini?')) {
              this.materiContents.splice(idx, 1);
              this.saveContents();
            }
          },

          async saveContents() {
            if (this.isReadOnly()) return;
            const res = await fetch('/api/projects/' + this.activeProject.id + '/materi-content', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(this.materiContents)
            });
            if (!res.ok) {
              const json = await res.json().catch(() => ({}));
              alert('Gagal menyimpan konten: ' + (json.error || 'coba lagi.'));
            }
          },

          addSection() {
            if (this.isReadOnly()) return;
            this.sections.push({ subTitle: '', content: '', sortOrder: this.sections.length });
          },

          removeSection(idx) {
            if (this.isReadOnly()) return;
            if (confirm('Hapus sub-bab ini?')) {
              this.sections.splice(idx, 1);
              this.saveSections();
            }
          },

          async saveSections() {
            if (this.isReadOnly()) return;
            this.savingSections = true;
            const res = await fetch('/api/projects/' + this.activeProject.id + '/sections', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(this.sections)
            });
            if (!res.ok) alert('Gagal menyimpan sub-bab');
            setTimeout(() => { this.savingSections = false; }, 1000);
          },

          addGlossary() {
            if (this.isReadOnly()) return;
            this.glossaryItems.push({ word: '', definition: '' });
          },

          removeGlossary(idx) {
            if (this.isReadOnly()) return;
            if (confirm('Hapus istilah ini?')) {
              this.glossaryItems.splice(idx, 1);
              this.saveGlossary();
            }
          },

          async saveGlossary() {
            if (this.isReadOnly()) return;
            this.savingGlossary = true;
            const res = await fetch('/api/projects/' + this.activeProject.id + '/glossary', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(this.glossaryItems)
            });
            if (!res.ok) alert('Gagal menyimpan glosarium');
            setTimeout(() => { this.savingGlossary = false; }, 1000);
          },

          async submitForReview() {
            if (this.activeProject.materiType === 'MANUAL') {
              // Sama dengan pemeriksaan server: minimal satu sub-bab berisi teks
              if (!this.sections.some(function (sec) { return String(sec.content || '').trim(); })) {
                alert("Proyek materi manual kosong! Harap isi minimal 1 sub-bab.");
                return;
              }
            } else {
              if (this.materiContents.length === 0) {
                alert("Proyek materi kosong! Harap unggah minimal 1 file/konten sebelum disubmit.");
                return;
              }
            }
            if (!confirm('Kirim materi ini ke Pakar? Materi tidak bisa diubah lagi sampai ada catatan revisi.')) return;

            try {
              const res = await fetch('/api/projects/' + this.activeProject.id + '/review', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
              });
              const json = await res.json();
              if (json.success) {
                alert('Berhasil disubmit untuk review!');
                window.location.reload();
              } else {
                alert('Gagal: ' + json.error);
              }
            } catch (err) {
              console.error(err);
              alert('Terjadi kesalahan.');
            }
          }
        }));
      });
    </script>

    <div class="space-y-8" x-data="pembuatMateriDashboard()">
      <!-- Header -->
      <div class="flex items-center justify-between bg-primary p-6 rounded-xl shadow-lg border-b-4 border-highlight">
        <div class="flex items-center gap-4">
          <img src="/public/assets/Logo-LogosLAB.png" alt="Logos LAB" class="h-12 w-auto object-contain bg-white p-1 rounded shadow-sm" onerror="this.style.display='none'"/>
          <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight" x-text="activeProject ? 'Workspace Produksi Materi' : (menuTab === 'dashboard' ? 'Dashboard Analitik' : 'Manajemen Proyek')">Workspace Konten</h2>
        </div>
        <div class="flex items-center gap-4">
           <div class="flex gap-2" x-show="!activeProject && menuTab === 'projects'">
             <a href="/dashboard/pembuat?tab=projects" class="bg-highlight text-primary px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Proyek Saya</a>
           </div>
        </div>
      </div>

      <!-- ANALYTICS WIDGETS -->
      <template x-if="menuTab === 'dashboard' && !activeProject && analytics">
        <div class="space-y-6">
          <!-- SECTION 1: PUBLISHED MATERI METRICS (milik saya & seluruh platform) -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="bg-gradient-to-r from-primary to-blue-600 rounded-2xl p-6 text-white shadow-xl flex items-center justify-between hover:scale-[1.02] transition-transform">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest text-blue-200 mb-1">Materi Saya Dipublish</p>
                <h3 class="text-4xl font-black text-highlight" x-text="analytics.globalStats.myPublishedMaterials"></h3>
              </div>
              <div class="text-5xl opacity-80"><i class="bi bi-journal-text"></i></div>
            </div>
            <div class="bg-gradient-to-r from-accent to-orange-500 rounded-2xl p-6 text-white shadow-xl flex items-center justify-between hover:scale-[1.02] transition-transform">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest text-orange-200 mb-1">Total Materi Dipublish di Platform</p>
                <h3 class="text-4xl font-black" x-text="analytics.globalStats.totalPublishedMaterials"></h3>
              </div>
              <div class="text-5xl opacity-80"><i class="bi bi-globe"></i></div>
            </div>
          </div>

          <!-- SECTION 2: KEY PERFORMANCE INDEX (KPI Creator) -->
          <div class="bg-slate-50 border border-slate-200 rounded-3xl p-6 shadow-sm">
            <div class="flex items-center gap-3 mb-6">
              <span class="h-6 w-1.5 bg-primary rounded-full"></span>
              <h3 class="text-lg font-bold text-primary uppercase tracking-widest">KPI Pembuat Materi</h3>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Materi Dikerjakan</p>
                <p class="text-2xl font-black text-primary" x-text="analytics.creatorKpi.totalAssignedMaterials"></p>
              </div>
              <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Materi Sedang Dikerjakan</p>
                <p class="text-2xl font-black text-accent" x-text="analytics.creatorKpi.activeMaterialsCount"></p>
              </div>
              <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Rata-rata Sampai Terbit</p>
                <p class="text-sm font-black text-green-600 mt-2" x-text="analytics.creatorKpi.avgCompletionTimeFormatted"></p>
              </div>
              <div class="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center">
                <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Rata-rata Revisi per Proyek</p>
                <p class="text-2xl font-black text-accent-hover" x-text="analytics.creatorKpi.avgRevisionCount"></p>
              </div>
            </div>
            <!-- Tabel Peringkat Kecepatan Pengerjaan -->
            <div class="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden" x-data="Object.assign(paginasi('peringkat-pembuat-materi'), { sortAsc: true })">
              <div class="bg-slate-100 p-4 border-b border-slate-200 flex justify-between items-center">
                <h4 class="text-xs font-bold text-primary uppercase tracking-widest">Peringkat Kecepatan Pengerjaan Materi</h4>
                <button @click="sortAsc = !sortAsc; analytics.creatorKpi.speedRankedMaterials.reverse()" class="text-[10px] bg-white border border-slate-300 px-3 py-1.5 rounded-lg font-black uppercase tracking-tighter text-slate-600 hover:bg-slate-50 transition-colors flex items-center gap-2">
                  <i class="bi" :class="sortAsc ? 'bi-sort-numeric-down' : 'bi-sort-numeric-up'"></i>
                  <span x-text="sortAsc ? 'Tercepat -> Terlambat' : 'Terlambat -> Tercepat'"></span>
                </button>
              </div>
              <div>
                <template x-if="analytics.creatorKpi.speedRankedMaterials.length === 0">
                  <div class="p-6 text-center text-xs text-slate-400 font-bold italic">Belum ada materi yang terbit.</div>
                </template>
                <table class="w-full text-left border-collapse" x-show="analytics.creatorKpi.speedRankedMaterials.length > 0">
                  <tbody>
                    <template x-for="(proj, idx) in pgPotong(analytics.creatorKpi.speedRankedMaterials)" :key="proj.id">
                      <tr class="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                        <td class="p-3 pl-4">
                          <span class="w-6 h-6 inline-flex items-center justify-center rounded-full text-[10px] font-black" :class="pgAwal(analytics.creatorKpi.speedRankedMaterials) + idx === 0 && sortAsc ? 'bg-highlight text-primary' : 'bg-slate-100 text-slate-500'" x-text="pgAwal(analytics.creatorKpi.speedRankedMaterials) + idx + 1"></span>
                        </td>
                        <td class="p-3 text-sm font-semibold text-primary" x-text="proj.title"></td>
                        <td class="p-3 text-xs font-bold text-slate-500 text-right pr-4" x-text="proj.durationFormatted"></td>
                      </tr>
                    </template>
                  </tbody>
                </table>
              </div>
              ${PaginasiBar("analytics.creatorKpi.speedRankedMaterials")}
            </div>
          </div>

          <!-- SECTION 3: POPULARITY (materi milik saya) -->
          <div>
            <!-- Top Accessed Materials -->
            <div class="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
              <div class="flex items-center gap-3 mb-4">
                <span class="h-6 w-1.5 bg-accent rounded-full"></span>
                <h3 class="text-sm font-bold text-primary uppercase tracking-widest">Materi Saya Paling Sering Diakses</h3>
              </div>
              <div class="space-y-3">
                <template x-if="analytics.popularityStats.topAccessedMaterials.length === 0">
                  <div class="text-xs text-slate-400 italic">Belum ada data materi.</div>
                </template>
                <template x-for="(mat, i) in analytics.popularityStats.topAccessedMaterials" :key="i">
                  <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div class="flex items-center gap-3">
                      <div class="text-lg opacity-50">📖</div>
                      <h4 class="text-sm font-semibold text-slate-700" x-text="mat.title"></h4>
                    </div>
                    <div class="text-xs font-black bg-orange-100 text-orange-800 px-3 py-1 rounded-full"><span x-text="mat.accessCount"></span>x Diakses</div>
                  </div>
                </template>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- Tab Panel & Project List -->
      <div x-show="menuTab === 'projects' && !activeProject" class="bg-white p-8 rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <!-- Dynamic Filter -->
        <div class="flex flex-wrap items-center gap-3 w-full mb-6 p-4 bg-slate-50/80 rounded-xl border border-slate-200">
          <div class="flex flex-col gap-1 w-48 shrink-0">
            <label class="text-[10px] font-black text-slate-500 uppercase tracking-widest">Kriteria Filter</label>
            <select x-model="filterKey" @change="filterValue=''; filterStart=''; filterEnd=''" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
              <option value="">-- Pilih Kriteria --</option>
              <option value="title_materi">Judul Materi</option>
              <option value="type_materi">Jenis Materi</option>
              <option value="status">Status</option>
              <option value="deadline">Tanggal Deadline</option>
            </select>
          </div>
          <div class="flex flex-col gap-1 flex-1 min-w-[200px]">
            <label class="text-[10px] font-black text-slate-500 uppercase tracking-widest">Nilai Filter</label>
            
            <template x-if="filterKey === 'title_materi'">
              <input type="text" x-model="filterValue" placeholder="Ketik pencarian..." class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
            </template>

            <template x-if="filterKey === 'type_materi'">
              <select x-model="filterValue" class="w-full border-2 border-slate-200 rounded-lg py-2 px-3 text-sm focus:border-primary outline-none font-bold text-slate-700 bg-white shadow-sm">
                <option value="">-- Pilih Jenis Materi --</option>
                <option value="TEKS">TEKS</option>
                <option value="VIDEO">VIDEO</option>
                <option value="MANUAL">MANUAL</option>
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
            <button @click="resetFilter()" class="bg-primary-soft text-primary hover:bg-primary/15 py-2.5 px-4 text-sm font-semibold rounded-lg transition-all uppercase tracking-widest">
              RESET
            </button>
          </div>
        </div>

        <p class="md:hidden px-4 pt-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Geser tabel ke samping <i class="bi bi-arrow-right"></i></p>
        <div x-data="paginasi('pembuat-materi')">
        <div class="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
          <table class="w-full text-left bg-white">
            <thead class="bg-slate-50 border-b-2 border-slate-200">
              <tr class="text-slate-400 text-xs tracking-widest uppercase">
                <th class="px-6 py-4 font-black">Detail Materi</th>
                <th class="px-6 py-4 font-black">Tipe</th>
                <th class="px-6 py-4 font-black">Status</th>
                <th class="px-6 py-4 font-black text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="text-slate-600 divide-y divide-slate-100">
              <template x-for="p in pgPotong(filteredActiveProjects())" :key="p.id">
                <tr class="hover:bg-slate-50/50 transition-colors">
                  <td class="px-6 py-4">
                    <p class="font-black text-primary text-sm md:text-base mb-1" x-text="p.title"></p>
                    <p class="text-xs text-slate-400 font-semibold" x-text="'Deadline: ' + (p.deadline ? new Date(p.deadline).toLocaleDateString('id-ID') : '-')"></p>
                  </td>
                  <td class="px-6 py-4">
                    <span class="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-black tracking-widest border border-emerald-200" x-text="p.materiType"></span>
                  </td>
                  <td class="px-6 py-4">
                    <span class="inline-block whitespace-nowrap px-3 py-1 rounded-full text-[10px] font-black tracking-widest"
                      :class="{
                        'bg-slate-100 text-slate-600 border border-slate-200': p.status === 'DRAFT',
                        'bg-blue-100 text-blue-800 border border-blue-200': p.status === 'REVIEW_PAKAR' || p.status === 'REVIEW_KETUA',
                        'bg-orange-100 text-accent-hover border border-orange-200': p.status === 'REVISI_PAKAR' || p.status === 'REVISI_KETUA',
                        'bg-highlight text-primary border border-highlight': p.status === 'ACCEPTED_PAKAR',
                        'bg-green-100 text-green-800 border border-green-200': p.status === 'PUBLISHED',
                        'bg-red-100 text-red-800 border border-red-200': p.status === 'UNPUBLISHED',
                      }"
                      x-text="p.status.replace(/_/g, ' ')"></span>
                  </td>
                  <td class="px-6 py-4 align-middle">
                    <div class="flex items-center justify-end gap-2">
                      <button @click="$dispatch('open-chat-drawer', { projectId: p.id, contextType: 'GENERAL', contextTargetId: null, targetName: p.title, userRole: window.USER_ROLE })" title="Diskusi Proyek" class="bg-primary-soft text-primary border border-primary/15 px-3 py-2 rounded-xl text-xs font-black hover:bg-primary/15 transition-all uppercase tracking-widest flex items-center justify-center shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clip-rule="evenodd" /></svg>
                      </button>
                      <button x-show="p.status === 'DRAFT' || p.status === 'UNPUBLISHED'" @click="openProject(p.id)" class="bg-primary text-white px-5 py-2 rounded-xl text-xs font-black hover:bg-primary-dark transition-all shadow-md uppercase tracking-widest">KERJAKAN</button>
                      <button x-show="['REVISI_PAKAR', 'REVISI_KETUA'].includes(p.status)" @click="openProject(p.id)" class="bg-accent text-white px-5 py-2 rounded-xl text-xs font-black hover:bg-accent-hover transition-all shadow-md uppercase tracking-widest">PERBAIKI</button>
                      <button x-show="['REVIEW_PAKAR', 'REVIEW_KETUA', 'ACCEPTED_PAKAR', 'PUBLISHED'].includes(p.status)" @click="openProject(p.id)" class="bg-primary-soft text-primary hover:bg-primary/15 border border-primary/15 px-5 py-2 rounded-xl text-xs font-black transition-all uppercase tracking-widest">DETAIL</button>
                    </div>
                  </td>
                </tr>
              </template>
              <template x-if="filteredActiveProjects().length === 0">
                <tr><td colspan="4" class="text-left sm:text-center pl-6 sm:pl-0 py-12 text-slate-400 font-bold">Tidak ada proyek di tab ini.</td></tr>
              </template>
            </tbody>
          </table>
        </div>
        ${PaginasiBar("filteredActiveProjects()")}
        </div><!-- /paginasi -->
      </div>

      <!-- Workspace Editor Materi -->
      <div x-show="activeProject" style="display: none;" class="space-y-6">
        <button @click="closeProject()" class="text-slate-500 hover:text-slate-800 mb-4 flex items-center gap-2 font-bold transition-colors">
          ← Kembali ke Dashboard
        </button>

        ${ProjectHeader({ projectVar: 'activeProject', projectType: 'MATERI' })}

        <div class="bg-white rounded-[2rem] shadow-xl border border-slate-200 overflow-hidden">
          <div class="bg-primary p-6 text-white border-b-4 border-highlight flex justify-between items-center">
            <h3 class="font-black uppercase tracking-widest flex items-center gap-3">
              <span class="text-2xl">📝</span> Editor Konten
            </h3>
            <div class="flex gap-4">
              <button @click="showPreview = true" class="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 uppercase tracking-widest">
                PREVIEW MATERI
              </button>
              <button x-show="!isReadOnly()" @click="submitForReview()" class="bg-accent hover:bg-accent-hover px-6 py-2 rounded-xl text-xs font-black shadow-lg transition-all transform hover:scale-105 flex items-center gap-2 uppercase tracking-widest">
                <i class="bi bi-send-fill"></i> KIRIM KE PAKAR
              </button>
            </div>
          </div>

          <!-- Uploader Area (For TEKS/VIDEO) -->
          <div x-show="activeProject?.materiType !== 'MANUAL'">
            <div class="p-8 bg-slate-50" x-show="!isReadOnly()">
            <div class="bg-white border-2 border-dashed border-primary/20 rounded-2xl p-8 text-center transition-all hover:border-primary/50 hover:bg-primary-soft/50 group relative">
              <input type="file" multiple @change="handleFileUpload" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" :accept="activeProject?.materiType === 'VIDEO' ? '.mp4,.webm' : '.pdf,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.gif'">
              <div class="space-y-4">
                <div class="w-16 h-16 bg-primary-soft text-primary rounded-full flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                  <span class="text-3xl text-primary">↑</span>
                </div>
                <h4 class="text-lg font-black text-primary">Pilih file atau tarik ke sini</h4>
                <p class="text-sm font-semibold text-slate-400 uppercase tracking-widest" x-text="activeProject?.materiType === 'VIDEO' ? 'Mendukung: MP4, WebM (maks. 100 MB per file)' : 'Mendukung: PDF (maks. 20 MB), PPT/PPTX (maks. 30 MB), PNG/JPG/WebP/GIF (maks. 5 MB)'"></p>
                <div x-show="uploading" class="mt-4 text-accent font-bold animate-pulse" x-text="uploadStatus || 'Sedang mengunggah...'"></div>
              </div>
            </div>
            
            <template x-if="activeProject?.materiType === 'VIDEO'">
              <div class="mt-4 flex justify-center">
                <button @click="addEmbedUrl()" class="text-primary font-bold underline hover:text-primary-dark">Atau Tambahkan URL Embed (YouTube)</button>
              </div>
            </template>
          </div>

          <!-- Content List -->
          <div class="p-8 pt-0">
            <h4 class="font-black text-slate-800 uppercase tracking-widest mb-4">Konten Tersimpan (<span x-text="materiContents.length"></span>)</h4>
            <div class="space-y-3">
              <template x-for="(content, idx) in materiContents" :key="idx">
                <div class="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md transition-shadow">
                  <div class="flex items-center gap-4 overflow-hidden">
                    <div class="w-10 h-10 rounded-lg bg-primary-soft flex items-center justify-center text-primary shrink-0 font-bold" x-text="content.contentType"></div>
                    <div class="truncate">
                      <p class="font-bold text-slate-800 truncate" x-text="content.fileName || content.fileUrl"></p>
                      <p class="text-xs text-slate-500 font-semibold" x-text="content.fileSize ? (content.fileSize / 1024 / 1024).toFixed(2) + ' MB' : ''"></p>
                    </div>
                  </div>
                  <button x-show="!isReadOnly()" @click="removeContent(idx)" class="text-red-400 hover:text-red-600 p-2 hover:bg-red-50 rounded-lg transition-colors">
                    <span class="text-xl">&times;</span>
                  </button>
                </div>
              </template>
              <template x-if="materiContents.length === 0">
                <div class="text-center p-8 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 font-bold">
                  Belum ada konten materi.
                </div>
              </template>
            </div>
          </div>
          </div>

          <!-- MANUAL Editor Area -->
          <div x-show="activeProject?.materiType === 'MANUAL'" class="p-4 md:p-8 space-y-8 bg-slate-50">
            <!-- Sections Area -->
            <div>
              <div class="flex justify-between items-center mb-6">
                <h4 class="font-black text-primary uppercase tracking-widest text-lg">📚 Sub-Bab Materi</h4>
                <div class="flex items-center gap-4">
                  <span x-show="savingSections" class="text-sm font-bold text-orange-500 animate-pulse">Menyimpan...</span>
                  <span x-show="!savingSections" class="text-sm font-bold text-green-500">Tersimpan ✓</span>
                </div>
              </div>
              
              <div class="space-y-6">
                <template x-for="(section, idx) in sections" :key="idx">
                  <div class="bg-white rounded-2xl overflow-hidden border-2 border-highlight shadow-md">
                    <div class="bg-primary text-white px-4 py-3 flex justify-between items-center">
                      <span class="font-black uppercase tracking-widest text-sm" x-text="'SUB-BAB ' + (idx + 1)"></span>
                      <button x-show="!isReadOnly()" @click="removeSection(idx)" class="text-white/60 hover:text-red-400 font-bold transition-colors">✕ Hapus</button>
                    </div>
                    <div class="p-4 md:p-6 space-y-4">
                      <div>
                        <label class="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Judul Sub-Bab (Opsional)</label>
                        <input type="text" x-model="section.subTitle" @input.debounce.2000ms="saveSections()" :disabled="isReadOnly()" class="w-full border-2 border-slate-200 rounded-xl px-4 py-2 text-sm focus:border-primary outline-none font-bold" placeholder="Contoh: Pendahuluan">
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Isi Konten</label>
                        <textarea x-model="section.content" @input.debounce.2000ms="saveSections()" :disabled="isReadOnly()" rows="8" class="w-full border-2 border-slate-200 rounded-xl px-4 py-3 text-sm md:text-base leading-relaxed focus:border-primary outline-none" placeholder="Ketik materi Anda di sini..."></textarea>
                      </div>
                    </div>
                  </div>
                </template>
                <button x-show="!isReadOnly()" @click="addSection()" class="w-full bg-white border-2 border-dashed border-primary/30 text-primary hover:border-primary hover:bg-primary-soft py-4 rounded-2xl font-black uppercase tracking-widest transition-all">
                  + TAMBAH SUB-BAB
                </button>
              </div>
            </div>

            <hr class="border-2 border-dashed border-slate-200">

            <!-- Glossary Area -->
            <div>
              <div class="flex justify-between items-center mb-6">
                <h4 class="font-black text-primary uppercase tracking-widest text-lg flex items-center gap-2">
                  <span>📖</span> Glosarium (Istilah Sulit)
                </h4>
                <div class="flex items-center gap-4">
                  <span x-show="savingGlossary" class="text-sm font-bold text-orange-500 animate-pulse">Menyimpan...</span>
                  <span x-show="!savingGlossary" class="text-sm font-bold text-green-500">Tersimpan ✓</span>
                </div>
              </div>
              <p class="text-sm font-bold text-slate-500 mb-6">Istilah di bawah ini akan digarisbawahi pada konten materi dan memunculkan penjelasan saat di-hover/klik oleh pembaca.</p>

              <div class="space-y-3">
                <template x-for="(item, idx) in glossaryItems" :key="idx">
                  <div class="flex flex-col md:flex-row gap-3 items-start md:items-center bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                    <input type="text" x-model="item.word" @input.debounce.2000ms="saveGlossary()" :disabled="isReadOnly()" placeholder="Kata/Istilah" class="w-full md:w-1/3 border-2 border-slate-100 rounded-lg px-3 py-2 text-sm font-bold focus:border-highlight outline-none">
                    <input type="text" x-model="item.definition" @input.debounce.2000ms="saveGlossary()" :disabled="isReadOnly()" placeholder="Definisi/Penjelasan Singkat" class="w-full border-2 border-slate-100 rounded-lg px-3 py-2 text-sm focus:border-highlight outline-none">
                    <button x-show="!isReadOnly()" @click="removeGlossary(idx)" class="shrink-0 bg-red-100 text-red-600 hover:bg-red-200 w-10 h-10 rounded-lg font-black transition-colors">✕</button>
                  </div>
                </template>
                <button x-show="!isReadOnly()" @click="addGlossary()" class="w-full md:w-auto bg-primary-soft text-primary hover:bg-primary/15 px-6 py-3 rounded-xl font-black uppercase tracking-widest transition-all text-xs">
                  + TAMBAH ISTILAH
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Preview Modal -->
      <div x-show="showPreview" style="display:none;" class="fixed inset-0 bg-black/90 flex items-center justify-center z-[100] backdrop-blur-sm p-4">
        <div class="bg-white rounded-3xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden relative shadow-2xl border-4 border-primary">
          <div class="bg-primary p-4 flex justify-between items-center text-white border-b-4 border-highlight">
            <h3 class="font-black uppercase tracking-widest">Preview: <span x-text="activeProject?.title" class="text-highlight"></span></h3>
            <button @click="showPreview = false" class="text-white/50 hover:text-white text-3xl font-black transition-colors">&times;</button>
          </div>
          <div class="flex-1 overflow-y-auto bg-slate-100 p-4 md:p-8 flex flex-col items-center gap-8">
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
        </div>
      </div>
    </div>
  `;
};
