# Logos LAB

**Pengetahuan Alkitab & Berpikir Kritis.** Logos LAB adalah ruang belajar Alkitab berbasis web untuk generasi muda, lewat game dan materi yang interaktif.

Konten dibuat oleh tim (Ketua Tim, Pembuat Game, Pembuat Materi, dan Pakar). Setiap konten diperiksa dulu oleh Pakar dan Ketua sebelum terbit, lalu bisa dimainkan dan dipelajari pengguna.

## Fitur Utama
- Login dengan email (ada verifikasi lewat email) atau dengan akun Google.
- Proyek game dan materi yang melewati tahap review: DRAFT → Pakar → Ketua → terbit.
- Game: Quiz, Isi yang Kosong (Fill the Blank), Word Search, Teka-Teki Silang, dan Adventure, dengan level dan skor.
- Materi belajar berisi teks, glosarium, dan lampiran (PDF, PPT, gambar, video).
- Quiz Duel, Jurnal Refleksi, progres, dan pencapaian pemain.
- Bank Soal yang bisa diimpor dari Excel.
- Diskusi Proyek dan asisten AI (`@LogosAI`).

Daftar fitur lengkap ada di [docs/PRD.md](docs/PRD.md).

## Teknologi
- [Bun](https://bun.com) + [Elysia](https://elysiajs.com) (server, TypeScript)
- Tampilan TSX yang dirender di server, ditambah Alpine.js dan Tailwind CSS
- MySQL dengan [Drizzle ORM](https://orm.drizzle.team)

## Menjalankan di Komputer Sendiri
1. Pasang [Bun](https://bun.com) dan MySQL.
2. Buat database kosong di MySQL, misalnya bernama `logoslab`.
3. Salin file `.env.example` menjadi `.env`, lalu isi nilainya:
   - pengaturan database (`DATABASE_URL`, `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)
   - `JWT_SECRET`, wajib diisi. Buat dengan perintah `openssl rand -hex 32`.
   - Google OAuth, SMTP (email), dan kunci AI, bila fitur itu ingin dipakai.
4. Pasang dependensi:
   ```bash
   bun install
   ```
5. Buat tabel database:
   ```bash
   bun run db:migrate
   ```
6. Jalankan server:
   ```bash
   bun run dev
   ```
7. Buka http://localhost:8000 di browser.

## Perintah Lain
```bash
bun run start         # Jalankan server tanpa restart otomatis
bun run db:generate   # Buat file migrasi setelah src/db/schema.ts diubah
bun run db:studio     # Lihat isi database di browser
bun test              # Jalankan tes (tes API butuh server bun run dev yang sedang menyala)
bunx tsc --noEmit     # Cek error TypeScript
```

## Dokumentasi
| Dokumen | Isi |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Tujuan produk, peran pengguna, dan daftar fitur |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Struktur folder, alur data, data rahasia, dan keamanan |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Warna, font, komponen, dan aturan tampilan |
| [AGENTS.md](AGENTS.md) | Aturan kerja untuk AI coding agent dan alur commit |

## Alur Kerja
Semua pekerjaan langsung di branch `main`. Satu fitur atau perbaikan dicatat dalam satu commit berjudul Bahasa Indonesia. Aturan lengkapnya ada di [AGENTS.md](AGENTS.md) bagian 10.
