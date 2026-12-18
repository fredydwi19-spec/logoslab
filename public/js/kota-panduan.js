// Panduan pemain baru Logos World (18 Des 2026): tur singkat 5 langkah yang muncul sekali saat pertama masuk kota,
// dan bisa dibuka lagi lewat tombol "?" di kiri atas. Sudah dilihat = disimpan di browser (localStorage), dan untuk
// pemain yang login juga di akun (users.has_onboarded lewat POST /api/kota/panduan/selesai), jadi tidak muncul lagi di HP lain.
// Semua teks diisi dengan textContent.

const KUNCI_SIMPAN = 'kota-panduan';

// Isi langkah-langkah. sentuh = layar sentuh (HP/tablet). target = pemilih elemen yang disorot (boleh tidak ada).
export function langkahPanduan({ loggedIn, sentuh }) {
  return [
    {
      icon: 'bi-buildings', judul: 'Selamat datang di Logos World!',
      teks: 'Ini Yerusalem zaman Alkitab. Soal-soal Alkitab menunggumu di gedung-gedung kota: gerbang, tembok, Bait Allah, dan lainnya. Panduan ini hanya 5 langkah.',
    },
    sentuh
      ? { icon: 'bi-joystick', judul: 'Berjalan dan melihat-lihat', target: '#kota-joy',
          teks: 'Geser joystick di kiri bawah untuk berjalan, dan tekan Lompat untuk melompat. Geser layar dengan jari untuk memutar kamera.' }
      : { icon: 'bi-keyboard', judul: 'Berjalan dan melihat-lihat', target: 'div.kota-keys',
          teks: 'Tekan W A S D atau tombol panah untuk berjalan, Shift untuk lari, dan Spasi untuk lompat. Klik lalu geser mouse untuk memutar kamera. Petunjuk tombol selalu ada di kiri bawah.' },
    {
      icon: 'bi-door-open-fill', judul: 'Masuk ke gedung',
      teks: sentuh
        ? 'Dekati pintu gedung atau penjaganya sampai muncul tombol Masuk di bawah layar, lalu ketuk. Warga kota juga bisa diajak bicara.'
        : 'Dekati pintu gedung atau penjaganya sampai muncul tombol Masuk di bawah layar, lalu klik atau tekan E. Warga kota juga bisa diajak bicara.',
    },
    {
      icon: 'bi-list-ul', judul: 'Daftar Gedung', target: '#kota-list-open',
      teks: 'Tidak mau berjalan jauh? Buka Daftar Gedung untuk melihat semua gedung, lalu tekan Antar (ke depan pintunya) atau Masuk.',
    },
    {
      icon: 'bi-bullseye', judul: 'Misi harian', target: '#kota-missions-open',
      teks: loggedIn
        ? 'Setiap hari ada 3 misi. Selesaikan untuk mendapat XP dan menjaga streak-mu. Mulailah dari Penjaga Gerbang: 5 soal Quiz di gerbang kota.'
        : 'Setiap hari ada 3 misi. Masuk akun supaya misi, XP, dan cap gerbangmu tercatat. Mulailah dari Penjaga Gerbang: 5 soal Quiz di gerbang kota.',
    },
  ];
}

// onAntar = dipanggil saat pemain memilih "Antar ke Penjaga Gerbang" di langkah terakhir
export function createPanduan({ loggedIn, selesai, onAntar }) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    root: $('kota-panduan'), dim: $('kota-panduan-dim'), spot: $('kota-panduan-spot'), step: $('kota-panduan-step'),
    icon: $('kota-panduan-icon'), title: $('kota-panduan-title'), text: $('kota-panduan-text'), dots: $('kota-panduan-dots'),
    back: $('kota-panduan-back'), next: $('kota-panduan-next'), skip: $('kota-panduan-skip'), free: $('kota-panduan-free'), open: $('kota-panduan-open'),
  };
  if (!ui.root) return { autoStart() {}, isOpen: () => false };
  const sentuh = window.matchMedia('(pointer: coarse)').matches;
  const langkah = langkahPanduan({ loggedIn, sentuh });
  let index = 0;
  let terbuka = false;
  let fokusSebelum = null;
  let sudahDicatat = !!selesai;

  const sudahDilihat = () => {
    if (sudahDicatat) return true;
    try { return localStorage.getItem(KUNCI_SIMPAN) === 'selesai'; } catch (e) { return false; }
  };
  const tandaiSelesai = () => {
    try { localStorage.setItem(KUNCI_SIMPAN, 'selesai'); } catch (e) { /* penyimpanan penuh: abaikan */ }
    if (loggedIn && !sudahDicatat) {
      sudahDicatat = true;
      fetch('/api/kota/panduan/selesai', { method: 'POST' }).catch(() => { /* tidak penting bila gagal */ });
    }
  };

  // Sorot elemen langkah ini (bayangan besar menggelapkan sisa layar). Elemen tersembunyi = tanpa sorotan.
  function sorot() {
    const target = langkah[index].target ? document.querySelector(langkah[index].target) : null;
    // Elemen yang disembunyikan (display: none, mis. joystick di komputer) punya ukuran 0
    const rect = target ? target.getBoundingClientRect() : null;
    if (!rect || rect.width === 0 || rect.height === 0) {
      ui.spot.classList.add('hidden'); ui.dim.classList.remove('hidden');
      return;
    }
    const pad = 6;
    Object.assign(ui.spot.style, {
      left: `${rect.left - pad}px`, top: `${rect.top - pad}px`, width: `${rect.width + pad * 2}px`, height: `${rect.height + pad * 2}px`,
    });
    ui.spot.classList.remove('hidden'); ui.dim.classList.add('hidden');
  }

  function tampil() {
    const l = langkah[index];
    const akhir = index === langkah.length - 1;
    ui.step.textContent = `Langkah ${index + 1} dari ${langkah.length}`;
    ui.icon.className = `bi ${l.icon}`;
    ui.title.textContent = l.judul;
    ui.text.textContent = l.teks;
    ui.dots.textContent = '';
    langkah.forEach((_, i) => {
      const dot = document.createElement('span');
      dot.className = `h-2 rounded-full transition-all ${i === index ? 'w-6 bg-accent' : 'w-2 bg-slate-300'}`;
      ui.dots.appendChild(dot);
    });
    ui.back.classList.toggle('invisible', index === 0);
    ui.next.querySelector('span').textContent = akhir ? 'Antar ke Penjaga Gerbang' : 'Lanjut';
    ui.next.querySelector('i').className = `bi ${akhir ? 'bi-signpost-split-fill' : 'bi-arrow-right'}`;
    ui.free.classList.toggle('hidden', !akhir);
    ui.skip.classList.toggle('invisible', akhir);
    sorot();
  }

  function buka() {
    if (terbuka) return;
    terbuka = true;
    index = 0;
    fokusSebelum = document.activeElement;
    ui.root.classList.remove('hidden');
    tampil();
    ui.next.focus();
  }
  function tutup() {
    if (!terbuka) return;
    terbuka = false;
    ui.root.classList.add('hidden');
    tandaiSelesai();
    if (fokusSebelum && fokusSebelum.focus) fokusSebelum.focus();
  }
  function lanjut() {
    if (index < langkah.length - 1) { index++; tampil(); ui.next.focus(); return; }
    tutup();
    if (onAntar) onAntar();
  }
  function kembali() { if (index > 0) { index--; tampil(); } }

  ui.next.addEventListener('click', lanjut);
  ui.back.addEventListener('click', kembali);
  ui.skip.addEventListener('click', tutup);
  ui.free.addEventListener('click', tutup);
  if (ui.open) ui.open.addEventListener('click', buka);
  window.addEventListener('resize', () => { if (terbuka) sorot(); });
  // Selama panduan terbuka, tombol keyboard tidak menggerakkan pemain. Esc = tutup, panah kiri/kanan = pindah langkah.
  window.addEventListener('keydown', (e) => {
    if (!terbuka) return;
    if (e.code === 'Escape') tutup();
    else if (e.code === 'ArrowRight') lanjut();
    else if (e.code === 'ArrowLeft') kembali();
    if (e.code !== 'Tab' && e.code !== 'Enter' && e.code !== 'Space') e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  return {
    // Dipanggil sekali setelah kota selesai dimuat. lewati = ada jendela lain yang langsung dibuka (mis. tautan duel).
    autoStart({ lewati = false } = {}) {
      if (lewati || sudahDilihat()) return;
      buka();
    },
    isOpen: () => terbuka,
  };
}
