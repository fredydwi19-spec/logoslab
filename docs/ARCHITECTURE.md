# Architecture

> Diisi berdasarkan kode website per 29 Oktober 2026 (branch `main`).
> Teks bertanda **[perlu diisi]** belum bisa diketahui dari kode.

## 01 Gambaran Sistem
```
Browser pengguna → Aplikasi Bun + Elysia (port 8000) → Database MySQL
                         ├→ halaman HTML dibuat di server (TSX) + Alpine.js di browser
                         ├→ API JSON di /api/*
                         └→ Layanan luar: Google Gemini (AI chat), Hugging Face / Pollinations (thumbnail AI),
                            SMTP (email verifikasi), Google OAuth (login)
```

Catatan: percobaan memindahkan sebagian halaman ke React (Agustus 2026) beserta fitur tagging soal, rekomendasi adaptif, dan badge **tidak** ada di `main`. Semuanya disimpan di branch `arsip/main-agustus` dan bisa diambil kembali bila diperlukan.

## 02 Tech Stack
| Bagian | Yang dipakai | Versi |
|--------|--------------|-------|
| Bahasa backend | TypeScript (runtime Bun) | Bun 1.x (lokal 1.4.2), TypeScript 5 |
| Framework backend | Elysia | ^1.4.28 |
| Tampilan (frontend) | Komponen TSX yang dirender jadi HTML di server (`@elysiajs/html`) + Alpine.js | `@elysiajs/html` ^1.4.2, Alpine.js 3.x (CDN) |
| Framework CSS | Tailwind CSS (CDN) + `public/css/style.css` | CDN, versi tidak dikunci |
| Ikon | Bootstrap Icons | ^1.13.1 |
| Grafik 3D (Kota Logos) | Three.js, dimuat dari CDN jsDelivr lewat `importmap` hanya di halaman `/kota` (tidak dipasang lewat bun) | 0.170.0 (versi dikunci di URL) |
| Database | MySQL lewat Drizzle ORM + driver `mysql2` | Drizzle ORM ^0.45.2, drizzle-kit ^0.31.10, mysql2 ^3.22.3 |
| Login | JWT di cookie `auth` (`@elysiajs/jwt`, umur 7 hari), password di-hash dengan bcryptjs, Google OAuth | `@elysiajs/jwt` ^1.4.2, bcryptjs ^3.0.3 |
| Ekspor/impor dokumen | xlsx (impor & template Excel Bank Soal) | ^0.18.5 |
| Email | Nodemailer lewat SMTP | ^8.0.7 |
| AI | Google Gemini (chat), Hugging Face FLUX.1-schnell + Pollinations (thumbnail) | – |
| Hosting | VPS (server sewaan); penyedia belum dipilih | |
| Lingkungan lokal | `bun run dev` → http://localhost:8000 | |

## 03 Struktur Folder
```
src/index.tsx              # Titik awal aplikasi: pasang plugin, daftar route, halaman /dashboard/*
src/db/db.ts               # Koneksi MySQL
src/db/schema.ts           # Semua definisi tabel database
src/routes/                # Satu file per bagian fitur (kotaLive.ts = WebSocket Kota Logos bersama, tanggaLive.ts = ruang Tangga Yakub bersama)
  auth.ts                  #   login, daftar, verifikasi email, Google OAuth
  users.ts                 #   data pengguna
  projects.ts              #   proyek game/materi, review berstatus, soal, materi, thumbnail AI
  bank_soal.ts             #   Bank Soal (API) + impor Excel
  bank_soal_ui.ts          #   halaman Bank Soal
  word_search.ts           #   game Word Search
  crossword.ts             #   game Teka-Teki Silang
  materi.ts                #   progres baca & klaim pencapaian
  dashboard.ts             #   data KPI tim untuk Ketua (`/api/dashboard/kpi-summary`)
  chat.ts                  #   Diskusi Proyek
  quizDuels.ts             #   Quiz Duel
  journals.ts              #   Jurnal Refleksi
  adventure.ts             #   Game Adventure: ambil & simpan cerita per level (hanya tim proyek)
  levels.ts                #   Peta level pemain, sesi main (mulai/cek jawaban/selesai) & penilaian skor per level
  seo.ts                   #   robots.txt, sitemap.xml, dan /favicon.ico
  userDashboard.ts         #   data dashboard pengguna
  ai.ts                    #   Logos AI Assistant
src/services/              # Logika bisnis yang dipakai bersama (dashboardService.ts, streakService.ts)
src/utils/mailer.ts        # Pengirim email
src/utils/materiUpload.ts  # Periksa & simpan lampiran materi (jenis, ukuran, isi awal file), hapus file yang tidak dipakai
src/utils/authCookie.ts    # Pengaturan cookie login `auth` (httpOnly, sameSite, secure, umur 7 hari)
src/views/components/AdventureEditor.tsx, AdventurePreview.tsx  # Editor cerita (Pembuat) dan Preview cerita (Pakar, Ketua, Simulasi Pembuat)
src/utils/adventure.ts     # Aturan cerita Adventure: bentuk scene, pemeriksa alur, scene versi pemain
src/utils/chat.ts          # Aturan obrolan Kota & Tangga: cleanChat (rapikan, potong 120 huruf, ganti tautan, sensor kata kasar), chatAllowed (batas kecepatan), pesan cepat
src/utils/level.ts         # Fungsi bantu level (toLevel, findMissingLevel, shuffled, acak pilihan A–D) dan versi soal tanpa kunci jawaban untuk pemain
src/views/layouts/         # Kerangka halaman (Layout.tsx untuk dashboard, MainLayout.tsx untuk publik)
src/views/components/      # Bagian tampilan: dashboard per peran, editor & player game, widget chat
src/views/pages/           # Halaman penuh: Landing, Profil, Duel, Jurnal, Katalog game & materi, Tangga Yakub (TanggaYakubPage.tsx), Kota Logos (KotaLogosPage.tsx)
src/__tests__/             # Tes (bun test): utils.test.ts (fungsi bantu, tanpa server), users.test.ts & security.test.ts (API; butuh server `bun run dev` yang menyala dan JWT_SECRET di .env)
drizzle/                   # File migrasi database (dibuat otomatis oleh drizzle-kit), dimulai dari 0000_baseline.sql
public/assets/             # Logo dan gambar resmi
public/css/, public/js/    # CSS dan JS global (public/js/tailwind-config.js = warna palet untuk Tailwind; public/js/kota-logos.js = dunia 3D Kota Logos)
public/uploads/            # File yang diunggah pengguna (foto profil di avatars/, lampiran materi di materi/<id proyek>/)
```

## 04 Alur Data
Alur terpenting: proyek konten dari dibuat sampai terbit.
1. Ketua Tim membuat proyek (judul, jenis GAME/MATERI, pembuat, pakar, deadline). Status: `DRAFT`. Server memeriksa isian lewat `validateProjectInput` (`src/routes/projects.ts`): judul wajib (maks. 255), jenis game/materi valid, Pembuat sesuai bidang (`PEMBUAT_GAME` untuk game, `PEMBUAT_MATERI` untuk materi), dan Pakar wajib berperan `PAKAR` (akun sistem `logos_ai` tidak boleh). Aturan yang sama berlaku saat Ketua mengedit proyek DRAFT; PIC yang baru ditunjuk mendapat notifikasi.
2. Pembuat mengisi soal atau materi, lalu klik Kirim. Server mengecek bahwa dia Pembuat yang ditugaskan (`id_pembuat`), statusnya DRAFT/REVISI, dan proyek punya Pakar. Status menjadi `REVIEW_PAKAR`, dan Pakar mendapat notifikasi.
3. Pakar yang ditugaskan (`id_pakar`; Pakar lain ditolak 403) memilih:
   - ACCEPT → `ACCEPTED_PAKAR`, Ketua mendapat notifikasi.
   - REVISI + feedback → `REVISI_PAKAR`, Pembuat mendapat notifikasi, kembali ke langkah 2.
4. Ketua memilih:
   - ACCEPT → `PUBLISHED`, konten tampil untuk publik.
   - REVISI → `REVISI_KETUA`. Setelah diperbaiki, Pembuat mengirim ulang ke `REVIEW_PAKAR`: Pakar memeriksa ulang isi yang berubah, lalu kembali ke langkah 3 (sejak 10 Des 2026; dulu langsung ke `REVIEW_KETUA`). Status `REVIEW_KETUA` tidak dipakai lagi untuk proyek baru, tetapi Ketua tetap bisa memproses proyek lama yang masih berstatus itu.
   - Keputusan Pakar dan Ketua hanya `ACCEPT` atau `REVISI` (lainnya ditolak 400), dan `REVISI` wajib disertai catatan.
5. Setiap keputusan dicatat di tabel `reviews_history` dan notifikasinya di tabel `notifications`. Semua perubahan status lewat satu pintu: `POST /api/projects/:id/review`.
6. Ketua bisa menarik konten yang sudah terbit (`PATCH /api/projects/:id/unpublish`, alasan wajib): status kembali `DRAFT`, `published_level_count` = 0, dan level baru yang sedang dikerjakan dibatalkan. Konten langsung hilang dari pemain; Pembuat bisa memperbaikinya lalu mengirim ulang lewat Pakar dan Ketua. Pembuat dan Pakar mendapat notifikasi berisi alasannya, dan riwayat review mencatat `UNPUBLISH`. Status `UNPUBLISHED` tidak dipakai lagi (dulu membuat proyek buntu). Info proyek hanya bisa diedit Ketua saat `DRAFT`.

**Terbit bertahap (menambah level pada game yang sudah terbit):**
1. Saat proyek terbit, `published_level_count` diisi level tertinggi yang ada.
2. Pembuat Game pemilik proyek memanggil `POST /api/projects/:id/new-level` → `level_review_status = DRAFT`; status proyek tetap `PUBLISHED` (game tetap bisa dimainkan).
3. Pembuat hanya bisa mengubah level di atas `published_level_count` (fungsi `firstEditableLevel` di `src/utils/level.ts`).
4. `POST /api/projects/:id/review` memakai alur yang sama, tetapi yang berubah adalah `level_review_status`. Saat Ketua menerima: `published_level_count` = level tertinggi, `level_review_status` = null.
5. Selain anggota tim proyek (Ketua, Pembuat, Pakar yang ditugaskan), API hanya mengembalikan level ≤ `published_level_count` (fungsi `isProjectTeam`).

## 05 Lingkungan dan Data Rahasia
- Semua password, kunci API, dan pengaturan database disimpan di file `.env`, bukan ditulis langsung di kode.
- File `.env` tidak boleh ikut diunggah ke Git atau dibagikan (sudah tercantum di `.gitignore`).
- `.env.example` berisi nama variabel tanpa nilai rahasia. Variabel yang dipakai kode:
  - Database: `DATABASE_URL`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
  - Login: `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
  - Email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` (opsional: alamat pengirim; kosong = `SMTP_USER`, karena Gmail/SMTP menolak atau menandai spam email dari alamat yang bukan miliknya). Tautan verifikasi di email memakai `SITE_URL` (kosong = `http://localhost:PORT`).
  - AI: `GEMINI_API_KEY`, `HF_TOKEN`
  - Situs: `PORT` (bawaan 8000), `TRUST_PROXY` (`true` hanya jika server berada di belakang Nginx/proxy), `SITE_URL` (alamat utama website untuk sitemap & robots.txt, contoh `https://logoslab.com`; kosong = alamat dari permintaan yang masuk; jika diawali `https://`, cookie login otomatis diberi tanda `Secure` dan header HSTS ikut dikirim)
  - `JWT_SECRET` wajib diisi (buat dengan `openssl rand -hex 32`). Tanpa nilai ini server tidak mau berjalan. Server produksi harus memakai nilai yang berbeda dari laptop.
- **Lokal:** http://localhost:8000
- **Produksi:** belum ada domain. Website akan dipasang di VPS sewaan; alamatnya ditulis di sini setelah domain dibeli.

## 06 Situs Publik
Halaman publik: landing page (`/`), player game (`/play/:id`), viewer materi (`/materi/:id`).
- `robots.txt` memblokir halaman `/dashboard`, `/profile`, `/api`, dan menyebut alamat sitemap. Status: **sudah ada** (`src/routes/seo.ts`).
- `sitemap.xml` berisi daftar halaman publik: `/`, game terbit (`/play/:id`), dan materi terbit (`/materi/:id`), dibuat otomatis dari database. Alamatnya memakai `SITE_URL` dari `.env`. Status: **sudah ada** (`src/routes/seo.ts`).
- Favicon persegi dan `favicon.ico` di folder publik paling atas. Status: **sudah ada**: `public/favicon.ico` (16/32/48 px, disajikan di `/favicon.ico`), `public/favicon.png` (192 px), `public/apple-touch-icon.png` (180 px, latar putih), dibuat dari ikon `public/assets/logo.png`. Tag `<link>`-nya ada di konstanta `FAVICON_TAGS` (`src/utils/html.ts`) dan dipakai di setiap `<head>`.
- Setiap halaman punya `<title>` dan `<meta name="description">` yang jelas. Status: sudah ada di `MainLayout.tsx`; halaman dashboard hanya punya `<title>`.
- Situs terdaftar di Google Search Console. File verifikasi `google....html` jangan dihapus. Status: **belum didaftarkan** (menunggu domain).

## 07 Pertumbuhan Aplikasi
- Satu fitur = satu file di `src/routes/` (API) + komponen di `src/views/`. Jangan menumpuk semua fitur di `src/index.tsx`.
- Ubah struktur database hanya lewat `src/db/schema.ts` → `bun run db:generate` → `bun run db:migrate`. Jangan membuat tabel lewat skrip SQL manual atau langsung di phpMyAdmin.
- Riwayat migrasi dimulai ulang pada 29 Okt 2026 dengan `drizzle/0000_baseline.sql` (seluruh struktur database saat itu). Database baru (misalnya di server) cukup dibuat kosong lalu jalankan `bun run db:migrate`.
- Jangan memakai `drizzle-kit push`: perintah itu akan menghapus tabel yang tidak ada di `schema.ts`. Database laptop masih menyimpan 8 tabel sisa versi Agustus (`tags`, `user_badges`, dll.) yang sengaja dibiarkan.
- Jangan mengubah kode lewat skrip tambal (`fix_*.cjs`) yang menimpa baris tertentu. Ubah file sumbernya langsung.
- Data yang akan dihitung (skor, durasi, benar/salah) disimpan di kolom biasa, bukan sebagai teks JSON.
- **Escape HTML di server:** pakai `escapeHtml` dari `src/utils/html.ts` untuk setiap data pengguna/database yang dimasukkan ke HTML dengan `${...}` (dipakai di `Layout.tsx`, `MainLayout.tsx`, `Navbar.tsx`, `LandingPage.tsx`, `EditProfile.tsx`, `UserDashboard.tsx`, `KetuaTimAllProjects.tsx`, kartu game/materi, dan judul halaman `/play` & `/materi`).
  - Data JSON yang ditaruh di `<script>` wajib `JSON.stringify(...).replace(/</g, '\\u003c')` agar teks seperti `</script>` tidak bisa menutup tag.
  - Di browser, `x-html` hanya boleh menerima teks yang sudah di-escape: `renderFTB` (escape teks soal lalu ganti kata jawaban dengan kotak isian lewat pencocokan teks biasa, bukan regex), `applyTooltips` (definisi glosarium di-escape), `parseMarkdown` widget AI (escape sebelum `marked`), `formatAiMessage` Diskusi Proyek.
- **Lampiran materi (`src/utils/materiUpload.ts`):** file diunggah satu per satu lewat `POST /api/projects/:id/materi-upload` (form `file`; hanya Pembuat Materi pemilik proyek, saat Draf/Revisi) dan disimpan di `public/uploads/materi/<id proyek>/<uuid>.<ext>` (nama dibuat server). Yang diterima, menurut ekstensi **dan** isi awal file (magic bytes, jadi HTML yang diganti nama `.pdf` ditolak): PNG/JPG/WebP/GIF maks. 5 MB, PDF maks. 20 MB, PPT/PPTX maks. 30 MB, MP4/WebM maks. 100 MB. Materi `VIDEO` hanya menerima video; materi lain hanya dokumen dan gambar. HTML, JS, SVG, dan jenis lain ditolak. Lalu daftar lampiran disimpan lewat `POST /api/projects/:id/materi-content` (maks. 50): file harus alamat hasil unggah untuk proyek yang sama, filenya ada, dan jenisnya cocok (fungsi `materiContentError`); data base64 tidak diterima lagi. `EMBED_URL` wajib `https://`. File yang dikeluarkan dari daftar (atau diunggah tapi tidak disimpan) dihapus dari folder saat daftar disimpan, dan seluruh folder dihapus saat proyek dihapus. File di `public/uploads/` bisa dibuka siapa pun yang tahu alamatnya (nama acak, sulit ditebak). Batas ukuran permintaan bawaan Bun 128 MB; di belakang Nginx atur `client_max_body_size 110m;` agar video 100 MB tidak ditolak Nginx.
- **Materi tidak bisa dikirim kosong:** materi `MANUAL` wajib punya minimal satu sub-bab berisi teks; `TEKS`/`VIDEO` minimal satu file atau tautan.
- **Login dari halaman lain:** hanya halaman depan yang punya jendela login. `/?auth=masuk` atau `/?auth=daftar` membukanya otomatis (`public/js/main.js`); `kembali=<alamat>` membuat pengguna kembali ke halaman asal setelah login. Alamat `kembali` hanya dipakai jika diawali `/` tetapi bukan `//`, dan tanpa spasi, `\`, atau karakter kontrol (mencegah pengalihan ke situs lain); selain itu dipakai `redirect` dari server.
- **Contoh soal halaman depan:** route `/` memilih satu soal acak (`ORDER BY RAND()`) dari Level 1 Quiz terbit terbaru dan mengirimnya lewat `publicQuizQuestion` (tanpa kunci dan penjelasan) sebagai JSON dengan `<` di-escape; isinya ditampilkan dengan `x-text`. Saat pengunjung memilih jawaban, browser memanggil `POST /api/projects/:id/levels/1/start` lalu `/answer` seperti permainan biasa, jadi penilaian tetap di server. Sesi main yang tidak diselesaikan ini dihapus otomatis setelah 24 jam (`cleanupStaleAttempts`). Jumlah "kali dimainkan" di kartu game dihitung dari `game_play_logs` per proyek.
- **Angka yang ditampilkan ke publik harus asli.** Statistik halaman depan dihitung di route `/` (`src/index.tsx`) lalu dikirim ke `LandingPage` dan ditulis di atribut `data-count`; `public/js/main.js` hanya menganimasikan angka itu dari 0. Jangan menambah angka dasar atau persentase karangan. Statistik tetap memakai join ke `projects`, jadi log milik proyek yang sudah dihapus tidak dihitung. `game_play_logs` dikosongkan pada 10 Des 2026 (43 baris, sebagian besar dari uji coba) atas persetujuan pemilik proyek. Satu baris ditambahkan setiap kali halaman `/play/:id` dibuka, termasuk oleh browser uji, jadi uji coba di server live menambah angka publik; uji di server lokal saja.
- **Waktu "sekarang" ke kolom `timestamp`:** pakai `sql`NOW()`` dari `drizzle-orm`, jangan `new Date()`. Database menyimpan jam lokal (server +08:00), sedangkan Drizzle mengirim `Date` sebagai jam UTC, sehingga hasilnya meleset 8 jam dari `created_at` yang diisi MySQL. Untuk batas waktu, hitung juga di MySQL (contoh: `NOW() - INTERVAL 24 HOUR`).
  - Kolom waktu yang punya nilai bawaan (`defaultNow()`), seperti `played_at` di `game_play_logs`, cukup tidak diisi saat insert.
- Tabel lama `game_questions_bank` tidak dipakai lagi: sejak 30 Okt 2026 tidak ada kode yang menulis atau membacanya (sebelumnya terisi ganda setiap kali soal Fill the Blank disimpan; 53 baris lama dibiarkan). Bank Soal di menu memakai `bank_soal_quiz`, `bank_soal_ftb`, dan `bank_soal_tts`.
- Jangan menambah library, framework, atau layanan baru tanpa memperbarui file ini.

## 08 Aturan Keamanan yang Sudah Diterapkan
- **Login:** JWT di cookie `auth`, ditandatangani dengan `JWT_SECRET` dari `.env` (wajib; tidak ada nilai cadangan di kode). Isi sesi: `id`, `role`, `username`, `name`, `email`, `avatarUrl`.
- **Cookie login (`src/utils/authCookie.ts`):** semua tempat yang memasang cookie `auth` (login biasa, login Google, simpan profil) memakai `authCookieOptions(token)`: `HttpOnly` (tidak bisa dibaca JavaScript), `SameSite=Lax` (tidak ikut terkirim pada POST dari situs lain), `Secure` jika `SITE_URL` diawali `https://` (hanya lewat HTTPS), umur 7 hari, path `/`. Jangan memasang cookie `auth` dengan pengaturan sendiri.
- **Header keamanan (`SECURITY_HEADERS` di `src/index.tsx`):** dipasang lewat `onRequest` untuk semua balasan (halaman, API, file statis, 404): `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` + `Content-Security-Policy: frame-ancestors 'self'` (halaman hanya boleh dimuat dalam iframe situs sendiri; PDF materi tetap bisa tampil di iframe dashboard), `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (kamera, mikrofon, lokasi dimatikan), dan `Strict-Transport-Security` hanya jika `SITE_URL` https. CSP lengkap untuk skrip belum dipasang karena Tailwind CDN dan Alpine.js butuh skrip inline/eval; bisa ditambah setelah Tailwind dibuat dengan CLI. Jangan menambah header yang sama lagi di Nginx agar tidak dobel.
- **Batas percobaan login (`src/services/loginLimiter.ts`):** 5 kali gagal untuk akun + IP yang sama dalam 15 menit → dikunci 15 menit; 20 kali gagal dari satu IP (akun apa saja) → IP itu dikunci 15 menit. Balasan 429 dengan header `Retry-After`. Akun tidak dikunci untuk semua IP, agar orang lain tidak bisa sengaja mengunci akun pengguna lain. Data disimpan di memori server (hilang saat restart; cukup untuk satu server). Pesan gagal sama untuk akun tidak ada dan password salah, dan bcrypt tetap dijalankan (hash tiruan) agar waktu balasan tidak membocorkan akun mana yang ada. Di belakang Nginx isi `TRUST_PROXY=true` agar IP diambil dari nilai terakhir `X-Forwarded-For`.
- **Pesan error:** browser hanya menerima pesan umum ("Terjadi kesalahan di server", atau "Data yang dikirim tidak lengkap atau tidak sesuai" untuk data yang salah bentuk, status 422/400). Detail error dan stack trace hanya dicatat di log server (`onError` di `src/index.tsx`). Penolakan biasa (422, 400, 401, 403) dicatat satu baris saja, contoh `[Ditolak 422] POST /api/auth/login`; rincian lengkap hanya untuk error server (500), contoh `[Error UNKNOWN] GET /api/...`. Route tidak boleh mengirim `err.message` ke browser.
- **`/users`:** hanya Ketua Tim (login + role dicek di server). Hash password tidak pernah dikirim. `/users/count` publik, hanya berisi jumlah pengguna.
- **Logos AI (`POST /api/ai/chat`):** hanya pengguna yang login (semua peran). Tanpa login ditolak 401, agar kuota `GEMINI_API_KEY` tidak dipakai orang luar.
- **Sampul AI (`POST /api/projects/generate-thumbnail`):** semua route `/api/projects` wajib login (kecuali `GET /api/projects/:id`). Sampul AI hanya untuk Ketua Tim, Pembuat Game, dan Pembuat Materi; Pakar dan pemain ditolak 403. Judul maksimal 200 karakter. Per Des 2026 belum ada tampilan yang memanggilnya (sisa versi React di `arsip/main-agustus`).
- **Isi materi (`/api/projects/:id/materi-content`, `/sections`, `/glossary`):** membaca (GET) hanya untuk tim proyek (`isProjectTeam`), atau semua pengguna login jika materi sudah `PUBLISHED` (fungsi `materiReadDenied`). Menyimpan (POST) hanya Pembuat Materi yang ditugaskan di proyek itu (`idPembuat`), dan hanya saat DRAFT/REVISI.
- **Diskusi Proyek (`/api/projects/:id/chats`, `/api/chats/*`):** hanya Ketua serta Pembuat/Pakar yang ditugaskan di proyek. Ubah komentar menjadi catatan revisi hanya Pakar dan Ketua.
- **Jurnal:** pengguna hanya bisa melihat dan menghapus jurnal miliknya sendiri. `POST /api/journals/create` hanya untuk game/materi `PUBLISHED`; judul diambil dari proyek (bukan dari browser); isi wajib, maksimal 5000 karakter. XP +20 hanya jika belum ada jurnal pemain itu untuk proyek yang sama dengan panjang ≥ 50 karakter (konstanta `JOURNAL_XP*` di `journals.ts`), ditambahkan dalam satu transaksi dengan simpan jurnal.
- **Upload foto profil:** hanya JPG/PNG/WebP, maksimal 2 MB, nama file dibuat ulang oleh server (`avatar-<id>-<waktu>.<ext>`).
- **Nilai minimal lulus level:** server hanya menerima angka bulat 1–100.
- **Isi game yang belum terbit:** detail proyek, Word Search, dan TTS hanya bisa dibuka anggota tim proyek jika belum terbit; pemain hanya menerima level yang sudah terbit.
- **Level terbit dikunci:** simpan soal, simpan grid, dan Generate Soal menolak level ≤ `published_level_count` ("Level N sudah terbit dan dikunci").
- **Tambah Level Baru:** hanya Pembuat Game pemilik proyek, hanya pada game `PUBLISHED`, dan tidak bisa dimulai dua kali.
- **Kunci jawaban tidak dikirim ke pemain:** untuk pemain dan pengunjung, `GET /api/projects/:id` mengirim Quiz tanpa `correctAnswer`/`explanation`, FTB tanpa `fullText`/`answers` (diganti `parts`: potongan teks dan kotak isian, plus `blankCount`), dan TTS tanpa `answer`/`explanation` (diganti `length`). `GET /api/crossword/:id` untuk pemain juga tanpa huruf di `gridData`. Anggota tim proyek tetap menerima data lengkap untuk editor dan Preview. Fungsi bantunya `publicQuizQuestion`, `publicFtbQuestion`, `publicCrosswordClues`, `publicCrosswordGrid` di `src/utils/level.ts`.
- **Sesi main (`level_attempts`) dan skor dihitung di server:**
  1. `POST /api/projects/:id/levels/:level/start` membuat sesi (`attemptId`, UUID) dan mengirim soal level itu (tanpa kunci). Urutan soal Quiz dan FTB diacak setiap kali level dimulai (`shuffled` di `src/utils/level.ts`, Fisher–Yates); penilaian tetap per ID soal sehingga urutan tidak memengaruhi skor. Pilihan A–D tiap soal Quiz juga diacak (`randomOptionOrder` + `arrangeOptions`); urutannya disimpan di sesi sebagai `optionOrder` (mis. `"CADB"` = A tampil adalah C asli). Di `/answer`, huruf dari pemain diterjemahkan ke huruf asli (`toOriginalLetter`) sebelum disimpan, dan `correctAnswer` dikirim balik dalam huruf tampil (`toShownLetter`). Contoh soal di halaman depan menampilkan urutan asli, jadi browser mencocokkan huruf dengan soal di sesi lewat teks pilihan. Level harus terbit dan terbuka (Level 1, atau level sebelumnya lulus dengan nilai ≥ `pass_percentage`); pengunjung tanpa login hanya Level 1.
  2. `POST /api/projects/:id/levels/:level/answer` (`attemptId` + `questionId`/`clueIndex` + `answer`) mengecek satu jawaban dan membalas benar/salah. Quiz & FTB: hanya **jawaban pertama** yang dicatat (menjawab ulang tidak mengubahnya); kunci dan penjelasan baru dikirim setelah menjawab. TTS: boleh mencoba lagi; jawaban dan penjelasan hanya dikirim jika benar.
  3. `POST /api/projects/:id/levels/:level/finish` (`attemptId`, Word Search menambah `foundWords`) menilai dari jawaban yang tercatat di sesi, lalu menutup sesi (tidak bisa dipakai lagi). Pemain login: skor disimpan ke `user_scores` (kolom `level`). Pengunjung: hasil dikirim dengan `needLogin: true` tanpa disimpan. Angka skor dari browser selalu diabaikan.
  - **XP:** `finish` untuk pemain login menambah `users.total_xp` sebesar `max(0, skor - skor terbaik sebelumnya di level itu)`, dalam satu transaksi dengan penyimpanan `user_scores`. Balasan berisi `previousBest` dan `xpEarned`. Semua tampilan XP membaca `users.total_xp`, bukan menjumlahkan `user_scores`.
  - Sesi hanya bisa dipakai pemiliknya (sesi pengunjung tidak bisa dipakai akun lain, dan sebaliknya).
  - **Tangga Yakub** (`/play/:id/tangga`, `src/views/pages/TanggaYakubPage.tsx`, gambar memakai Canvas bawaan browser tanpa library): `start` dengan body `{ mode: "TANGGA" }` (wajib login, hanya Quiz) membuat sesi bertanda `mode: "TANGGA"` di kolom `answers`. `POST /api/projects/:id/levels/:level/tangga-bots` (`attemptId`, `questionId`) mengembalikan huruf pilihan 9 bot (huruf tampil) dari `planBots` di `src/utils/tangga.ts` (peluang benar per bot `BOT_ACCURACY`); hasilnya disimpan di sesi (`botPlans`) sehingga meminta ulang memberi jawaban yang sama dan tidak bisa dipakai menebak kunci. Endpoint ini menolak sesi Quiz biasa. Jawaban pemain tetap lewat `/answer` (huruf kotak tempat pemain berdiri, kosong jika tidak di kotak). `finish` menolak sesi Tangga, jadi mode ini tidak mengubah skor Quiz maupun XP; sesinya dibersihkan otomatis setelah 24 jam. Halaman Tangga yang dibuka tanpa login dialihkan ke `/?auth=masuk&kembali=/play/:id/tangga`.
  - **Tangga Yakub bersama** (WebSocket `/ws/tangga`, `src/routes/tanggaLive.ts`; halaman `/tangga/:kode`, wajib login, kode divalidasi `isRoomCode`): server menjadi wasit dan menyimpan ruang di memori (maks. 200 ruang, 10 pemain per ruang, ditutup setelah 3 jam atau saat tidak ada pemain tersambung). Pemeriksaan `Origin` sama dengan `/ws/kota`; sambungan tanpa login ditutup (kode 4001). Pesan pemain: `create` (`projectId`, `level`; Quiz terbit dan level harus terbuka untuk pembuat menurut `buildProgress`; jeda 3 detik antar pembuatan), `join` (`code`), `start` (hanya tuan rumah), `pos` (`x`, `y`, `f`; hanya saat ronde berjalan, maks. ~20 per detik, dibatasi ke ukuran arena), `fell` (nyawa -1, jeda 1,5 detik), `leave`. Pesan server: `ready`, `room`, `start`, `round` (soal tanpa kunci, sisa detik, susunan huruf), `shuffle` (susunan huruf baru di 5 detik terakhir, dari `derange`), `pos` (posisi pemain manusia tiap 120 ms), `lives`, `reveal` (kunci, pembahasan, lantai/nyawa/jawaban semua pemain), `finish`, `error`, `moved-away`. Obrolan ruang: pemain mengirim `{ t: "chat", text }` (boleh di ruang tunggu maupun saat bermain), server membalas semua anggota `{ t: "chat", id, name, text }`; anggota yang baru masuk/tersambung ulang menerima `chat-hist` (20 pesan terakhir ruang); pesan terlalu cepat dibalas `chat-slow`. Soal dimuat dengan `loadLevelContent` lalu diacak urutan dan pilihannya (seperti Quiz biasa); kunci huruf tampil disimpan di memori ruang. Saat waktu habis server menunggu 0,5 detik untuk posisi terakhir, lalu jawaban tiap pemain = huruf kotak di bawah posisi x-nya (`tileIndexAt`, ukuran arena `TANGGA_GEO` di `src/utils/tangga.ts` dipakai bersama halaman). Jawaban bot (`planBots`) baru ditentukan saat ronde selesai, jadi gerakan bot tidak membocorkan kunci; selama ronde bot hanya berkeliling di layar masing-masing pemain. Penilaian memakai `scoreRound` dan `gameOver` (ada tesnya di `utils.test.ts`). Tidak ada data yang ditulis ke database.
  - **Kota Logos** (`GET /kota`, `src/views/pages/KotaLogosPage.tsx` + `public/js/kota-logos.js`): terbuka tanpa login. Server mengambil proyek berstatus `PUBLISHED` (id, judul, jenis) dan nama tampilan pemain (`users.name`, "Tamu" jika belum login), serta kemajuan pemain yang login (game: `buildProgress` dari `src/routes/levels.ts`, jumlah level lulus/total; materi: `materi_read_progress`, selesai dan persen baca/tonton terbesar; tamu: `progress` null dan hanya jumlah level), lalu menyisipkannya sebagai JSON di `<script type="application/json">` dengan `<` di-escape. Judul hanya digambar ke kanvas atau diisi lewat `textContent`, tidak pernah sebagai HTML. Gedung hanya membuka `/play/:id`, `/materi/:id`, atau `/play/:id/tangga`; hak akses tetap dicek di rute tersebut. Posisi terakhir pemain disimpan di `sessionStorage` (`kota-posisi`), pilihan grafik di `localStorage` (`kota-grafik`). Jika WebGL tidak didukung atau Three.js gagal dimuat dalam 20 detik, halaman menampilkan pesan gagal dan tautan ke daftar game. **Kota bersama (WebSocket `/ws/kota`, `src/routes/kotaLive.ts`):** memakai WebSocket bawaan Elysia/Bun (tanpa library baru). Sambungan hanya diterima jika header `Origin` sama dengan host situs atau `SITE_URL` (`src/utils/sameOrigin.ts`), supaya situs lain tidak bisa memakai cookie login pemain. Identitas diambil dari cookie `auth` dan nama dari tabel `users` di server, bukan dari pesan pemain. Pemain login mengirim `{ t: "pos", x, z, y, h }`; server membatasi angka ke dalam batas dunia (`cleanPosition`), mengabaikan pesan yang lebih rapat dari 60 ms, dan setiap 150 ms mengirim `{ t: "snap", online, players }` ke semua sambungan. Tamu hanya menerima. **Obrolan kota:** pemain login mengirim `{ t: "chat", text }`; server merapikannya dengan `cleanChat` dan membatasi kecepatannya dengan `chatAllowed` (`src/utils/chat.ts`, ada tesnya), lalu mengirim `{ t: "chat", i, n, text, at }` ke semua sambungan (nama dari database, bukan dari pesan). 20 pesan terakhir (maks. 30 menit) disimpan di memori dan dikirim sebagai `chat-hist` ke sambungan baru; pesan terlalu cepat dibalas `chat-slow`. Halaman menampilkan pesan lewat `textContent` (panel) dan kanvas (balon kata), tidak pernah sebagai HTML; di Tangga lewat `x-text`. Maks. 300 sambungan; satu akun satu sambungan (yang lama ditutup dengan kode 4000). Data posisi hanya di memori (hilang saat restart; cukup untuk satu server). Batas pesan WebSocket 4 KB dan sambungan diam 2 menit diputus, diatur di `new Elysia({ websocket })` di `src/index.tsx`. **Nginx:** tambahkan `proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; proxy_set_header Host $host;` di blok `location /` agar WebSocket tersambung. Catatan: `@elysiajs/static` menyimpan isi file `public/` di memori, jadi setelah mengubah `kota-logos.js` server perlu dijalankan ulang dan nomor `?v=` di tag skrip dinaikkan agar browser tidak memakai salinan lama.
  - **Pembersihan otomatis** (`cleanupStaleAttempts` di `levels.ts`, dijalankan dari `src/index.tsx` saat server menyala lalu setiap 1 jam): sesi yang belum selesai dan sesi pengunjung yang sudah selesai dihapus setelah 24 jam. Sesi pemain login yang sudah selesai tetap disimpan.
  - **Adventure:** `start` hanya mengirim scene awal (versi pemain dari `publicAdventureScene`: tanpa tujuan pilihan, tanpa kunci). Sesi menyimpan posisi pemain (`{ current, path }`). `answer` menerima `sceneKey` + `choiceIndex` (Cerita) atau `sceneKey` + `answer` (Tantangan); `sceneKey` wajib sama dengan posisi sekarang (selain itu 409, jadi pemain tidak bisa melompati scene), lalu server membalas scene berikutnya (dan untuk Tantangan: benar/salah, kunci, penjelasan). `finish` ditolak jika belum sampai scene Akhir; nilai = `ending_score` dari ending yang dicapai (nilai maksimal 100). Batas 500 langkah per sesi.
- **Peta level:** `GET /api/projects/:id/progress` (publik) mengembalikan tiap level terbit: `maxScore`, `bestScore`, `percent`, `passed`, `unlocked`, ditambah `upcoming` (ada level baru sedang direview). Tanpa login hanya Level 1 yang terbuka.
- **Hapus proyek** (hanya Ketua) menghapus proyek beserta semua data yang merujuknya dalam satu transaksi database: isi game/materi, riwayat review, notifikasi, diskusi proyek, serta data pemain (`user_scores`, `achievements`, `materi_read_progress`, `quiz_duels`, `user_journals`, `game_play_logs`, `material_access_logs`). Jika satu langkah gagal, tidak ada yang terhapus. Jendela konfirmasi memperingatkan bahwa data pemain ikut terhapus. Tabel baru yang merujuk `projects` wajib ditambahkan ke daftar hapus ini, kecuali relasinya sudah `ON DELETE CASCADE` (contoh: `level_attempts`).
- `POST /api/crossword/:id/submit` dan `POST /api/word-search/:id/submit` tidak menyimpan skor (hanya membalas pesan). Satu-satunya jalan menyimpan skor game adalah endpoint `finish` di atas.
- **Pemutar game publik (`/play/:id`, `PublicGamePlayer.tsx`):** memainkan Quiz, FTB, Word Search, dan TTS lewat sesi main di atas. TTS mengecek setiap kata yang sudah terisi penuh ke endpoint `answer`. Komponen Word Search/TTS mengirim event `game-level-finish` saat selesai (Word Search berisi `foundWords`); pemutar meneruskannya ke endpoint `finish`.
- **Dashboard pemain (`GET /api/user/dashboard`):** kartu "Selesai" (`completedCount`) = jumlah game terbit yang semua levelnya sudah lulus (dihitung dengan `buildCatalogInfo`, aturan yang sama dengan label "Selesai" di katalog) + materi yang `is_completed`. Lencana pencapaian dihitung terpisah (`unlockedBadges`). "Total XP" dari `users.total_xp`.
- **Hari beruntun (`src/services/streakService.ts`):** `recordActivity(userId)` dipanggil setelah `finish` level (pemain login), klaim selesai materi (`POST /api/materi/:id/claim-achievement`), dan simpan jurnal (`POST /api/journals/create`). Satu query UPDATE: `current_streak` tetap jika `last_active_at` hari ini (dan > 0), +1 jika kemarin, selain itu 1; lalu `last_active_at = NOW()`. Urutan kolom penting: `current_streak` diisi sebelum `last_active_at` agar CASE membaca tanggal lama. `currentStreak(userId)` untuk tampilan mengembalikan 0 jika aktivitas terakhir lebih lama dari kemarin. Tanggal dihitung di MySQL (`CURDATE()`), bukan di JavaScript.
- **Katalog game pemain:** route `/dashboard/games` memakai `buildCatalogInfo` (`levels.ts`) untuk menghitung jumlah level terbit, jumlah soal, dan level yang sudah lulus untuk semua game sekaligus (beberapa query gabungan, bukan per game). Halaman hanya menerima kolom yang ditampilkan (id, judul, deskripsi, jenis, sampul, info katalog).
- **Hitung mundur Quiz** berjalan di browser (`QUIZ_SECONDS` di `PublicGamePlayer.tsx`). Saat habis, browser mengirim jawaban kosong ke endpoint `answer`, sehingga server mencatatnya salah. Karena tidak ada bonus waktu, server tidak perlu mengukur waktu per soal.
- **Quiz Duel:** `POST /api/duels/create` dan `POST /api/duels/:id/submit` hanya menerima `attemptId` dari sesi Quiz yang sudah selesai milik pemain itu. Skor diambil dari sesi, waktu dihitung dari mulai sampai selesai sesi. Duel memakai soal dari level sesi penantang.
- **Simpan soal (`POST /api/projects/:id/questions`) dan Generate Soal (`POST /api/bank-soal/auto-generate`):** hanya Pembuat yang ditugaskan di proyek itu (Generate Soal juga boleh oleh Ketua).
- **Kirim ke Pakar:** server menolak jika ada level yang kosong (level harus 1, 2, 3, ... tanpa celah). Quiz & Fill the Blank: tiap level minimal 1 soal. Word Search & TTS: tiap level punya grid dengan minimal 1 kata/clue.
- **Grid Word Search & TTS per level:** `GET /api/word-search/:id?level=N` dan `GET /api/crossword/:id?level=N` (tanpa `level` = Level 1) mengembalikan `data` level itu dan `levelCount`. Simpan (`POST .../questions`) menyertakan `level`; satu baris tabel per level. Fungsi bantu nomor level ada di `src/utils/level.ts`.
- **Game Adventure (`game_adventure_scenes`):** satu baris = satu scene (`scene_key` unik per proyek + level; jenis `STORY`/`CHALLENGE`/`ENDING`). Pilihan scene Cerita disimpan di kolom `choices` (JSON `[{ text, next }]`); tantangan memakai kolom soal biasa (`question`, `option_a`–`option_d`, `correct_answer`, `next_correct`, `next_wrong`); Akhir memakai `ending_score` (0–100), `verse`, `reflection`. Relasi ke `projects` memakai `ON DELETE CASCADE`.
  - `GET /api/adventure/:id?level=N` hanya untuk tim proyek (pemain dan pengunjung ditolak 403); mengembalikan `scenes`, `levelCount`, dan `errors` dari pemeriksa alur.
  - **Preview tim** (`AdventurePreview.tsx`) memakai data lengkap dari `GET /api/adventure/:id?level=N` dan menjalankan alur langsung di browser. Ini aman karena endpoint itu hanya untuk tim proyek. Pemain di `/play` tetap memakai alur dari server.
  - `POST /api/adventure/:id/check` (`scenes`) menjalankan pemeriksa alur tanpa menyimpan (hanya tim proyek). Dipakai editor agar aturan pemeriksa hanya ditulis di satu tempat.
  - `POST /api/adventure/:id/scenes` (`level`, `scenes`) hanya Pembuat Game yang ditugaskan, mengganti seluruh scene level itu dalam satu transaksi. Draf yang belum lengkap boleh disimpan; balasannya berisi `errors`. Level terbit dikunci seperti jenis game lain.
  - **Pemeriksa alur** (`validateAdventure` di `src/utils/adventure.ts`): tepat satu scene awal (bukan Akhir), judul dan isi terisi, Cerita punya 2–4 pilihan, Tantangan lengkap dengan kunci, semua tujuan ada dan bukan dirinya sendiri, minimal satu Akhir, ada ending dengan nilai ≥ nilai minimal lulus, semua scene tercapai dari awal, dan tidak ada putaran yang tidak pernah sampai ke Akhir. **Kirim ke Pakar ditolak** jika ada level yang belum lolos pemeriksa.

## 09 Repositori dan Alur Commit
- **Repositori:** https://github.com/fredydwi19-spec/logoslab
- **Branch kerja:** `main` (satu-satunya branch aktif). Branch `arsip/main-agustus` adalah cadangan versi Agustus 2026.
- **Alur:** kerjakan fitur → cek di browser → commit dengan judul fitur → push ke `main`. Tanpa issue dan pull request. Aturan lengkap ada di `AGENTS.md` bagian 10.
- File yang tidak boleh masuk GitHub dicatat di `.gitignore`: `.env`, `public/uploads/`, dan skrip bantu sementara.
