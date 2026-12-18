import { TEMPAT_UNTUK_BROWSER } from "../../utils/tempatPaket";

// Label "Dipakai di" untuk Paket Soal di dashboard tim (Ketua, Pakar, Pembuat). Menyiapkan fungsi global untuk Alpine:
// tempatPaket(p) → "Yerusalem" / "Betania · Rumah Belajar"; gedungPaketTim(p) → "Rumah Belajar di Kota Betania";
// bisaKeKota(gameType); pilihanGedung(kota, gameType) → pilihan dropdown Gedung (sama dengan aturan server di
// src/utils/tempatPaket.ts). Dipasang sekali per halaman. Datanya tetap (bukan isian pengguna), jadi aman disisipkan sebagai JSON.
export const TempatPaketScript = () => `
  <script>
    (function () {
      if (window.TEMPAT_PAKET) return;
      var T = window.TEMPAT_PAKET = ${JSON.stringify(TEMPAT_UNTUK_BROWSER).replace(/</g, "\\u003c")};
      var namaKota = function (kota) { return kota && T.nama[kota] ? T.nama[kota] : 'Yerusalem'; };
      window.gedungUntuk = function (kota, bentuk) {
        var di = kota && T.nama[kota] && kota !== 'yerusalem' ? 'sekitar' : 'yerusalem';
        return T.gedung.filter(function (g) { return g.di === di && g.bentuk === bentuk; });
      };
      var daftarNama = function (names) {
        if (!names.length) return '-';
        return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ', dan ' + names[names.length - 1];
      };
      window.namaGedungPaket = function (p) {
        var list = gedungUntuk(p.kota, p.gameType);
        var pilih = p.gedung ? list.filter(function (g) { return g.key === p.gedung; }) : list;
        return daftarNama(pilih.map(function (g) { return g.nama; }));
      };
      window.tempatPaket = function (p) {
        var kota = namaKota(p && p.kota);
        return p && p.gedung ? kota + ' · ' + namaGedungPaket(p) : kota;
      };
      window.gedungPaketTim = function (p) {
        if (!p || p.type !== 'GAME' || !p.gameType) return '';
        return namaGedungPaket(p) + ' di Kota ' + namaKota(p.kota);
      };
      window.bisaKeKota = function (gameType) { return T.bentukKota.indexOf(gameType) >= 0; };
      // Pilihan dropdown Gedung: '' = semua gedung bentuk soal itu (hanya ditawarkan bila lebih dari satu);
      // bila hanya ada satu gedung, satu-satunya pilihan bernilai '' dan bernama gedung itu.
      window.pilihanGedung = function (kota, gameType) {
        var list = gedungUntuk(kota, gameType);
        if (list.length <= 1) return list.map(function (g) { return { value: '', label: g.nama }; });
        var all = { value: '', label: 'Semua gedung ' + (T.namaBentuk[gameType] || '') + ' (' + list.length + ')' };
        return [all].concat(list.map(function (g) { return { value: g.key, label: g.nama }; }));
      };
    })();
  </script>
`;

/** Lencana kecil "📍 Yerusalem / Betania · Rumah Belajar" untuk tabel daftar paket (p = variabel Alpine). */
export const LencanaTempat = (p = "p") => `<span x-show="${p}.type === 'GAME'" :title="gedungPaketTim(${p})" class="ml-1 inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg font-black uppercase border" :class="${p}.kota ? 'bg-highlight/20 text-primary border-highlight' : 'bg-primary-soft text-primary border-primary/15'"><i class="bi bi-geo-alt-fill"></i><span x-text="tempatPaket(${p})"></span></span>`;
