import { GarisHias } from "../components/OrnamenAlkitab";
import { escapeHtml, roleLabel } from "../../utils/html";
import { KONFIRMASI_HAPUS } from "../../utils/privasi";

export const ProfilePage = ({ user }: { user: any }) => {
  const foto = user.avatarUrl || user.profilePicture;
  const inisial = String(user.name || user.username || "?").trim().charAt(0).toUpperCase() || "?";
  const pemain = user.role === "USER";
  const punyaPassword = !!user.password; // hanya dipakai untuk menampilkan kolom password; hash tidak pernah ditulis ke HTML
  return `
      <style>
        :root {
          --clr-midnight: #1A237E;
          --clr-orange: #FF5722;
          --clr-soft-grey: #F5F5F5;
        }
        .shield-frame {
          position: relative;
          padding: 8px;
          background: linear-gradient(135deg, #FF5722, #1A237E);
          clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
          width: 140px;
          height: 160px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 10px 20px rgba(0,0,0,0.2);
        }
        .shield-inner {
          background: white;
          width: 100%;
          height: 100%;
          clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .shield-inner img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        
      </style>

      <main class="max-w-4xl mx-auto mt-6 px-6 pb-20">
        <div class="flex flex-col md:flex-row gap-8">
          
          <!-- Sidebar: Info Ringkas -->
          <aside class="w-full md:w-1/3 space-y-6">
            <div class="bg-white p-5 rounded-[32px] shadow-sm border border-slate-100 flex flex-col items-center text-center">
              <div class="shield-frame mb-6">
                <div class="shield-inner">
                  <img id="profile-preview" src="${foto ? escapeHtml(foto) : ""}" alt="Foto profil" class="${foto ? "" : "hidden"}">
                  <span id="profile-initial" class="${foto ? "hidden" : ""} text-5xl font-black text-primary">${escapeHtml(inisial)}</span>
                </div>
              </div>
              <h2 class="text-base font-bold text-slate-800">${escapeHtml(user.name)}</h2>
              <p class="text-sm text-slate-500 font-medium px-3 py-1 bg-slate-100 rounded-full mt-2 uppercase tracking-wider">${escapeHtml(roleLabel(user.role))}</p>
              
              <div class="w-full border-t border-slate-50 mt-8 pt-6">
                <div class="flex justify-between text-sm mb-2">
                  <span class="text-slate-400">Email</span>
                  <span class="text-slate-700 font-medium truncate ml-4">${escapeHtml(user.email)}</span>
                </div>
                <div class="flex justify-between text-sm">
                  <span class="text-slate-400">Bergabung</span>
                  <span class="text-slate-700 font-medium">${new Date(user.createdAt).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</span>
                </div>
              </div>
            </div>
          </aside>

          <!-- Main Content: Form Edit -->
          <div class="flex-1 space-y-8">
            <div class="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100">
              <h1 class="text-lg font-bold text-slate-800 mb-1">Pengaturan Profil</h1>
              <div class="mb-8">${GarisHias("w-40 h-3")}</div>
              
              <form id="profile-form" class="space-y-10">
                <!-- Bagian 1: Identitas -->
                <div class="space-y-6">
                  <h3 class="text-sm font-bold text-slate-400 uppercase tracking-widest flex items-center gap-3">
                    Informasi Dasar
                    <div class="h-px bg-slate-100 flex-1"></div>
                  </h3>
                  
                  <div class="grid grid-cols-1 gap-6">
                    <div class="space-y-2">
                      <label class="text-sm font-bold text-slate-700 ml-1">Nama Lengkap</label>
                      <input type="text" name="name" value="${escapeHtml(user.name)}" placeholder="Nama Anda" required
                        class="w-full px-5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all font-medium">
                    </div>
                    <div class="space-y-2">
                      <label class="text-sm font-bold text-slate-700 ml-1">Ganti Foto Profil</label>
                      <div class="flex items-center gap-4">
                        <label for="profile-picture" class="flex-1 cursor-pointer bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-4 text-center hover:bg-slate-100 transition-colors">
                          <span class="text-sm text-slate-500">Klik untuk unggah foto baru</span>
                          <input type="file" id="profile-picture" name="profile_picture" class="hidden" accept="image/jpeg,image/png,image/webp">
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="pt-6">
                  <button type="submit" id="save-btn" class="w-full bg-accent hover:bg-accent-hover text-white font-bold py-2.5 rounded-2xl shadow-lg shadow-accent/20 transition-all transform hover:-translate-y-1">
                    Simpan Semua Perubahan
                  </button>
                </div>
              </form>
            </div>

            <!-- Ganti password (tahap 17) -->
            <div id="ganti-password" class="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 scroll-mt-24">
              <h2 class="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2"><i class="bi bi-key text-primary"></i> Password</h2>
              ${punyaPassword ? `
              <div x-data="gantiPassword()">
                <p class="text-sm text-slate-600 mb-4">Ganti password secara berkala, minimal 8 karakter. Setelah diganti, akunmu keluar dari perangkat lain; perangkat ini tetap masuk.</p>
                <div x-show="berhasil" x-cloak style="display:none" class="flex items-start gap-2 rounded-2xl bg-success/10 text-success text-sm font-semibold px-4 py-3 mb-4"><i class="bi bi-check-circle mt-0.5"></i><span>Password baru tersimpan. Perangkat lain sudah dikeluarkan dari akunmu.</span></div>
                <button type="button" x-show="!buka" @click="buka = true; berhasil = false" class="inline-flex items-center gap-2 bg-primary-soft text-primary hover:bg-primary/15 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"><i class="bi bi-pencil"></i> Ganti password</button>
                <form x-show="buka" x-cloak style="display:none" @submit.prevent="kirim()" class="space-y-3 rounded-2xl border border-primary-soft bg-primary-soft/40 p-4">
                  <label class="block text-sm font-bold text-slate-700">Password lama
                    <input :type="lihat ? 'text' : 'password'" x-model="lama" required autocomplete="current-password" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white outline-none focus:border-primary font-medium">
                  </label>
                  <label class="block text-sm font-bold text-slate-700">Password baru <span class="font-medium text-slate-500">(minimal 8 karakter)</span>
                    <input :type="lihat ? 'text' : 'password'" x-model="baru" required minlength="8" autocomplete="new-password" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white outline-none focus:border-primary font-medium">
                  </label>
                  <label class="block text-sm font-bold text-slate-700">Ulangi password baru
                    <input :type="lihat ? 'text' : 'password'" x-model="konfirmasi" required autocomplete="new-password" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white outline-none focus:border-primary font-medium">
                  </label>
                  <label class="flex items-center gap-2 text-sm text-slate-600 cursor-pointer"><input type="checkbox" x-model="lihat" class="accent-primary"> Tampilkan password</label>
                  <p x-show="error" x-text="error" class="text-sm font-semibold text-error"></p>
                  <div class="flex flex-wrap gap-2">
                    <button type="submit" :disabled="sibuk" class="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60" x-text="sibuk ? 'Menyimpan...' : 'Simpan password'">Simpan password</button>
                    <button type="button" @click="tutup()" class="bg-white text-primary border border-primary-soft hover:bg-primary-soft px-5 py-2.5 rounded-xl text-sm font-bold">Batal</button>
                  </div>
                  <p class="text-xs text-slate-500 m-0">Lupa password lama? Keluar dulu, lalu pakai <a href="/lupa-password" class="font-bold text-primary underline">Lupa password</a> di jendela Masuk.</p>
                </form>
              </div>` : `
              <p class="text-sm text-slate-600"><i class="bi bi-google text-primary"></i> Akunmu masuk lewat Google, jadi tidak punya password Logos LAB. Keamanan akun diatur di akun Google-mu.</p>`}
            </div>

            <!-- Data & Privasi (tahap 13, UU No. 27/2022): unduh data dan hapus akun -->
            <div id="data-privasi" class="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 scroll-mt-24" x-data="hapusAkun()">
              <h2 class="text-lg font-bold text-slate-800 mb-2">Data &amp; Privasi</h2>
              <p class="text-sm text-slate-600 mb-5">Lihat data apa saja yang kami simpan di <a href="/privasi" class="font-bold text-primary underline">Kebijakan Privasi</a>.${user.privacyAcceptedAt ? ` Kamu menyetujuinya pada ${escapeHtml(new Date(user.privacyAcceptedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }))}.` : ""}</p>
              <a href="/api/akun/data" class="inline-flex items-center gap-2 bg-primary-soft text-primary hover:bg-primary/15 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"><i class="bi bi-download"></i> Unduh data saya</a>
              <p class="text-xs text-slate-500 mt-2">Satu file (.json) berisi akun, skor, XP, jurnal, duel, dan masukanmu. Password tidak ikut.</p>
              <div class="mt-6 pt-6 border-t border-slate-100" x-data="keluarSemua()">
                <h3 class="font-bold text-slate-800 flex items-center gap-2"><i class="bi bi-phone text-primary"></i> Keluar dari semua perangkat</h3>
                <p class="text-sm text-slate-600 mt-1">Pernah masuk di komputer lab atau HP orang lain? Tombol ini mengeluarkan akunmu dari semua perangkat, termasuk perangkat ini. Setelah itu masuk lagi seperti biasa. Mengganti password (di kartu Password atau lewat Lupa password) juga otomatis mengeluarkan perangkat lain.</p>
                <button type="button" x-show="!yakin" @click="yakin = true" class="mt-3 inline-flex items-center gap-2 bg-primary-soft text-primary hover:bg-primary/15 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"><i class="bi bi-box-arrow-right"></i> Keluar dari semua perangkat</button>
                <div x-show="yakin" x-cloak style="display:none" class="mt-3 rounded-2xl border border-primary-soft bg-primary-soft/40 p-4">
                  <p class="text-sm font-bold text-slate-700 m-0">Yakin keluar dari semua perangkat sekarang?</p>
                  <p x-show="error" x-text="error" class="text-sm font-semibold text-error mt-2"></p>
                  <div class="flex flex-wrap gap-2 mt-3">
                    <button type="button" @click="kirim()" :disabled="sibuk" class="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60" x-text="sibuk ? 'Memproses...' : 'Ya, keluarkan semua'">Ya, keluarkan semua</button>
                    <button type="button" @click="yakin = false; error = ''" class="bg-white text-primary border border-primary-soft hover:bg-primary-soft px-5 py-2.5 rounded-xl text-sm font-bold">Batal</button>
                  </div>
                </div>
              </div>
              ${pemain ? `
              <div class="mt-6 pt-6 border-t border-slate-100">
                <h3 class="font-bold text-error flex items-center gap-2"><i class="bi bi-exclamation-octagon"></i> Hapus akun</h3>
                <p class="text-sm text-slate-600 mt-1">Akun dan seluruh datanya (skor, XP, jurnal, duel, kamus kata, masukan) dihapus permanen dan tidak bisa dikembalikan.</p>
                <button type="button" x-show="!buka" @click="buka = true" class="mt-3 bg-white border border-error/40 text-error hover:bg-error/10 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors">Hapus akun saya</button>
                <form x-show="buka" x-cloak @submit.prevent="kirim()" class="mt-4 space-y-3 rounded-2xl border border-error/30 bg-error/5 p-4" style="display:none">
                  <label class="block text-sm font-bold text-slate-700">Ketik <span class="font-black text-error whitespace-nowrap">${KONFIRMASI_HAPUS}</span> untuk mengonfirmasi
                    <input type="text" x-model="konfirmasi" autocomplete="off" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white outline-none focus:border-error font-medium">
                  </label>
                  ${punyaPassword ? `<label class="block text-sm font-bold text-slate-700">Password akunmu
                    <input type="password" x-model="password" autocomplete="current-password" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white outline-none focus:border-error font-medium">
                  </label>` : `<p class="text-xs text-slate-500">Akunmu masuk lewat Google, jadi tidak perlu password.</p>`}
                  <p x-show="error" x-text="error" class="text-sm font-semibold text-error"></p>
                  <div class="flex flex-wrap gap-2">
                    <button type="submit" :disabled="sibuk" class="bg-error hover:bg-error/90 text-white px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60" x-text="sibuk ? 'Menghapus...' : 'Hapus permanen'">Hapus permanen</button>
                    <button type="button" @click="buka = false; error = ''" class="bg-primary-soft text-primary hover:bg-primary/15 px-5 py-2.5 rounded-xl text-sm font-bold">Batal</button>
                  </div>
                </form>
              </div>` : `
              <p class="mt-6 pt-6 border-t border-slate-100 text-sm text-slate-600"><i class="bi bi-info-circle text-primary"></i> Akun tim terkait paket soal dan materi, jadi penghapusannya dilakukan lewat Ketua Tim.</p>`}
            </div>
          </div>

        </div>
      </main>

      <script>
        // Ganti password (Alpine): cek di browser dulu, lalu server memeriksa password lama
        function gantiPassword() {
          return {
            buka: false, lama: '', baru: '', konfirmasi: '', lihat: false, sibuk: false, error: '', berhasil: false,
            tutup() { this.buka = false; this.error = ''; this.lama = ''; this.baru = ''; this.konfirmasi = ''; },
            async kirim() {
              this.error = '';
              if (this.baru.length < 8) { this.error = 'Password baru minimal 8 karakter.'; return; }
              if (this.baru !== this.konfirmasi) { this.error = 'Konfirmasi password tidak cocok.'; return; }
              this.sibuk = true;
              try {
                const res = await fetch('/api/akun/ganti-password', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ passwordLama: this.lama, passwordBaru: this.baru, konfirmasi: this.konfirmasi }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) { this.error = data.error || 'Gagal menyimpan password.'; return; }
                this.tutup();
                this.berhasil = true;
              } catch (e) {
                this.error = 'Terjadi kesalahan koneksi. Coba lagi.';
              } finally {
                this.sibuk = false;
              }
            },
          };
        }
        // Keluar dari semua perangkat (Alpine): setelah berhasil, buka jendela Masuk di beranda
        function keluarSemua() {
          return {
            yakin: false, sibuk: false, error: '',
            async kirim() {
              this.error = '';
              this.sibuk = true;
              try {
                const res = await fetch('/api/akun/keluar-semua', { method: 'POST' });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) { this.error = data.error || 'Gagal memproses. Coba lagi.'; return; }
                window.location.href = '/?auth=masuk';
              } catch (e) {
                this.error = 'Terjadi kesalahan koneksi. Coba lagi.';
              } finally {
                this.sibuk = false;
              }
            },
          };
        }
        // Formulir hapus akun (Alpine): kirim konfirmasi ke server, lalu kembali ke beranda
        function hapusAkun() {
          return {
            buka: false, konfirmasi: '', password: '', sibuk: false, error: '',
            async kirim() {
              this.error = '';
              this.sibuk = true;
              try {
                const res = await fetch('/api/akun/hapus', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ konfirmasi: this.konfirmasi, password: this.password }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) { this.error = data.error || 'Gagal menghapus akun.'; return; }
                alert('Akunmu sudah dihapus. Terima kasih sudah bermain di Logos LAB.');
                window.location.href = '/';
              } catch (e) {
                this.error = 'Terjadi kesalahan koneksi. Coba lagi.';
              } finally {
                this.sibuk = false;
              }
            },
          };
        }
        const form = document.getElementById('profile-form');
        const fileInput = document.getElementById('profile-picture');
        const preview = document.getElementById('profile-preview');
        const saveBtn = document.getElementById('save-btn');

        fileInput.addEventListener('change', function() {
          const file = this.files[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
              preview.src = e.target.result;
              preview.classList.remove('hidden');
              document.getElementById('profile-initial').classList.add('hidden');
            };
            reader.readAsDataURL(file);
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          saveBtn.disabled = true;
          saveBtn.innerText = 'Menyimpan...';

          const formData = new FormData(form);

          try {
            const response = await fetch('/profile/update', {
              method: 'POST',
              body: formData
            });

            if (response.ok) {
              alert('Profil berhasil diperbarui!');
              window.location.reload();
            } else {
              const data = await response.json().catch(() => ({}));
              alert(data.error || 'Gagal memperbarui profil.');
            }
          } catch (error) {
            console.error(error);
            alert('Terjadi kesalahan koneksi.');
          } finally {
            saveBtn.disabled = false;
            saveBtn.innerText = 'Simpan Semua Perubahan';
          }
        });
      </script>
      </main>
  `;
};
