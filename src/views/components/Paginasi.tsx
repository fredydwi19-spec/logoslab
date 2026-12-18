// Paginasi tabel data di dashboard tim (dipilih 15 / 25 / 50 / 100 baris per halaman).
// Cara pakai di tampilan (Alpine):
//   <div x-data="paginasi('kunci-unik')">
//     <table> ... <template x-for="p in pgPotong(daftarLengkap())"> ... </table>
//     ${PaginasiBar("daftarLengkap()")}
//   </div>
// Nomor urut lanjutan antarhalaman: pgAwal(daftar) + idx + 1. Pilihan jumlah baris diingat browser per kunci.
// Semua nama diawali "pg" agar tidak bentrok dengan data dashboard induk (Alpine menggabungkan cakupan data).

export const PILIHAN_PER_HALAMAN = [15, 25, 50, 100];

/** Skrip global window.paginasi; dimuat di Layout sebelum Alpine. */
export const PaginasiScript = () => `
      <script>
        window.paginasi = function (kunci) {
          var pilihan = ${JSON.stringify(PILIHAN_PER_HALAMAN)};
          var simpan = 'paginasi:' + kunci;
          var awalPer = 15;
          try { var s = Number(localStorage.getItem(simpan)); if (pilihan.indexOf(s) !== -1) awalPer = s; } catch (e) {}
          return {
            pgPilihan: pilihan,
            pgPer: awalPer,
            pgHal: 1,
            pgAturPer: function (n) {
              this.pgPer = Number(n) || 15; this.pgHal = 1;
              try { localStorage.setItem(simpan, String(this.pgPer)); } catch (e) {}
            },
            pgJumlahHal: function (daftar) { return Math.max(1, Math.ceil(((daftar && daftar.length) || 0) / this.pgPer)); },
            // Halaman yang tampil (tetap sah walaupun daftar menyusut karena filter)
            pgHalAktif: function (daftar) { return Math.min(Math.max(1, this.pgHal), this.pgJumlahHal(daftar)); },
            pgAwal: function (daftar) { return (this.pgHalAktif(daftar) - 1) * this.pgPer; },
            pgPotong: function (daftar) { var a = this.pgAwal(daftar); return (daftar || []).slice(a, a + this.pgPer); },
            pgKe: function (daftar, hal) { this.pgHal = Math.min(Math.max(1, hal), this.pgJumlahHal(daftar)); }
          };
        };
      </script>`;

/** Baris paginasi di bawah tabel. Tampil bila daftar lebih dari 15 baris. Menempel di kiri saat tabel digeser di HP. */
export const PaginasiBar = (daftar: string) => `
              <div x-show="(${daftar} || []).length > pgPilihan[0]" class="sticky left-0 flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-solid border-slate-100 bg-white text-xs text-muted">
                <label class="flex items-center gap-2 font-bold">
                  Tampilkan
                  <select :value="pgPer" @change="pgAturPer($event.target.value)" class="border border-solid border-slate-200 rounded-lg px-2 py-1 bg-white text-primary font-black text-xs font-[inherit] cursor-pointer">
                    <template x-for="n in pgPilihan" :key="n"><option :value="n" :selected="n === pgPer" x-text="n"></option></template>
                  </select>
                  data
                </label>
                <span class="font-bold" x-text="(pgAwal(${daftar}) + 1) + '–' + Math.min(pgAwal(${daftar}) + pgPer, (${daftar} || []).length) + ' dari ' + (${daftar} || []).length"></span>
                <div class="flex items-center gap-2">
                  <button type="button" @click="pgKe(${daftar}, pgHalAktif(${daftar}) - 1)" :disabled="pgHalAktif(${daftar}) <= 1" aria-label="Halaman sebelumnya"
                          class="w-8 h-8 rounded-lg border border-solid border-slate-200 bg-white text-primary cursor-pointer font-[inherit] disabled:opacity-40 disabled:cursor-default"><i class="bi bi-chevron-left"></i></button>
                  <span class="font-black text-primary whitespace-nowrap" x-text="'Hal ' + pgHalAktif(${daftar}) + ' / ' + pgJumlahHal(${daftar})"></span>
                  <button type="button" @click="pgKe(${daftar}, pgHalAktif(${daftar}) + 1)" :disabled="pgHalAktif(${daftar}) >= pgJumlahHal(${daftar})" aria-label="Halaman berikutnya"
                          class="w-8 h-8 rounded-lg border border-solid border-slate-200 bg-white text-primary cursor-pointer font-[inherit] disabled:opacity-40 disabled:cursor-default"><i class="bi bi-chevron-right"></i></button>
                </div>
              </div>`;
