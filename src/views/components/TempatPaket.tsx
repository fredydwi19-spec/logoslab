import { TEMPAT_UNTUK_BROWSER } from "../../utils/tempatPaket";

// Label "Dipakai di" untuk Paket Soal di dashboard tim (Ketua, Pakar, Pembuat). Menyiapkan fungsi global untuk Alpine:
// tempatPaket(p) → "Yerusalem" / "Betania"; gedungPaketTim(p) → "Rumah Belajar di Betania"; bisaKeKota(gameType).
// Dipasang sekali per halaman lewat ProjectHeader. Datanya tetap (bukan isian pengguna), jadi aman disisipkan sebagai JSON.
export const TempatPaketScript = () => `
  <script>
    (function () {
      if (window.TEMPAT_PAKET) return;
      var T = window.TEMPAT_PAKET = ${JSON.stringify(TEMPAT_UNTUK_BROWSER).replace(/</g, "\\u003c")};
      window.tempatPaket = function (p) { return p && p.kota && T.nama[p.kota] ? T.nama[p.kota] : 'Yerusalem'; };
      window.gedungPaketTim = function (p) {
        if (!p || p.type !== 'GAME' || !p.gameType) return '';
        if (p.kota && T.nama[p.kota]) return (T.gedungKota[p.gameType] || '-') + ' di ' + T.nama[p.kota];
        return (T.gedungYerusalem[p.gameType] || '-') + ' di Yerusalem';
      };
      window.bisaKeKota = function (gameType) { return T.bentukKota.indexOf(gameType) >= 0; };
    })();
  </script>
`;

/** Lencana kecil "📍 Yerusalem / Betania" untuk tabel daftar paket (p = variabel Alpine). */
export const LencanaTempat = (p = "p") => `<span x-show="${p}.type === 'GAME'" :title="gedungPaketTim(${p})" class="ml-1 inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg font-black uppercase border" :class="${p}.kota ? 'bg-highlight/20 text-primary border-highlight' : 'bg-primary-soft text-primary border-primary/15'"><i class="bi bi-geo-alt-fill"></i><span x-text="tempatPaket(${p})"></span></span>`;
