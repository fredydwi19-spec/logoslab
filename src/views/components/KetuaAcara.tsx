import { escapeHtml } from "../../utils/html";
import { ACARA_BONUS_XP, ACARA_PAKET_MAKS, ACARA_SOAL_MIN, TEMPAT_ACARA, statusAcara } from "../../utils/acaraMingguan";
import { NAMA_BENTUK } from "../../utils/tempatPaket";
import type { Acara } from "../../services/acaraService";
import type { PaketPilihan } from "../../utils/paketKota";
import { tombolPanduan } from "./PanduanTim";

// Halaman Ketua Tim: Acara Mingguan Logos World (tahap 36). Nama, tema, dan catatan ditulis pengguna, jadi wajib di-escape.
const STATUS_STYLE = {
  BERLANGSUNG: { label: "Berlangsung", cls: "bg-success/15 text-success" },
  AKAN: { label: "Akan datang", cls: "bg-highlight text-primary" },
  SELESAI: { label: "Selesai", cls: "bg-slate-100 text-slate-500" },
} as const;

const input = "w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:ring-primary disabled:bg-slate-100 disabled:text-slate-500";
const label = "block text-xs font-bold uppercase tracking-widest text-slate-500 mb-1";
const tombolUtama = "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-primary hover:bg-primary-dark text-highlight transition-colors";
const tombolSekunder = "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors";

function pilihanTempat(nilai: string, terkunci: boolean) {
  const grup = new Map<string, typeof TEMPAT_ACARA>();
  for (const t of TEMPAT_ACARA) {
    const kota = t.label.split(" · ")[1]!;
    grup.set(kota, [...(grup.get(kota) ?? []), t]);
  }
  return `<select name="tempat" class="${input}" required ${terkunci ? "disabled" : ""}>
    <option value="">Pilih gedung…</option>
    ${[...grup].map(([kota, list]) => `<optgroup label="${kota}">${list.map((t) =>
      `<option value="${t.value}" ${t.value === nilai ? "selected" : ""}>${t.label.split(" · ")[0]} (${NAMA_BENTUK[t.bentuk] ?? t.bentuk})</option>`).join("")}</optgroup>`).join("")}
  </select>`;
}

function formulir(a: { nama?: string; tema?: string; kebutuhan?: string | null; minggu?: string; tempat?: string }, terkunci: boolean, mingguAwal: string) {
  return `
    <div class="grid gap-4 md:grid-cols-2">
      <div><label class="${label}" for="acara-nama">Nama acara</label>
        <input id="acara-nama" name="nama" required minlength="3" maxlength="80" class="${input}" placeholder="Minggu Paskah" value="${escapeHtml(a.nama ?? "")}"></div>
      <div><label class="${label}" for="acara-tema">Tema</label>
        <input id="acara-tema" name="tema" required minlength="3" maxlength="160" class="${input}" placeholder="Kebangkitan Yesus" value="${escapeHtml(a.tema ?? "")}"></div>
      <div><label class="${label}" for="acara-minggu">Minggu acara</label>
        <input id="acara-minggu" type="date" name="minggu" required class="${input}" value="${escapeHtml(a.minggu ?? mingguAwal)}" ${terkunci ? "disabled" : ""}>
        <p class="mt-1 text-[11px] text-slate-400">Tanggal mana pun di minggu itu. Acara berlangsung Senin 00.00 sampai Minggu 23.59 WITA.</p></div>
      <div><label class="${label}" for="acara-tempat">Gedung acara</label>
        ${pilihanTempat(a.tempat ?? "", terkunci).replace('name="tempat"', 'id="acara-tempat" name="tempat"')}
        ${terkunci ? `<p class="mt-1 text-[11px] text-slate-400">Minggu dan gedung tidak bisa diubah setelah acara dimulai.</p>` : ""}</div>
      <div class="md:col-span-2"><label class="${label}" for="acara-kebutuhan">Catatan untuk tim (paket yang perlu disiapkan)</label>
        <textarea id="acara-kebutuhan" name="kebutuhan" maxlength="500" rows="3" class="${input}" placeholder="Butuh 2 paket Quiz bertema Kebangkitan, paling lambat Jumat sebelum acara.">${escapeHtml(a.kebutuhan ?? "")}</textarea>
        <p class="mt-1 text-[11px] text-slate-400">Tampil di dashboard Pembuat Soal dan Pakar sebagai target.</p></div>
    </div>`;
}

const pesanBox = (galat: string | null, info: string | null) =>
  (galat ? `<p role="alert" class="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm font-semibold text-error"><i class="bi bi-exclamation-triangle"></i> ${escapeHtml(galat)}</p>` : "") +
  (info ? `<p role="status" class="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm font-semibold text-success"><i class="bi bi-check2-circle"></i> ${escapeHtml(info)}</p>` : "");

const header = (judul: string, sub: string) => `
  <div class="flex items-center gap-4 bg-primary p-4 md:p-6 rounded-xl shadow-lg border-b-4 border-highlight">
    <span class="h-12 w-12 shrink-0 rounded-xl bg-white/10 text-highlight flex items-center justify-center text-2xl"><i class="bi bi-calendar-event-fill"></i></span>
    <div>
      <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">${judul}</h2>
      <p class="text-xs md:text-sm text-white/70 mt-1">${sub}</p>
    </div>
    <span class="ml-auto">${tombolPanduan("acara-mingguan", "Panduan Acara Mingguan", { gelap: true })}</span>
  </div>`;

function kartu(a: Acara, seninIni: string, stat: { pemain: number; lencana: number } | undefined) {
  const status = statusAcara(a.minggu, seninIni);
  const st = STATUS_STYLE[status];
  return `
    <article class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${st.cls}">${st.label}</span>
        <span class="text-xs font-bold text-slate-500"><i class="bi bi-calendar3"></i> ${a.label}</span>
        <span class="text-xs text-slate-500"><i class="bi bi-geo-alt"></i> ${escapeHtml(a.tempat)}</span>
      </div>
      <h3 class="mt-3 text-lg font-black text-primary leading-tight">${escapeHtml(a.nama)}</h3>
      <p class="text-sm text-slate-600">Tema: ${escapeHtml(a.tema)}</p>
      ${a.kebutuhan ? `<p class="mt-3 rounded-xl border-l-4 border-highlight bg-slate-50 px-4 py-2 text-sm text-slate-700 whitespace-pre-line break-words"><b>Catatan untuk tim:</b> ${escapeHtml(a.kebutuhan)}</p>` : ""}
      <div class="mt-3">
        <p class="${label}">Paket acara (${a.paket.length})</p>
        ${a.paket.length
          ? `<ul class="space-y-1 text-sm text-slate-700">${a.paket.map((p) => `<li><i class="bi bi-box-seam text-primary"></i> ${escapeHtml(p.judul)} <span class="text-xs text-slate-400">· ${p.total} soal</span></li>`).join("")}</ul>`
          : `<p class="text-sm font-semibold text-accent"><i class="bi bi-exclamation-circle"></i> Belum ada paket. Pemain tidak melihat acara ini sampai paketnya dipasang.</p>`}
      </div>
      ${status !== "AKAN" ? `<p class="mt-3 text-xs text-slate-500"><i class="bi bi-people"></i> <b>${stat?.pemain ?? 0}</b> pemain menyelesaikan paket acara · <i class="bi bi-award"></i> <b>${stat?.lencana ?? 0}</b> mendapat lencana</p>` : ""}
      ${status !== "SELESAI" ? `
      <div class="mt-4 flex flex-wrap gap-2">
        <a href="/dashboard/acara/${a.id}" class="${tombolUtama}"><i class="bi bi-pencil-square"></i> Ubah &amp; pasang paket</a>
        ${status === "AKAN" ? `<form method="post" action="/dashboard/acara/${a.id}/hapus" onsubmit="return confirm('Hapus acara ini?')">
          <button type="submit" class="${tombolSekunder}"><i class="bi bi-trash"></i> Hapus</button></form>` : ""}
      </div>` : ""}
    </article>`;
}

export const KetuaAcaraDaftar = ({ acara, seninIni, mingguAwal, statistik, galat, info }: {
  acara: Acara[]; seninIni: string; mingguAwal: string; statistik: Map<number, { pemain: number; lencana: number }>; galat: string | null; info: string | null;
}) => {
  const berjalan = acara.filter((a) => statusAcara(a.minggu, seninIni) !== "SELESAI").sort((a, b) => a.minggu.localeCompare(b.minggu));
  const lewat = acara.filter((a) => statusAcara(a.minggu, seninIni) === "SELESAI");
  return `
    <div class="space-y-6">
      ${header("Acara Mingguan", "Satu acara per minggu di Logos World: gedung acara ditandai, dan pemain mendapat bonus XP serta lencana acara.")}
      ${pesanBox(galat, info)}
      <p class="text-sm text-slate-500 leading-relaxed">Pemain mendapat <b class="text-slate-700">+${ACARA_BONUS_XP} XP</b> untuk setiap paket acara yang diselesaikan (menjawab benar ${ACARA_SOAL_MIN} soal berbeda dari paket itu selama minggu acara, atau semua soalnya bila paketnya lebih kecil), dan <b class="text-slate-700">lencana acara</b> bila semua paketnya selesai. Buat acara lebih awal supaya Pembuat Soal dan Pakar sempat menyiapkan paketnya, lalu pasang paket yang sudah terbit (paling banyak ${ACARA_PAKET_MAKS}).</p>

      <details class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5" ${galat ? "open" : ""}>
        <summary class="cursor-pointer font-black text-primary"><i class="bi bi-plus-circle"></i> Buat acara baru</summary>
        <form method="post" action="/dashboard/acara" class="mt-4 space-y-4">
          ${formulir({}, false, mingguAwal)}
          <button type="submit" class="${tombolUtama}"><i class="bi bi-calendar-plus"></i> Simpan acara</button>
        </form>
      </details>

      <section class="space-y-4" aria-label="Acara berlangsung dan akan datang">
        ${berjalan.length ? berjalan.map((a) => kartu(a, seninIni, statistik.get(a.id))).join("") : `
        <div class="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <i class="bi bi-calendar-x text-4xl text-slate-300"></i>
          <p class="mt-2 text-sm font-semibold text-slate-500">Belum ada acara minggu ini atau yang akan datang.</p>
        </div>`}
      </section>
      ${lewat.length ? `
      <section class="space-y-4" aria-label="Acara yang sudah selesai">
        <h3 class="text-sm font-black uppercase tracking-widest text-slate-500">Sudah selesai</h3>
        ${lewat.map((a) => kartu(a, seninIni, statistik.get(a.id))).join("")}
      </section>` : ""}
    </div>`;
};

export const KetuaAcaraUbah = ({ acara, seninIni, tersedia, galat, info }: { acara: Acara; seninIni: string; tersedia: PaketPilihan[]; galat: string | null; info: string | null }) => {
  const terkunci = statusAcara(acara.minggu, seninIni) !== "AKAN";
  const dipilih = new Set(acara.paket.map((p) => p.paketId));
  return `
    <div class="space-y-6">
      ${header("Ubah Acara", escapeHtml(acara.nama) + " · " + acara.label)}
      ${pesanBox(galat, info)}
      <form method="post" action="/dashboard/acara/${acara.id}" class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-5">
        ${formulir({ nama: acara.nama, tema: acara.tema, kebutuhan: acara.kebutuhan, minggu: acara.minggu, tempat: `${acara.kota ?? "yerusalem"}:${acara.gedung}` }, terkunci, acara.minggu)}
        <fieldset>
          <legend class="${label}">Paket acara (paket terbit yang dimainkan di ${escapeHtml(acara.tempat)})</legend>
          ${tersedia.length ? `<div class="grid gap-2 sm:grid-cols-2">${tersedia.map((p) => `
            <label class="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer">
              <input type="checkbox" name="paket" value="${p.paketId}" class="mt-1 rounded text-primary" ${dipilih.has(p.paketId) ? "checked" : ""}>
              <span><b class="text-slate-700">${escapeHtml(p.paket)}</b><br><span class="text-xs text-slate-400">${p.total} soal · disusun ${escapeHtml(p.penyusun)}</span></span>
            </label>`).join("")}</div>
            <p class="mt-2 text-[11px] text-slate-400">Pilih paling banyak ${ACARA_PAKET_MAKS} paket. Paket yang dipasang selama acara berlangsung langsung ikut dihitung.</p>`
          : `<p class="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500"><i class="bi bi-info-circle"></i> Belum ada paket terbit untuk gedung ini. Atur tempat paket (Kota dan Gedung) di menu Paket &amp; Materi setelah paket diterbitkan, lalu kembali ke sini.</p>`}
        </fieldset>
        <div class="flex flex-wrap gap-2">
          <button type="submit" class="${tombolUtama}"><i class="bi bi-save"></i> Simpan perubahan</button>
          <a href="/dashboard/acara" class="${tombolSekunder}">Kembali</a>
        </div>
      </form>
    </div>`;
};

/** Kartu target untuk dashboard Pembuat Soal dan Pakar: acara berlangsung dan yang akan datang. */
export const TargetAcara = (acara: Acara[], seninIni: string) => acara.length ? `
  <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5" aria-label="Acara Mingguan">
    <h3 class="font-black text-primary flex items-center gap-2"><i class="bi bi-calendar-event-fill text-accent"></i> Acara Mingguan Logos World</h3>
    <p class="text-xs text-slate-500 mt-1">Ditentukan Ketua Tim. Siapkan paket yang dibutuhkan sebelum acaranya dimulai.</p>
    <div class="mt-3 grid gap-3 md:grid-cols-2">
      ${acara.map((a) => {
        const st = STATUS_STYLE[statusAcara(a.minggu, seninIni)];
        return `<article class="rounded-xl border border-slate-200 p-3">
          <div class="flex flex-wrap items-center gap-2"><span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${st.cls}">${st.label}</span>
            <span class="text-xs font-bold text-slate-500">${a.label}</span></div>
          <p class="mt-2 font-black text-slate-800">${escapeHtml(a.nama)}</p>
          <p class="text-xs text-slate-500">Tema: ${escapeHtml(a.tema)} · <i class="bi bi-geo-alt"></i> ${escapeHtml(a.tempat)}</p>
          ${a.kebutuhan ? `<p class="mt-2 text-sm text-slate-700 whitespace-pre-line break-words"><i class="bi bi-bullseye text-accent"></i> ${escapeHtml(a.kebutuhan)}</p>` : ""}
          <p class="mt-2 text-[11px] text-slate-400">${a.paket.length ? `${a.paket.length} paket sudah dipasang` : "Belum ada paket yang dipasang"}</p>
        </article>`;
      }).join("")}
    </div>
  </section>` : "";
