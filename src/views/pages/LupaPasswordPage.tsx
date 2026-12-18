import { MainLayout } from "../layouts/MainLayout";
import { MASA_BERLAKU_MENIT, PANJANG_PASSWORD_MIN } from "../../utils/lupaPassword";

// Halaman "Lupa password" (tahap 14): /lupa-password (minta tautan) dan /reset-password (buat password baru);
// juga halaman kirim ulang email verifikasi (tahap 19).
// Tidak ada data pengguna yang dimasukkan ke HTML; pesan dari server ditampilkan dengan Alpine x-text.
// Token dibaca browser dari alamat halaman, lalu dihapus dari alamat setelah berhasil.

const kerangka = (judul: string, isi: string) => MainLayout({
  title: `${judul} — Logos LAB`,
  children: `
    <style>[x-cloak]{display:none !important}</style>
    <header class="bg-white border-b border-primary-soft">
      <div class="max-w-3xl mx-auto px-5 py-3 flex items-center justify-between gap-3">
        <a href="/" class="flex items-center gap-2 font-black text-primary text-lg"><img src="/public/assets/logo.png" alt="" class="h-8 w-8">Logos LAB</a>
        <a href="/?auth=masuk" class="text-sm font-bold text-primary hover:text-accent">Kembali ke Masuk <i class="bi bi-arrow-right"></i></a>
      </div>
    </header>
    <main class="latar-sorot min-h-[calc(100vh-57px)] px-5 py-10 md:py-16">
      <div class="max-w-md mx-auto bg-white rounded-3xl shadow-xl p-6 md:p-8">${isi}</div>
    </main>`,
});

const kelasInput = "block w-full box-border rounded-xl border border-solid border-slate-200 bg-slate-50 px-4 py-3 text-[15px] text-slate-800 font-[inherit] focus:outline-none focus:border-primary focus:bg-white";
const kelasTombol = "w-full rounded-full border-0 font-[inherit] cursor-pointer bg-accent hover:bg-accent-hover text-white font-black uppercase tracking-wider text-sm py-3 disabled:opacity-60 disabled:cursor-wait";
const kotakPesan = (cond: string, warna: string, ikon: string, teks: string) => `
        <div x-show="${cond}" x-cloak class="flex gap-2 items-start rounded-xl ${warna} px-4 py-3 text-sm mb-4"><i class="bi ${ikon} mt-0.5"></i><span x-text="${teks}"></span></div>`;

const ikonJudul = (ikon: string) => `<div class="w-14 h-14 rounded-2xl bg-primary-soft text-primary flex items-center justify-center text-2xl mb-4"><i class="bi ${ikon}"></i></div>`;

export const LupaPasswordPage = () => kerangka("Lupa Password", `
      <div x-data="mintaTautan()">
        ${ikonJudul("bi-key")}
        <h1 class="text-2xl font-black text-primary m-0 mb-2">Lupa password?</h1>
        <p class="text-slate-600 text-[15px] leading-relaxed m-0 mb-5">Masukkan email akun Logos LAB-mu. Kami kirim tautan untuk membuat password baru (berlaku ${MASA_BERLAKU_MENIT} menit).</p>
        ${kotakPesan("terkirim", "bg-success/10 text-success", "bi-envelope-check", "pesan")}
        ${kotakPesan("galat", "bg-error/10 text-error", "bi-exclamation-circle", "galat")}
        <form x-show="!terkirim" @submit.prevent="kirim()" class="space-y-4">
          <label class="block">
            <span class="block text-sm font-bold text-slate-700 mb-1.5">Email</span>
            <input type="email" x-model="email" required maxlength="255" autocomplete="email" placeholder="nama@email.com" class="${kelasInput}">
          </label>
          <button type="submit" :disabled="memuat" class="${kelasTombol}"><span x-text="memuat ? 'Mengirim…' : 'Kirim Tautan'"></span></button>
        </form>
        <div x-show="terkirim" x-cloak class="space-y-3">
          <a href="/?auth=masuk" class="block text-center rounded-full bg-primary-soft text-primary hover:bg-primary/15 font-black uppercase tracking-wider text-sm py-3">Kembali ke Masuk</a>
          <button type="button" @click="terkirim = false" class="w-full bg-transparent border-0 font-[inherit] cursor-pointer text-sm text-muted hover:text-primary">Belum menerima email? Kirim lagi</button>
        </div>
        <p class="text-xs text-muted mt-6 mb-0 leading-relaxed"><i class="bi bi-google"></i> Mendaftar dengan Google? Akunmu tidak punya password Logos LAB. Masuk dengan ikon Google di jendela Masuk.</p>
      </div>
      <script>
        function mintaTautan() {
          return {
            email: '', memuat: false, terkirim: false, pesan: '', galat: '',
            async kirim() {
              this.memuat = true; this.galat = '';
              try {
                const res = await fetch('/api/auth/lupa-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: this.email }) });
                const data = await res.json().catch(() => ({}));
                if (res.ok) { this.pesan = data.pesan; this.terkirim = true; }
                else this.galat = data.error || 'Gagal mengirim. Coba lagi.';
              } catch (e) { this.galat = 'Tidak tersambung ke server. Periksa internet lalu coba lagi.'; }
              this.memuat = false;
            },
          };
        }
      </script>`);

export const ResetPasswordPage = ({ berlaku }: { berlaku: boolean }) => kerangka("Buat Password Baru", berlaku ? `
      <div x-data="buatPassword()">
        ${ikonJudul("bi-shield-lock")}
        <h1 class="text-2xl font-black text-primary m-0 mb-2">Buat password baru</h1>
        <p x-show="!berhasil" class="text-slate-600 text-[15px] leading-relaxed m-0 mb-5">Minimal ${PANJANG_PASSWORD_MIN} karakter. Setelah disimpan, masuk dengan password baru ini.</p>
        ${kotakPesan("berhasil", "bg-success/10 text-success", "bi-check-circle", "'Password baru tersimpan. Silakan masuk dengan password baru.'")}
        ${kotakPesan("galat", "bg-error/10 text-error", "bi-exclamation-circle", "galat")}
        <form x-show="!berhasil" @submit.prevent="simpan()" class="space-y-4">
          <label class="block">
            <span class="block text-sm font-bold text-slate-700 mb-1.5">Password baru</span>
            <div class="relative">
              <input :type="lihat ? 'text' : 'password'" x-model="password" required minlength="${PANJANG_PASSWORD_MIN}" autocomplete="new-password" class="${kelasInput} pr-12">
              <button type="button" @click="lihat = !lihat" :aria-label="lihat ? 'Sembunyikan password' : 'Lihat password'" class="absolute right-2 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer text-muted hover:text-primary text-lg p-2"><i class="bi" :class="lihat ? 'bi-eye-slash' : 'bi-eye'"></i></button>
            </div>
          </label>
          <label class="block">
            <span class="block text-sm font-bold text-slate-700 mb-1.5">Ulangi password baru</span>
            <input :type="lihat ? 'text' : 'password'" x-model="konfirmasi" required autocomplete="new-password" class="${kelasInput}">
          </label>
          <button type="submit" :disabled="memuat" class="${kelasTombol}"><span x-text="memuat ? 'Menyimpan…' : 'Simpan Password'"></span></button>
        </form>
        <a x-show="berhasil" x-cloak href="/?auth=masuk" class="block text-center rounded-full bg-accent hover:bg-accent-hover text-white font-black uppercase tracking-wider text-sm py-3">Masuk Sekarang</a>
      </div>
      <script>
        function buatPassword() {
          return {
            password: '', konfirmasi: '', lihat: false, memuat: false, berhasil: false, galat: '',
            async simpan() {
              this.galat = '';
              if (this.password.length < ${PANJANG_PASSWORD_MIN}) { this.galat = 'Password baru minimal ${PANJANG_PASSWORD_MIN} karakter.'; return; }
              if (this.password !== this.konfirmasi) { this.galat = 'Konfirmasi password tidak cocok.'; return; }
              this.memuat = true;
              try {
                const token = new URLSearchParams(location.search).get('token') || '';
                const res = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password: this.password, konfirmasi: this.konfirmasi }) });
                const data = await res.json().catch(() => ({}));
                if (res.ok) { this.berhasil = true; this.password = ''; this.konfirmasi = ''; history.replaceState(null, '', '/reset-password'); }
                else this.galat = data.error || 'Gagal menyimpan. Coba lagi.';
              } catch (e) { this.galat = 'Tidak tersambung ke server. Periksa internet lalu coba lagi.'; }
              this.memuat = false;
            },
          };
        }
      </script>` : `
      ${ikonJudul("bi-hourglass-bottom")}
      <h1 class="text-2xl font-black text-primary m-0 mb-2">Tautan tidak berlaku</h1>
      <p class="text-slate-600 text-[15px] leading-relaxed m-0 mb-5">Tautan ini sudah kedaluwarsa (lebih dari ${MASA_BERLAKU_MENIT} menit), sudah pernah dipakai, atau tidak lengkap. Minta tautan baru untuk membuat password.</p>
      <a href="/lupa-password" class="block text-center rounded-full bg-accent hover:bg-accent-hover text-white font-black uppercase tracking-wider text-sm py-3">Minta Tautan Baru</a>`);

// Kirim ulang email verifikasi (tahap 19): /kirim-verifikasi, juga tampil saat tautan verifikasi tidak berlaku.
export const KirimVerifikasiPage = ({ tautanTidakBerlaku = false }: { tautanTidakBerlaku?: boolean } = {}) => kerangka(tautanTidakBerlaku ? "Tautan Verifikasi Tidak Berlaku" : "Kirim Ulang Verifikasi", `
      <div x-data="kirimVerifikasi()">
        ${ikonJudul(tautanTidakBerlaku ? "bi-hourglass-bottom" : "bi-envelope-paper")}
        <h1 class="text-2xl font-black text-primary m-0 mb-2">${tautanTidakBerlaku ? "Tautan verifikasi tidak berlaku" : "Kirim ulang email verifikasi"}</h1>
        <p class="text-slate-600 text-[15px] leading-relaxed m-0 mb-5">${tautanTidakBerlaku
          ? "Tautan ini sudah lewat 24 jam, sudah pernah dipakai, atau tidak lengkap. Kalau akunmu sudah aktif, langsung saja masuk. Kalau belum, minta email verifikasi baru di bawah."
          : "Belum menerima email verifikasi setelah mendaftar? Masukkan email yang kamu pakai saat mendaftar, lalu kami kirim tautan aktivasi yang baru (berlaku 24 jam)."}</p>
        ${kotakPesan("terkirim", "bg-success/10 text-success", "bi-envelope-check", "pesan")}
        ${kotakPesan("galat", "bg-error/10 text-error", "bi-exclamation-circle", "galat")}
        <form x-show="!terkirim" @submit.prevent="kirim()" class="space-y-4">
          <label class="block">
            <span class="block text-sm font-bold text-slate-700 mb-1.5">Email</span>
            <input type="email" x-model="email" required maxlength="255" autocomplete="email" placeholder="nama@email.com" class="${kelasInput}">
          </label>
          <button type="submit" :disabled="memuat" class="${kelasTombol}"><span x-text="memuat ? 'Mengirim…' : 'Kirim Email Verifikasi'"></span></button>
        </form>
        <div class="mt-4">
          <a href="/?auth=masuk" class="block text-center rounded-full bg-primary-soft text-primary hover:bg-primary/15 font-black uppercase tracking-wider text-sm py-3">Ke Halaman Masuk</a>
        </div>
      </div>
      <script>
        function kirimVerifikasi() {
          return {
            email: '', memuat: false, terkirim: false, pesan: '', galat: '',
            async kirim() {
              this.memuat = true; this.galat = '';
              try {
                const res = await fetch('/api/auth/kirim-ulang-verifikasi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: this.email }) });
                const data = await res.json().catch(() => ({}));
                if (res.ok) { this.pesan = data.pesan; this.terkirim = true; }
                else this.galat = data.error || 'Gagal mengirim. Coba lagi.';
              } catch (e) { this.galat = 'Tidak tersambung ke server. Periksa internet lalu coba lagi.'; }
              this.memuat = false;
            },
          };
        }
      </script>`);
