# Panduan Memasang Logos LAB ke Server Live

Panduan ini untuk pemilik proyek saat VPS (server sewaan) dan domain sudah siap. Ikuti langkahnya berurutan.
Perintah ditulis untuk **Ubuntu 24.04**. Ganti `logoslab.com` dengan domain asli, dan `deploy` dengan nama pengguna Linux di server.

> Sebelum mulai: siapkan VPS minimal **2 GB RAM**, dan arahkan domain ke alamat IP VPS (record **A** di pengaturan DNS domain). Perubahan DNS bisa butuh beberapa jam.

## 01 Pasang program yang dibutuhkan

Masuk ke server lewat SSH, lalu jalankan:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git unzip nginx mysql-server certbot python3-certbot-nginx
curl -fsSL https://bun.sh/install | bash      # pemasang resmi Bun
source ~/.bashrc
bun --version                                 # pastikan muncul 1.4.x atau lebih baru
```

## 02 Buat database

```bash
sudo mysql
```

Di dalam MySQL (ganti `PASSWORD_KUAT` dengan password acak yang panjang, simpan baik-baik):

```sql
CREATE DATABASE logoslab CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'logoslab'@'localhost' IDENTIFIED BY 'PASSWORD_KUAT';
GRANT ALL PRIVILEGES ON logoslab.* TO 'logoslab'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Database di server mulai **kosong**. Jangan menyalin database dari laptop, karena isinya data tes.

## 03 Ambil kode

```bash
cd ~
git clone https://github.com/<akun-github>/<nama-repo>.git logoslab
cd logoslab
bun install
mkdir -p public/uploads
```

## 04 Isi file `.env`

```bash
cp .env.example .env
nano .env
```

Isi nilai berikut (yang lain boleh dibiarkan sama dengan contoh):

| Nama | Isi di server |
|---|---|
| `DATABASE_URL` | `mysql://logoslab:PASSWORD_KUAT@localhost:3306/logoslab` |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | `localhost` / `3306` / `logoslab` / `PASSWORD_KUAT` / `logoslab` |
| `JWT_SECRET` | hasil perintah `openssl rand -hex 32` (**harus berbeda** dari laptop) |
| `SITE_URL` | `https://logoslab.com` (dengan `https://`; ini juga membuat cookie login hanya lewat HTTPS) |
| `TRUST_PROXY` | `true` (karena server di belakang Nginx) |
| `PORT` | `8000` |
| `APP_TIME_ZONE` | `Asia/Makassar` (WITA). Bila salah ketik, server memakai WITA dan menulis peringatan di log |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | dari Google Cloud Console |
| `GOOGLE_REDIRECT_URI` | `https://logoslab.com/api/auth/google/callback`. Tambahkan alamat yang **sama persis** di Google Cloud Console → Credentials → Authorized redirect URIs |
| `SMTP_*`, `MAIL_FROM` | akun email pengirim (untuk verifikasi dan lupa password) |
| `GEMINI_API_KEY`, `HF_TOKEN` | kunci AI (boleh dikosongkan bila fitur AI belum dipakai) |

Simpan (Ctrl+O, Enter, Ctrl+X). File `.env` jangan pernah diunggah ke GitHub.

## 05 Buat tabel database

```bash
bun run db:migrate
```

Perintah ini membuat semua tabel (migrasi `0000` sampai yang terbaru, termasuk misi harian, riwayat XP, juara mingguan, dan lencana Kota). Harus muncul `migrations applied successfully`.

## 06 Jalankan server sebagai layanan

Supaya server otomatis menyala lagi setelah VPS restart atau bila berhenti karena error:

```bash
sudo nano /etc/systemd/system/logoslab.service
```

Isi (ganti `deploy` dengan nama pengguna Linux Anda, lihat dengan perintah `whoami`):

```ini
[Unit]
Description=Logos LAB
After=network.target mysql.service

[Service]
User=deploy
WorkingDirectory=/home/deploy/logoslab
ExecStart=/home/deploy/.bun/bin/bun run src/index.tsx
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Lalu:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now logoslab
sudo journalctl -u logoslab -n 20      # harus ada "Database connected" dan "Server is running"
```

Jalankan **satu** proses server saja. Kota Logos bersama dan ruang Menara Pantau menyimpan pemain yang sedang online di memori server, sehingga dua proses berarti dua kota yang terpisah.

## 07 Atur Nginx (termasuk WebSocket)

```bash
sudo nano /etc/nginx/sites-available/logoslab
```

```nginx
server {
    listen 80;
    server_name logoslab.com www.logoslab.com;

    client_max_body_size 110m;   # lampiran materi: video sampai 100 MB

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;      # wajib untuk Kota Logos & Menara Pantau (WebSocket)
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;                 # wajib: dipakai pemeriksaan keamanan asal permintaan
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 180s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/logoslab /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d logoslab.com -d www.logoslab.com    # pasang HTTPS gratis (Let's Encrypt)
```

## 08 Buat akun Ketua Tim pertama

1. Buka `https://logoslab.com`, daftar akun biasa dengan email Anda, lalu verifikasi emailnya.
2. Di server, jadikan akun itu Ketua Tim:

```bash
sudo mysql logoslab -e "UPDATE users SET role='KETUA_TIM' WHERE email='email-anda@contoh.com';"
```

3. Keluar lalu masuk lagi. Akun tim lain (Pembuat, Pakar) dibuat Ketua dari dashboard.

## 09 Cek setelah pasang

- [ ] `https://logoslab.com` terbuka dengan gembok HTTPS.
- [ ] Daftar, verifikasi email, masuk, dan masuk dengan Google berhasil.
- [ ] Buka `/kota` di dua browser dengan dua akun berbeda: tokoh saling terlihat dan obrolan terkirim (bila tidak, cek bagian WebSocket di langkah 07).
- [ ] Panel **Misi** di Kota berisi tiga misi; dashboard pemain menampilkan Misi Hari Ini, Riwayat XP, dan Leaderboard.
- [ ] Jam di notifikasi sesuai WITA.
- [ ] Log tidak berisi error: `sudo journalctl -u logoslab -f` (tekan Ctrl+C untuk keluar).
- [ ] `https://logoslab.com/robots.txt` dan `/sitemap.xml` memakai alamat domain.

## 10 Memperbarui aplikasi nanti

Setiap ada perubahan baru di GitHub:

```bash
cd ~/logoslab
git pull
bun install
bun run db:migrate          # aman dijalankan walau tidak ada migrasi baru
sudo systemctl restart logoslab
```

Restart server memutus sambungan Kota/Tangga sebentar; pemain otomatis tersambung lagi. Obrolan kota yang tersimpan di memori ikut hilang.

## 11 Cadangan data

Simpan cadangan database setiap hari pukul 02.00:

```bash
mkdir -p ~/cadangan
crontab -e
```

Tambahkan baris (ganti `PASSWORD_KUAT`):

```
0 2 * * * mysqldump -u logoslab -pPASSWORD_KUAT logoslab | gzip > ~/cadangan/logoslab-$(date +\%F).sql.gz && find ~/cadangan -name '*.sql.gz' -mtime +14 -delete
```

Folder `public/uploads/` (lampiran materi dan foto profil) juga perlu dicadangkan, misalnya diunduh berkala. Cadangan sebaiknya juga disalin ke tempat lain di luar VPS.
