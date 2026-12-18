// Warna palet Logos LAB (docs/DESIGN_SYSTEM.md §02) untuk Tailwind CDN.
// Dimuat tepat setelah script cdn.tailwindcss.com. Pakai nama warna di class: bg-primary, text-accent, border-highlight.
tailwind.config = {
  ...(tailwind.config || {}),
  theme: {
    extend: {
      colors: {
        // soft = versi muda warna yang sama (gaya "Disegarkan", 18 Des 2026): latar ikon, tombol sekunder, badge lembut
        primary: { DEFAULT: '#1A237E', dark: '#121858', soft: '#E8EAF6' },
        accent: { DEFAULT: '#FF5722', hover: '#E64A19', soft: '#FFE6DD' },
        highlight: { DEFAULT: '#FFC107', soft: '#FFF3CD' },
        page: '#F4F5FB', // latar halaman dashboard (kebiruan sangat muda)
        success: '#16A34A',
        error: '#DC2626',
        muted: '#64748B',
        // Emas Alkitabiah (18 Des 2026): khusus ornamen (kaki dian, ranting zaitun, garis hias) dan gulungan materi,
        // bukan untuk tombol atau teks biasa. perkamen = warna kertas gulungan.
        emas: { DEFAULT: '#C9A227', muda: '#F2D77A', tua: '#8A6D12', soft: '#FBF3D5' },
        perkamen: { DEFAULT: '#F6ECD3', tua: '#E9D7AE', tinta: '#3B2A14' },
      },
    },
  },
};
