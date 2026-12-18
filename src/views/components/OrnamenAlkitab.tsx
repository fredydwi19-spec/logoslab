// Ornamen Alkitabiah berwarna emas (SVG buatan sendiri, tanpa aset luar). Warna emas di docs/DESIGN_SYSTEM.md.
// GradasiEmas() wajib dipasang sekali di halaman yang memakai ornamen: ornamen mengisi warnanya dengan url(#emas-gradasi).
// Catatan: elemen tanpa lebar/tinggi (garis lurus) tidak bisa memakai gradasi objectBoundingBox, jadi garis dibuat sebagai persegi tipis.

/** Definisi gradasi emas (sekali per halaman). */
export const GradasiEmas = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="emas-gradasi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2D77A"/><stop offset=".55" stop-color="#C9A227"/><stop offset="1" stop-color="#8A6D12"/></linearGradient>
  <linearGradient id="emas-api" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3CD"/><stop offset=".6" stop-color="#FFC107"/><stop offset="1" stop-color="#FF5722"/></linearGradient>
</defs></svg>`;

/** Kaki dian bercabang tujuh (menorah Bait Allah, Keluaran 25:31-37). */
export const Menorah = (kelas = "w-10 h-10") => {
  const lengkung = [1, 2, 3].map((k) => {
    const x1 = 32 - 8 * k, x2 = 32 + 8 * k, y = 16 + 9 * k;
    return `<path d="M${x1} 16 C${x1} ${y}, ${x2} ${y}, ${x2} 16" fill="none" stroke="url(#emas-gradasi)" stroke-width="2.6" stroke-linecap="round"/>`;
  }).join("");
  const pelita = [8, 16, 24, 32, 40, 48, 56].map((x) =>
    `<path d="M${x - 3} 15 h6 l-1 2 h-4 z" fill="url(#emas-gradasi)"/><path d="M${x} 6 q3 4 0 8 q-3 -4 0 -8 z" fill="url(#emas-api)"/>`).join("");
  return `<svg class="${kelas}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    ${lengkung}<rect x="30.7" y="15" width="2.6" height="38" rx="1.3" fill="url(#emas-gradasi)"/>
    ${pelita}<path d="M22 60 h20 l-4 -7 h-12 z" fill="url(#emas-gradasi)"/></svg>`;
};

/** Ranting zaitun (lambang damai, Kejadian 8:11). balik = dicerminkan untuk sisi kanan. */
export const RantingZaitun = (kelas = "w-24 h-8", balik = false) => {
  const daun: [number, number, number][] = [[14, 31, -28], [26, 29, 22], [40, 27, -34], [53, 24, 16], [67, 21, -34], [80, 18, 14], [93, 14, -38], [105, 11, 8]];
  const isi = daun.map(([x, y, r]) =>
    `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0 C4 -4.5, 12 -4.5, 16 0 C12 4.5, 4 4.5, 0 0 z" fill="url(#emas-gradasi)"/>`).join("");
  return `<svg class="${kelas}" viewBox="0 0 120 40" aria-hidden="true" focusable="false"${balik ? ' style="transform:scaleX(-1)"' : ""}>
    <path d="M4 32 C40 35, 80 22, 116 8" fill="none" stroke="url(#emas-gradasi)" stroke-width="2.2" stroke-linecap="round"/>
    ${isi}<circle cx="36" cy="33" r="2.6" fill="#8A6D12"/><circle cx="76" cy="24" r="2.6" fill="#8A6D12"/></svg>`;
};

/** Garis hias dengan permata di tengah (pemisah judul). */
export const GarisHias = (kelas = "w-48 h-4") => `<svg class="${kelas}" viewBox="0 0 200 16" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
  <rect x="0" y="7.25" width="84" height="1.5" rx=".75" fill="url(#emas-gradasi)"/><circle cx="89" cy="8" r="2" fill="url(#emas-gradasi)"/>
  <path d="M100 1.5 L106.5 8 L100 14.5 L93.5 8 Z" fill="url(#emas-gradasi)"/>
  <circle cx="111" cy="8" r="2" fill="url(#emas-gradasi)"/><rect x="116" y="7.25" width="84" height="1.5" rx=".75" fill="url(#emas-gradasi)"/></svg>`;
