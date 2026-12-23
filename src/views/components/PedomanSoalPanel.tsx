import { tombolPanduan } from "./PanduanTim";
// Kotak "Pedoman Soal" di editor Paket Soal: menampilkan pedoman bentuk soal dan memeriksa isi paket langsung saat diketik.
// Aturannya dari public/js/pedoman-soal.js, sama dengan yang diperiksa server saat paket dikirim ke Pakar.
export const PedomanSoalScript = () => `
  <script>
    (function() {
      const init = () => {
        if (typeof Alpine === 'undefined' || Alpine.store('pedoman_soal_init')) return;
        Alpine.store('pedoman_soal_init', true);
        const modul = import('/public/js/pedoman-soal.js?v=3');

        Alpine.data('pedomanSoal', () => ({
          lines: [],
          errors: [],
          tips: [],
          ready: false,
          failed: false,
          open: true,
          label(issue) {
            return issue.no ? (this.type === 'WORD_SEARCH' ? 'Kata ' : 'Soal ') + issue.no : 'Paket';
          },
          type: '',
          // Dipanggil x-effect: membaca isi paket secara utuh supaya Alpine memeriksa ulang setiap kali ada yang berubah
          periksa(type, items) {
            const copy = JSON.parse(JSON.stringify(items || []));
            modul.then((m) => {
              this.type = type;
              this.lines = m.PEDOMAN[type] || [];
              const hasil = m.checkPaket(type, copy);
              this.errors = hasil.errors;
              this.tips = hasil.tips;
              this.ready = true;
            }).catch(() => { this.failed = true; });
          },
        }));
      };
      if (window.Alpine) init();
      else document.addEventListener('alpine:init', init);
    })();
  </script>
`;

/** typeExpr dan itemsExpr adalah ekspresi Alpine dari editor induk, mis. "'CROSSWORD'" dan "items". */
export const PedomanSoalPanel = (typeExpr: string, itemsExpr: string) => `
  <div x-data="pedomanSoal()" x-effect="periksa(${typeExpr}, ${itemsExpr})" class="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-xl space-y-4">
    <button type="button" @click="open = !open" class="w-full flex flex-wrap items-center justify-between gap-2 text-left">
      <h4 class="text-xs font-black text-primary uppercase tracking-widest flex items-center gap-2 whitespace-nowrap"><i class="bi bi-journal-check text-accent"></i> Pedoman Soal</h4>
      <span class="flex items-center gap-2 ml-auto">
        <span x-show="ready && errors.length" class="whitespace-nowrap text-[10px] font-black px-2 py-0.5 rounded-full bg-red-100 text-red-600" x-text="errors.length + ' perlu diperbaiki'"></span>
        <span x-show="ready && !errors.length" class="whitespace-nowrap text-[10px] font-black px-2 py-0.5 rounded-full bg-green-100 text-green-700">Siap dikirim</span>
        <i class="bi text-slate-400" :class="open ? 'bi-chevron-up' : 'bi-chevron-down'"></i>
      </span>
    </button>
    <div x-show="open" class="space-y-4">
      <p x-show="!ready && !failed" class="text-[11px] font-bold text-slate-400">Memuat pedoman…</p>
      <p x-show="failed" class="text-[11px] font-bold text-red-600">Pedoman gagal dimuat. Muat ulang halaman.</p>
      <ul x-show="ready" class="text-[11px] font-bold text-slate-500 space-y-2 list-disc pl-4">
        <template x-for="line in lines"><li x-text="line"></li></template>
      </ul>
      <div x-show="ready" class="border-t border-slate-100 pt-3 space-y-2">
        <p class="text-[10px] font-black text-slate-500 uppercase tracking-widest">Pemeriksaan Isi Paket</p>
        <p x-show="!errors.length && !tips.length" class="text-[11px] font-bold text-green-700"><i class="bi bi-check-circle"></i> Semua soal sudah sesuai pedoman.</p>
        <ul x-show="errors.length" class="space-y-1 max-h-48 overflow-y-auto custom-scrollbar">
          <template x-for="(e, i) in errors" :key="'e' + i">
            <li class="text-[11px] font-bold text-red-700 bg-red-50 rounded-lg px-3 py-1.5"><span class="font-black" x-text="label(e) + ':'"></span> <span x-text="e.text"></span></li>
          </template>
        </ul>
        <ul x-show="tips.length" class="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
          <template x-for="(t, i) in tips" :key="'t' + i">
            <li class="text-[11px] font-bold text-orange-800 bg-orange-50 rounded-lg px-3 py-1.5"><i class="bi bi-lightbulb"></i> <span class="font-black" x-text="label(t) + ':'"></span> <span x-text="t.text"></span></li>
          </template>
        </ul>
        <p x-show="errors.length" class="text-[10px] font-bold text-slate-400">Yang merah wajib diperbaiki sebelum paket bisa dikirim ke Pakar. Saran oranye boleh dilewati.</p>
        <p>${tombolPanduan("pedoman-soal", "Panduan bentuk soal", { teks: "Penjelasan setiap bentuk soal" })}</p>
      </div>
    </div>
  </div>
`;
