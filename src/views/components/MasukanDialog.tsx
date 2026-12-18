import { JENIS_MASUKAN, PESAN_MAX, PESAN_MIN } from "../../utils/masukan";

// Jendela "Kirim Masukan" (tahap 10), dipakai di dashboard semua peran (Layout) dan di Logos World.
// Tombol pembuka cukup diberi atribut data-masukan-open; perilakunya di /public/js/masukan.js.
// Tamu (belum login) hanya melihat ajakan masuk akun.
export const MasukanDialog = ({ loggedIn, kembali = "/" }: { loggedIn: boolean; kembali?: string }) => `
  <div id="masukan-dialog" class="hidden fixed inset-0 z-[200] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="masukan-title">
    <div class="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white text-slate-800 shadow-2xl p-5 select-text">
      <div class="flex items-center gap-3">
        <span class="h-11 w-11 shrink-0 rounded-2xl bg-highlight text-primary flex items-center justify-center text-xl"><i class="bi bi-megaphone-fill"></i></span>
        <div class="flex-1 min-w-0">
          <h2 id="masukan-title" class="font-extrabold text-lg text-primary leading-tight">Kirim Masukan</h2>
          <p class="text-xs text-slate-500">Laporkan yang rusak, soal yang keliru, atau beri saran untuk tim.</p>
        </div>
        <button type="button" data-masukan-close class="w-9 h-9 shrink-0 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600" aria-label="Tutup"><i class="bi bi-x-lg"></i></button>
      </div>
      ${loggedIn ? `
      <form id="masukan-form" class="mt-4 space-y-4" novalidate>
        <fieldset>
          <legend class="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Jenis</legend>
          <div class="grid grid-cols-3 gap-2">
            ${Object.entries(JENIS_MASUKAN).map(([key, j], i) => `
            <label class="cursor-pointer">
              <input type="radio" name="jenis" value="${key}" class="peer sr-only"${i === 0 ? " checked" : ""}>
              <span class="flex flex-col items-center gap-1 rounded-2xl border-2 border-slate-200 px-2 py-3 text-center text-xs font-bold text-slate-600 peer-checked:border-accent peer-checked:bg-accent/10 peer-checked:text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-primary"><i class="bi ${j.icon} text-xl"></i>${j.label}</span>
            </label>`).join("")}
          </div>
        </fieldset>
        <div>
          <label for="masukan-pesan" class="text-xs font-bold uppercase tracking-widest text-slate-500">Ceritakan</label>
          <textarea id="masukan-pesan" name="pesan" rows="5" minlength="${PESAN_MIN}" maxlength="${PESAN_MAX}" required
            placeholder="Contoh: Di Penjaga Gerbang Domba, soal tentang Zakheus kunci jawabannya keliru."
            class="mt-1 w-full rounded-2xl border-2 border-slate-200 focus:border-primary focus:outline-none px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400"></textarea>
          <p class="mt-1 flex justify-between text-[11px] text-slate-400"><span><i class="bi bi-link-45deg"></i> Alamat halaman ini ikut terkirim.</span><span><span id="masukan-hitung">0</span>/${PESAN_MAX}</span></p>
        </div>
        <p id="masukan-error" role="alert" class="hidden rounded-xl bg-error/10 text-error text-sm font-semibold px-3 py-2"></p>
        <button type="submit" id="masukan-kirim" class="w-full rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-60 text-white py-3 text-sm font-black inline-flex items-center justify-center gap-2"><i class="bi bi-send-fill"></i> <span>Kirim</span></button>
      </form>
      <div id="masukan-sukses" class="hidden mt-5 text-center" role="status">
        <i class="bi bi-check-circle-fill text-5xl text-success"></i>
        <p class="mt-2 font-extrabold text-primary text-lg">Terima kasih!</p>
        <p class="text-sm text-slate-600">Masukanmu sudah diterima tim dan akan ditinjau Ketua Tim.</p>
        <button type="button" data-masukan-close class="mt-4 w-full rounded-xl bg-primary hover:bg-primary-dark text-white py-3 text-sm font-bold">Tutup</button>
      </div>` : `
      <p class="mt-4 text-sm text-slate-600">Masuk akun dulu supaya tim bisa menindaklanjuti masukanmu.</p>
      <a href="/?auth=masuk&kembali=${encodeURIComponent(kembali)}" class="mt-4 w-full rounded-xl bg-accent hover:bg-accent-hover text-white py-3 text-sm font-black inline-flex items-center justify-center gap-2"><i class="bi bi-person-circle"></i> Masuk / Daftar</a>`}
    </div>
  </div>
  <script type="module" src="/public/js/masukan.js?v=1"></script>`;
