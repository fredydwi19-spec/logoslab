// Nama status dalam Bahasa Indonesia untuk tampilan dashboard (23 Des 2026). Kode di database tetap (DRAFT, REVIEW_PAKAR, ...);
// hanya teks yang dilihat pengguna yang diganti. Dipakai di server dan dikirim ke browser lewat skripLabelStatus() di Layout,
// sehingga Alpine di semua dashboard memanggil labelStatus(kode) dan labelRiwayat(kode) dari satu sumber.

export const LABEL_STATUS: Record<string, string> = {
  DRAFT: "Draf",
  REVIEW_PAKAR: "Ditinjau Pakar",
  REVISI_PAKAR: "Revisi dari Pakar",
  ACCEPTED_PAKAR: "Disetujui Pakar",
  REVIEW_KETUA: "Ditinjau Ketua",
  REVISI_KETUA: "Revisi dari Ketua",
  PUBLISHED: "Terbit",
  UNPUBLISHED: "Tidak terbit", // status lama; Tarik kini mengembalikan paket ke DRAFT
};

/** Keputusan di riwayat tinjauan (reviews_history.status_given). */
export const LABEL_RIWAYAT: Record<string, string> = {
  SUBMIT: "Dikirim untuk ditinjau",
  SUBMITTED: "Dikirim untuk ditinjau",
  ACCEPT: "Disetujui",
  REVISI: "Minta revisi",
  UNPUBLISH: "Ditarik dari publikasi",
  PAKET_AWAL: "Paket awal",
  MATERI_AWAL: "Materi awal",
};

const cadangan = (kode: string) => kode.replace(/_/g, " ");

export function labelStatus(kode: string | null | undefined): string {
  if (!kode) return "";
  return Object.hasOwn(LABEL_STATUS, kode) ? LABEL_STATUS[kode]! : cadangan(kode);
}

export function labelRiwayat(kode: string | null | undefined): string {
  if (!kode) return "";
  return Object.hasOwn(LABEL_RIWAYAT, kode) ? LABEL_RIWAYAT[kode]! : cadangan(kode);
}

/** <script> untuk Layout: membuat window.labelStatus dan window.labelRiwayat (isi tetap dari kode, bukan dari pengguna). */
export function skripLabelStatus(): string {
  const data = JSON.stringify({ s: LABEL_STATUS, r: LABEL_RIWAYAT }).replace(/</g, "\\u003c");
  return `<script>(() => {
    const L = ${data};
    const pilih = (peta, k) => !k ? "" : (Object.hasOwn(peta, k) ? peta[k] : String(k).replace(/_/g, " "));
    window.labelStatus = (k) => pilih(L.s, k);
    window.labelRiwayat = (k) => pilih(L.r, k);
  })();</script>`;
}
