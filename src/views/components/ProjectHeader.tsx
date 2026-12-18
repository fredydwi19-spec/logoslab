import { TempatPaketScript } from "./TempatPaket";

export const ProjectHeader = ({ projectVar = 'activeProject', showAuditLogVar = 'showAuditLog', projectType = 'GAME' }: { projectVar?: string; showAuditLogVar?: string; projectType?: string } = {}) => {
  return `
    ${TempatPaketScript()}
    <div x-show="${projectVar}" class="bg-primary rounded-[2rem] p-6 md:p-5 mb-6 shadow-xl relative overflow-hidden border-b-4 border-highlight">
      <!-- Background Decorative Elements -->
      <div class="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl"></div>
      <div class="absolute bottom-0 left-0 w-48 h-48 bg-highlight/10 rounded-full -ml-24 -mb-24 blur-2xl"></div>

      <div class="relative z-10">
        <!-- Top Row: Badges & Preview Button -->
        <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
          <div class="flex flex-wrap gap-2">
            <span class="bg-highlight text-primary px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-[0.2em] shadow-sm" x-text="${projectVar}?.type === 'MATERI' ? ${projectVar}?.materiType : ${projectVar}?.gameType"></span>
            <span class="bg-white/10 backdrop-blur-md text-white border border-white/20 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-[0.2em]" x-text="(${projectVar}?.status === 'PUBLISHED' && ${projectVar}?.levelReviewStatus) ? 'PUBLISHED · LEVEL BARU: ' + ${projectVar}.levelReviewStatus.replace(/_/g, ' ') : ${projectVar}?.status.replace(/_/g, ' ')"></span>
            <span x-show="${projectVar}?.type === 'GAME'" class="bg-white/10 backdrop-blur-md text-white border border-white/20 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-[0.2em]" :title="gedungPaketTim(${projectVar})"><i class="bi bi-geo-alt-fill text-highlight"></i> <span x-text="'Dipakai di ' + gedungPaketTim(${projectVar})"></span></span>
          </div>
          <div class="flex gap-2">
            <button @click="$dispatch('open-chat-drawer', { projectId: ${projectVar}?.id, contextType: 'GENERAL', contextTargetId: null, targetName: 'Diskusi Proyek Utama', userRole: window.USER_ROLE })" class="bg-white/15 border border-white/30 text-white p-2 text-sm.5 text-sm rounded-lg rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-white/25 transition-all active:shadow-none active:translate-y-1 flex items-center gap-2 group">
              <div class="bg-primary-dark text-white rounded-full p-1 group-hover:scale-110 transition-transform">
                 <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clip-rule="evenodd" /></svg>
              </div>
              <span x-text="${projectVar}?.type === 'MATERI' ? 'DISKUSI PROYEK' : 'DISKUSI PAKET'"></span>
            </button>
            <button @click="previewGame()" class="bg-highlight text-primary p-2 text-sm.5 text-sm rounded-lg rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-yellow-400 transition-all shadow-[0_4px_0_rgb(184,134,11)] active:shadow-none active:translate-y-1 flex items-center gap-2 group">
              <div class="bg-primary text-highlight rounded-full p-1 group-hover:scale-110 transition-transform">
                 <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd" /></svg>
              </div>
              <span x-text="${projectVar}?.type === 'MATERI' ? 'PREVIEW MATERI' : 'PREVIEW SOAL'"></span>
            </button>
          </div>
        </div>

        <!-- Middle Row: Title & Description -->
        <div class="mb-6">
          <h1 class="text-base md:text-lg font-bold text-white uppercase tracking-tight mb-2 leading-tight" x-text="${projectVar}?.title"></h1>
          <p class="text-blue-100/70 text-xs md:text-sm font-medium italic leading-relaxed max-w-3xl" x-text="${projectVar}?.description"></p>
        </div>

        <!-- Catatan revisi terbaru: tampil saat proyek dikembalikan untuk diperbaiki -->
        <div x-show="['REVISI_PAKAR', 'REVISI_KETUA'].includes(${projectVar}?.status) && ${projectVar}?.history?.[0]?.statusGiven === 'REVISI'" class="mb-6 bg-white rounded-xl p-4 border-l-4 border-accent shadow-md">
          <div class="flex items-center gap-2 mb-1">
            <i class="bi bi-pencil-square text-accent"></i>
            <span class="text-[10px] font-black text-accent uppercase tracking-widest" x-text="'Catatan revisi dari ' + (${projectVar}?.history?.[0]?.reviewerName || 'peninjau')"></span>
          </div>
          <p class="text-slate-700 text-sm font-medium leading-relaxed whitespace-pre-line" x-text="${projectVar}?.history?.[0]?.feedback"></p>
        </div>

        <!-- Bottom Row: Info Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/10 items-center">
          <!-- Instructions -->
          <div class="lg:col-span-2 bg-white/5 backdrop-blur-sm p-4 rounded-xl border border-white/10 self-stretch">
            <div class="flex items-center gap-2 mb-2">
              <span class="text-highlight"><svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg></span>
              <span class="text-[10px] font-bold text-highlight uppercase tracking-widest">Instruksi Pengerjaan</span>
            </div>
            <p class="text-white text-xs md:text-sm font-medium leading-relaxed" x-text="${projectVar}?.instructions || 'Tidak ada instruksi khusus.'" :class="${projectVar}?.instructions ? '' : 'text-white/50 italic'"></p>
          </div>

          <!-- PIC Info -->
          <div class="space-y-2">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white font-black border border-white/20 shadow-inner text-xs">P</div>
              <div>
                <div class="text-[8px] font-medium text-blue-300 uppercase tracking-widest mb-0.5">PIC PAKAR</div>
                <div class="text-white text-xs md:text-sm font-medium uppercase tracking-tight" x-text="${projectVar}?.pakarName"></div>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white font-black border border-white/20 shadow-inner text-xs">G</div>
              <div>
                <div class="text-[8px] font-medium text-blue-300 uppercase tracking-widest mb-0.5" x-text="${projectVar}?.type === 'MATERI' ? 'PIC PEMBUAT KONTEN' : 'PIC PEMBUAT SOAL'"></div>
                <div class="text-white text-xs md:text-sm font-medium uppercase tracking-tight" x-text="${projectVar}?.pembuatName"></div>
              </div>
            </div>
          </div>

          <!-- Stats & History -->
          <div class="flex flex-col justify-between gap-2 self-stretch">
              <div class="flex items-center justify-between bg-highlight/10 p-3 rounded-xl border border-highlight/20">
                <div>
                   <div class="text-[8px] font-black text-highlight uppercase tracking-widest mb-0.5" x-text="${projectVar}?.type === 'MATERI' ? (${projectVar}?.materiType === 'MANUAL' ? 'SUB-BAB' : 'KONTEN MATERI') : 'TOTAL SOAL'"></div>
                   <div class="text-base font-black text-white leading-none" x-text="${projectVar}?.type === 'MATERI' ? (${projectVar}?.materiType === 'MANUAL' ? ($data.sections?.length ?? ${projectVar}?.materialSections?.length ?? 0) : ($data.materiContents?.length || 0)) : ($data.questions?.length || 0)"></div>
                </div>
                <div class="h-8 w-px bg-highlight opacity-30"></div>
                <div class="text-right">
                   <div class="text-[8px] font-medium text-highlight uppercase tracking-widest mb-0.5">REVISI TERAKHIR</div>
                   <div class="text-[10px] font-medium text-white" x-text="${projectVar}?.history?.length > 0 ? new Date(${projectVar}.history[0].createdAt).toLocaleDateString('id-ID') : '-'"></div>
                </div>
             </div>
             
             <button @click="${showAuditLogVar} = true" class="w-full py-2 bg-white/10 hover:bg-white text-white hover:text-primary rounded-xl font-black uppercase tracking-widest text-[9px] transition-all border border-white/20 flex items-center justify-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                LOG AUDIT REVISI
             </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Audit Log Modal -->
    <div x-show="${showAuditLogVar}" x-cloak x-transition class="fixed inset-0 bg-primary/60 backdrop-blur-md flex items-center justify-center z-[200] p-6">
      <div @click.away="${showAuditLogVar} = false" class="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden border-4 border-white">
        <div class="bg-primary p-5 text-white flex justify-between items-center border-b-8 border-highlight">
          <div class="flex items-center gap-4">
            <div class="h-12 w-12 bg-highlight rounded-2xl flex items-center justify-center shadow-lg transform -rotate-3">
               <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div>
              <h3 class="text-base font-black uppercase tracking-widest">History Log Audit</h3>
              <p class="text-[10px] font-bold text-blue-200 uppercase tracking-[0.2em] mt-1">Rekaman jejak revisi dan persetujuan</p>
            </div>
          </div>
          <button @click="${showAuditLogVar} = false" class="text-white/50 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <div class="p-5 max-h-[60vh] overflow-y-auto space-y-6 custom-scrollbar bg-slate-50">
          <template x-for="log in ${projectVar}?.history || []" :key="log.id">
            <div class="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:border-primary transition-all">
              <div class="absolute left-0 top-0 h-full w-2 transition-all group-hover:w-3" :class="log.statusGiven === 'ACCEPT' ? 'bg-green-500' : 'bg-orange-500'"></div>
              <div class="flex justify-between items-start mb-3">
                <div>
                  <div class="text-[10px] font-black uppercase tracking-[0.2em] mb-1" :class="log.statusGiven === 'ACCEPT' ? 'text-green-600' : 'text-orange-600'" x-text="log.statusGiven"></div>
                  <div class="text-sm font-black text-primary" x-text="log.reviewerName"></div>
                </div>
                <div class="text-[9px] text-slate-400 font-black uppercase tracking-widest bg-slate-50 px-3 py-1 rounded-full" x-text="new Date(log.createdAt).toLocaleString('id-ID')"></div>
              </div>
              <div class="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 italic text-slate-600 text-sm font-bold leading-relaxed" x-text="log.feedback || 'Tidak ada catatan tambahan.'"></div>
              <div class="mt-3 flex items-center gap-2">
                <span class="text-[8px] font-black text-slate-300 uppercase tracking-widest">Role Penilai:</span>
                <span class="text-[8px] font-black text-primary bg-highlight/20 px-2 py-0.5 rounded" x-text="log.reviewerRole"></span>
              </div>
            </div>
          </template>
          
          <template x-if="!${projectVar}?.history || ${projectVar}?.history?.length === 0">
            <div class="text-center py-20">
               <div class="text-6xl mb-4 opacity-20">📜</div>
               <p class="text-slate-400 font-black uppercase tracking-[0.2em] text-xs">Belum ada rekaman log revisi untuk proyek ini.</p>
            </div>
          </template>
        </div>

        <div class="p-5 bg-white border-t border-slate-100 flex justify-center">
           <button @click="${showAuditLogVar} = false" class="bg-primary text-white px-10 py-2 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl hover:bg-primary-dark transition-all">TUTUP LOG</button>
        </div>
      </div>
    </div>
  `;
};
