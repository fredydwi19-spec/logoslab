// Studio Paket tahap 1 (tahap 39): Kanvas Rancangan + Peta Cakupan Alkitab. Tahap 42 menambah jadwal mundur, saran penulis,
// tabel keahlian tim (Ketua), dan mode keroyok "Butuh bantuan".
// Semua data dimuat lewat /api/kanvas/:id dan ditampilkan dengan x-text (teks pengguna tidak pernah dimasukkan sebagai HTML).
import { KITAB_PB } from "../../utils/kanvas";
import { escapeHtml } from "../../utils/html";
import { APP_TIME_ZONE } from "../../utils/timezone";
import { tombolPanduan } from "./PanduanTim";

const input = "w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:ring-primary";
const label = "block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1";
const tombolUtama = "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-primary hover:bg-primary-dark text-highlight transition-colors disabled:opacity-50";
const tombolSekunder = "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-50";
const tombolKecil = "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50";

const script = (projectId: number) => `
<script>
window.kanvasRancangan = function () {
  const ID = ${Number(projectId)};
  const STATUS = {
    DRAF: { label: 'Sedang disusun', cls: 'bg-slate-100 text-slate-600' },
    DIAJUKAN: { label: 'Menunggu persetujuan', cls: 'bg-highlight-soft text-primary' },
    DISETUJUI: { label: 'Disetujui · siap ditulis', cls: 'bg-success/15 text-success' },
    PERLU_DIUBAH: { label: 'Perlu diubah', cls: 'bg-error/10 text-error' },
  };
  const SLOT = {
    KOSONG: { label: 'Kosong', cls: 'bg-white border-dashed border-slate-300' },
    DIAMBIL: { label: 'Sedang ditulis', cls: 'bg-highlight-soft border-highlight' },
    DRAF_SIAP: { label: 'Draf siap', cls: 'bg-primary-soft border-primary/40' },
    DIMASUKKAN: { label: 'Sudah di editor', cls: 'bg-success/10 border-success/40' },
  };
  return {
    memuat: true, galat: '', pesan: '', sibuk: false, d: null,
    formCabang: { kitab: '', pasalAwal: 1, pasalAkhir: 1, judul: '' },
    formSlot: {}, ubahCabangId: null, ubahCabang: {}, ubahSlotId: null, ubahSlot: {},
    drafId: null, draf: {}, catatanTinjau: '', calonRekan: '', kitabCakupan: '',
    STATUS, SLOT,
    async init() {
      await this.muat();
      this.memuat = false;
      setInterval(() => { if (!document.hidden && !this.sibuk) this.muat(true); }, 15000);
    },
    async muat(diam) {
      try {
        const res = await fetch('/api/kanvas/' + ID, { credentials: 'same-origin' });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.error || 'Kanvas gagal dimuat.');
        this.d = j; this.galat = '';
      } catch (e) { if (!diam || !this.d) this.galat = e.message || 'Kanvas gagal dimuat. Periksa koneksi lalu muat ulang.'; }
    },
    async aksi(nama, body, berhasil) {
      if (this.sibuk) return false;
      this.sibuk = true; this.pesan = '';
      try {
        const res = await fetch('/api/kanvas/' + ID + '/' + nama, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) { this.pesan = j.error || 'Gagal menyimpan.'; this.muat(true); return false; }
        const cakupan = this.d.cakupan;
        this.d = Object.assign({}, j, { cakupan });
        if (berhasil) this.pesan = '';
        if (['cabang-tambah', 'slot-tambah', 'slot-hapus'].includes(nama)) this.muat(true);
        return true;
      } catch (e) { this.pesan = 'Koneksi terputus. Coba lagi.'; return false; }
      finally { this.sibuk = false; }
    },
    get semuaSlot() { return this.d ? this.d.cabang.flatMap((c) => c.slot) : []; },
    hitung(st) { return this.semuaSlot.filter((s) => s.status === st).length; },
    get persen() { const n = this.semuaSlot.length; return n ? Math.round(100 * this.semuaSlot.filter((s) => s.status === 'DRAF_SIAP' || s.status === 'DIMASUKKAN').length / n) : 0; },
    pasalMaks(kitab) { const k = this.d && this.d.cakupan.find((x) => x.kitab === kitab); return k ? k.pasal.length : 1; },
    rentang(c) { return c.kitab + ' ' + (c.pasalAwal === c.pasalAkhir ? c.pasalAwal : c.pasalAwal + '–' + c.pasalAkhir); },
    milikku(s) { return s.diambilOleh === this.d.saya.id; },
    bolehLepas(s) { return s.status !== 'KOSONG' && s.status !== 'DIMASUKKAN' && (this.milikku(s) || this.d.saya.peran === 'PEMBUAT' || this.d.saya.peran === 'KETUA'); },
    sel(p) {
      if (!p.n) return 'bg-white border border-slate-200';
      if (p.n < 3) return 'bg-primary/15';
      if (p.n < 10) return 'bg-primary/45';
      if (p.n < 20) return 'bg-primary/75';
      return 'bg-primary';
    },
    totalKitab(k) { return k.pasal.reduce((a, p) => a + p.n, 0); },
    kosongKitab(k) { return k.pasal.filter((p) => !p.n).length; },
    get cakupanTampil() { return !this.d ? [] : this.kitabCakupan ? this.d.cakupan.filter((k) => k.kitab === this.kitabCakupan) : this.d.cakupan; },
    get ringkasCakupan() {
      if (!this.d) return { kosong: 0, total: 0 };
      const semua = this.d.cakupan.flatMap((k) => k.pasal);
      return { kosong: semua.filter((p) => !p.n).length, total: semua.length };
    },
    pilihPasal(kitab, i) {
      if (!this.d.izin.ubahStruktur) return;
      this.formCabang = { kitab, pasalAwal: i + 1, pasalAkhir: i + 1, judul: this.formCabang.judul };
      const el = document.getElementById('form-cabang');
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => document.getElementById('cabang-judul')?.focus(), 400); }
    },
    async tambahCabang() {
      if (await this.aksi('cabang-tambah', this.formCabang)) this.formCabang = { kitab: '', pasalAwal: 1, pasalAkhir: 1, judul: '' };
    },
    mulaiUbahCabang(c) { this.ubahCabangId = c.id; this.ubahCabang = { cabangId: c.id, kitab: c.kitab, pasalAwal: c.pasalAwal, pasalAkhir: c.pasalAkhir, judul: c.judul }; },
    async simpanCabang() { if (await this.aksi('cabang-ubah', this.ubahCabang)) this.ubahCabangId = null; },
    async hapusCabang(c) { if (confirm('Hapus bagian "' + c.judul + '" beserta slot kosongnya?')) await this.aksi('cabang-hapus', { cabangId: c.id }); },
    slotBaru(c) { if (!this.formSlot[c.id]) this.formSlot[c.id] = { tingkat: this.d.tingkat[0], fokus: '' }; return this.formSlot[c.id]; },
    async tambahSlot(c) { if (await this.aksi('slot-tambah', Object.assign({ cabangId: c.id }, this.formSlot[c.id]))) this.formSlot[c.id] = { tingkat: this.formSlot[c.id].tingkat, fokus: '' }; },
    mulaiUbahSlot(s) { this.ubahSlotId = s.id; this.ubahSlot = { slotId: s.id, tingkat: s.tingkat, fokus: s.fokus }; },
    async simpanSlot() { if (await this.aksi('slot-ubah', this.ubahSlot)) this.ubahSlotId = null; },
    async hapusSlot(s) { if (confirm('Hapus slot "' + s.fokus + '"?')) await this.aksi('slot-hapus', { slotId: s.id }); },
    bukaDraf(s) { this.drafId = s.id; this.draf = { slotId: s.id, drafSoal: s.drafSoal || '', drafJawaban: s.drafJawaban || '', drafRujukan: s.drafRujukan || '' }; this.$nextTick(() => document.getElementById('draf-' + s.id)?.focus()); },
    async simpanDraf() { if (await this.aksi('slot-draf', this.draf)) this.drafId = null; },
    async lepas(s) { if (confirm(s.drafSoal ? 'Lepas slot ini? Draf yang sudah ditulis ikut terhapus.' : 'Lepas slot ini supaya bisa diambil orang lain?')) await this.aksi('slot-lepas', { slotId: s.id }); },
    async tinjau(keputusan) { if (await this.aksi('tinjau', { keputusan, catatan: this.catatanTinjau })) this.catatanTinjau = ''; },
    async ajukan() { if (confirm('Ajukan rancangan ini untuk disetujui? Selama ditinjau, bagian dan slot tidak bisa diubah.')) await this.aksi('ajukan'); },
    async bukaLagi() { if (confirm('Buka kembali rancangan untuk diubah? Rancangan perlu diajukan dan disetujui lagi sebelum slot bisa diambil.')) await this.aksi('buka-lagi'); },
    async undang() { if (this.calonRekan && await this.aksi('rekan-undang', { userId: Number(this.calonRekan) })) this.calonRekan = ''; },
    tgl(d) { return d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'; },
    sisa(d) {
      const hari = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
      return hari > 1 ? hari + ' hari lagi' : hari === 1 ? 'besok' : hari === 0 ? 'hari ini' : 'lewat ' + (-hari) + ' hari';
    },
    langkahCls(l) {
      if (l.keadaan === 'SELESAI') return 'border-success/40 bg-success/10 text-success';
      if (l.terlambat) return 'border-error/40 bg-error/10 text-error';
      if (l.keadaan === 'SEKARANG') return 'border-primary bg-primary-soft text-primary';
      return 'border-slate-200 bg-white text-slate-500';
    },
    get terlambat() { return !!(this.d && this.d.jadwal && this.d.jadwal.langkah.some((l) => l.terlambat)); },
    saranBuka: {},
    async undangSaran(u, c) { if (confirm('Undang ' + u.name + ' sebagai rekan untuk bagian "' + c.judul + '"?')) await this.aksi('rekan-undang', { userId: u.id, cabangId: c.id }); },
    async mintaBantuan() { if (confirm('Minta bantuan? Semua Pembuat Soal mendapat pemberitahuan dan boleh mengambil slot kosong paket ini; yang mengambil otomatis menjadi rekan.')) await this.aksi('bantuan-buka'); },
    async tutupBantuan() { if (confirm('Tutup permintaan bantuan? Slot yang sudah diambil relawan tetap milik mereka.')) await this.aksi('bantuan-tutup'); },
    async keluarkan(r) { if (confirm('Keluarkan ' + r.name + ' dari paket ini? Slot yang belum berisi draf akan dikosongkan.')) await this.aksi('rekan-keluarkan', { userId: r.id }); },
  };
};
</script>`;

/** Halaman Kanvas Rancangan sebuah paket. */
export function KanvasRancanganPage({ projectId, kembali }: { projectId: number; kembali: string }) {
  const kitabOpsi = KITAB_PB.map((k) => `<option value="${k.nama}">${k.nama}</option>`).join("");
  return `${script(projectId)}
<div x-data="kanvasRancangan()" x-init="init()" class="space-y-6">
  <div class="flex items-center gap-4 bg-primary p-4 md:p-6 rounded-xl shadow-lg border-b-4 border-highlight">
    <span class="h-12 w-12 shrink-0 rounded-xl bg-white/10 text-highlight flex items-center justify-center text-2xl"><i class="bi bi-diagram-3-fill"></i></span>
    <div class="min-w-0">
      <h2 class="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">Kanvas Rancangan</h2>
      <p class="text-xs md:text-sm text-white/70 mt-1">Susun kerangka paket bersama: bagian Alkitab, slot soal, lalu bagi tugas menulisnya.</p>
    </div>
    <span class="ml-auto">${tombolPanduan("kanvas", "Panduan Kanvas Rancangan", { gelap: true })}</span>
  </div>

  <div x-show="memuat" class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500"><i class="bi bi-arrow-repeat animate-spin inline-block"></i> Memuat kanvas…</div>
  <p x-show="!memuat && galat" x-cloak role="alert" class="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm font-semibold text-error"><i class="bi bi-exclamation-triangle"></i> <span x-text="galat"></span></p>

  <template x-if="d">
  <div class="space-y-6">
    <!-- Ringkasan paket dan status rancangan -->
    <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-[10px] font-bold uppercase tracking-widest text-slate-400"><span x-text="d.project.gameType"></span> · <span x-text="d.project.tempat"></span></p>
          <h3 class="text-lg font-black text-primary leading-tight break-words" x-text="d.project.title"></h3>
          <p class="text-xs text-slate-500 mt-1">Pembuat utama: <b x-text="d.project.pembuat"></b> · Pakar: <b x-text="d.project.pakar || 'belum ditentukan'"></b> · Peranmu: <b x-text="{KETUA:'Ketua Tim',PEMBUAT:'Pembuat utama',PAKAR:'Pakar',REKAN:'Rekan',RELAWAN:'Relawan (butuh bantuan)'}[d.saya.peran]"></b></p>
        </div>
        <span class="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest" :class="STATUS[d.rancangan.status].cls" x-text="STATUS[d.rancangan.status].label"></span>
      </div>

      <ol class="grid gap-2 sm:grid-cols-3 text-xs">
        <li class="rounded-xl px-3 py-2 border" :class="['DRAF','PERLU_DIUBAH'].includes(d.rancangan.status) ? 'border-primary bg-primary-soft text-primary font-bold' : 'border-slate-200 text-slate-500'"><b>1. Susun</b> bagian Alkitab dan slot soal, lalu ajukan.</li>
        <li class="rounded-xl px-3 py-2 border" :class="d.rancangan.status === 'DIAJUKAN' ? 'border-primary bg-primary-soft text-primary font-bold' : 'border-slate-200 text-slate-500'"><b>2. Disetujui</b> Pakar atau Ketua Tim.</li>
        <li class="rounded-xl px-3 py-2 border" :class="d.rancangan.status === 'DISETUJUI' ? 'border-primary bg-primary-soft text-primary font-bold' : 'border-slate-200 text-slate-500'"><b>3. Tulis</b>: ambil slot, tulis draf, Pembuat utama memasukkannya ke editor.</li>
      </ol>

      <p x-show="d.rancangan.catatan" class="rounded-xl border-l-4 px-4 py-2 text-sm whitespace-pre-line break-words" :class="d.rancangan.status === 'PERLU_DIUBAH' ? 'border-error bg-error/5 text-slate-700' : 'border-highlight bg-slate-50 text-slate-700'">
        <b>Catatan <span x-text="d.rancangan.peninjau || 'peninjau'"></span>:</b> <span x-text="d.rancangan.catatan"></span>
      </p>

      <div x-show="d.bantuan.aktif" class="rounded-xl border border-accent/40 bg-accent-soft/50 px-4 py-2 text-sm text-slate-700">
        <i class="bi bi-megaphone-fill text-accent"></i> <b class="text-accent">Butuh bantuan.</b>
        <span x-show="d.saya.peran === 'RELAWAN'">Ketua Tim meminta bantuan menulis soal paket ini. Ambil satu slot kosong; kamu otomatis menjadi rekan paket dan bisa menulis drafnya.</span>
        <span x-show="d.saya.peran !== 'RELAWAN'">Slot kosong paket ini boleh diambil Pembuat Soal mana pun; yang mengambil otomatis menjadi rekan.</span>
      </div>

      <div x-show="d.jadwal" class="space-y-2">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-[11px] font-bold uppercase tracking-widest text-slate-500"><i class="bi bi-calendar-week"></i> Jadwal mundur ${tombolPanduan("penugasan-cerdas", "Cara jadwal mundur dihitung")}</p>
          <p class="text-[11px] text-slate-500">Tenggat paket: <b class="text-primary" x-text="d.jadwal && tgl(d.jadwal.tenggat)"></b>
            <span x-show="d.jadwal && !d.jadwal.terbit" x-text="d.jadwal && '(' + sisa(d.jadwal.tenggat) + ')'"></span></p>
        </div>
        <ol class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <template x-for="(l, i) in (d.jadwal ? d.jadwal.langkah : [])" :key="l.tahap">
            <li class="rounded-xl border px-3 py-2" :class="langkahCls(l)">
              <p class="font-bold flex items-center gap-1">
                <i class="bi" :class="l.keadaan === 'SELESAI' ? 'bi-check-circle-fill' : (l.terlambat ? 'bi-exclamation-circle-fill' : (l.keadaan === 'SEKARANG' ? 'bi-play-circle-fill' : 'bi-circle'))"></i>
                <span x-text="(i + 1) + '. ' + l.label"></span>
              </p>
              <p class="mt-0.5 text-[11px]" :class="l.keadaan === 'NANTI' ? 'text-slate-400' : ''">
                Batas <span x-text="tgl(l.batas)"></span>
                <span x-show="l.keadaan === 'SEKARANG'" x-text="'· ' + (l.terlambat ? 'tertinggal, ' : '') + sisa(l.batas)"></span>
                <span x-show="l.keadaan === 'SELESAI'">· selesai</span>
              </p>
            </li>
          </template>
        </ol>
        <p x-show="d.jadwal && d.jadwal.terbit" class="text-[11px] text-success font-semibold"><i class="bi bi-check2-all"></i> Paket sudah terbit.</p>
        <p x-show="terlambat" class="text-[11px] text-error">Tahap yang tertinggal diingatkan otomatis lewat pemberitahuan kepada pemegangnya dan Ketua Tim (sekali per tahap).</p>
      </div>
      <p x-show="!d.jadwal" class="text-[11px] text-slate-400"><i class="bi bi-calendar-x"></i> Paket ini belum punya tenggat, jadi jadwal mundur belum bisa dihitung. Ketua Tim bisa mengisinya saat mengubah paket.</p>

      <div x-show="semuaSlot.length" class="space-y-1">
        <div class="flex justify-between text-[11px] font-bold text-slate-500"><span>Progres menulis</span><span x-text="persen + '%'"></span></div>
        <div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full bg-success transition-all" :style="'width:' + persen + '%'"></div></div>
        <p class="text-[11px] text-slate-500"><span x-text="semuaSlot.length"></span> slot · <span x-text="hitung('KOSONG')"></span> kosong · <span x-text="hitung('DIAMBIL')"></span> sedang ditulis · <span x-text="hitung('DRAF_SIAP')"></span> draf siap · <span x-text="hitung('DIMASUKKAN')"></span> sudah di editor</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button x-show="d.izin.ajukan" @click="ajukan()" :disabled="sibuk || !semuaSlot.length" class="${tombolUtama}"><i class="bi bi-send"></i> Ajukan rancangan</button>
        <button x-show="d.izin.aturBantuan && !d.bantuan.aktif" @click="mintaBantuan()" :disabled="sibuk || !hitung('KOSONG')" :title="hitung('KOSONG') ? '' : 'Tidak ada slot kosong'" class="${tombolSekunder} !border-accent !text-accent"><i class="bi bi-megaphone"></i> Butuh bantuan</button>
        <button x-show="d.izin.aturBantuan && d.bantuan.aktif" @click="tutupBantuan()" :disabled="sibuk" class="${tombolSekunder}"><i class="bi bi-megaphone"></i> Tutup permintaan bantuan</button>
        <button x-show="d.izin.bukaLagi" @click="bukaLagi()" :disabled="sibuk" class="${tombolSekunder}"><i class="bi bi-pencil-square"></i> Buka kembali untuk diubah</button>
        <a :href="'/dashboard/uji-main/' + d.project.id" class="${tombolSekunder}"><i class="bi bi-clipboard2-check"></i> Uji main &amp; laporan</a>
        <a href="${escapeHtml(kembali)}" class="${tombolSekunder}"><i class="bi bi-arrow-left"></i> Kembali ke dashboard</a>
      </div>
      <div x-show="d.izin.tinjau" class="rounded-xl border border-highlight bg-highlight-soft/50 p-3 space-y-2">
        <label class="${label}" for="catatan-tinjau">Catatan tinjauan (wajib bila perlu diubah)</label>
        <textarea id="catatan-tinjau" x-model="catatanTinjau" maxlength="1000" rows="2" class="${input}" placeholder="Mis. tambah satu slot SULIT tentang Paulus di Atena."></textarea>
        <div class="flex flex-wrap gap-2">
          <button @click="tinjau('SETUJU')" :disabled="sibuk" class="${tombolUtama}"><i class="bi bi-check2-circle"></i> Setujui rancangan</button>
          <button @click="tinjau('UBAH')" :disabled="sibuk" class="${tombolSekunder}"><i class="bi bi-arrow-counterclockwise"></i> Perlu diubah</button>
        </div>
      </div>
      <p x-show="pesan" role="alert" class="rounded-xl border border-error/30 bg-error/10 px-4 py-2 text-sm font-semibold text-error"><i class="bi bi-exclamation-triangle"></i> <span x-text="pesan"></span></p>
    </section>

    <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <!-- Kanvas -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 overflow-hidden">
        <div class="mx-auto max-w-md rounded-2xl border-2 border-primary bg-primary-soft px-4 py-3 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-primary/70">Tema paket</p>
          <p class="font-black text-primary leading-tight break-words" x-text="d.project.title"></p>
          <p x-show="d.project.description" class="text-xs text-slate-600 mt-1 line-clamp-3 break-words" x-text="d.project.description"></p>
        </div>
        <div x-show="d.cabang.length || d.izin.ubahStruktur" class="mx-auto h-6 w-0.5 bg-primary/30"></div>

        <div x-show="!d.cabang.length && !d.izin.ubahStruktur" class="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Kanvas masih kosong. Pembuat utama atau Ketua Tim menyusun bagian Alkitab dan slot soalnya.</div>

        <div class="flex flex-col md:flex-row md:items-start gap-4 md:overflow-x-auto pb-2 md:border-t-2 md:border-primary/20 md:pt-4">
          <template x-for="c in d.cabang" :key="c.id">
            <div class="md:w-72 md:shrink-0 rounded-2xl border border-slate-200 bg-page p-3 space-y-3">
              <div x-show="ubahCabangId !== c.id">
                <p class="text-[10px] font-black uppercase tracking-widest text-accent" x-text="rentang(c)"></p>
                <div class="flex items-start justify-between gap-2">
                  <p class="font-bold text-primary leading-tight break-words" x-text="c.judul"></p>
                  <span x-show="d.izin.ubahStruktur" class="flex gap-1 shrink-0">
                    <button @click="mulaiUbahCabang(c)" class="text-slate-400 hover:text-primary" title="Ubah bagian" aria-label="Ubah bagian"><i class="bi bi-pencil"></i></button>
                    <button @click="hapusCabang(c)" class="text-slate-400 hover:text-error" title="Hapus bagian" aria-label="Hapus bagian"><i class="bi bi-trash"></i></button>
                  </span>
                </div>
              </div>
              <div x-show="d.saran[c.id] && ubahCabangId !== c.id" class="rounded-xl border border-primary/15 bg-white">
                <button type="button" @click="saranBuka[c.id] = !saranBuka[c.id]" class="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-bold text-primary">
                  <span><i class="bi bi-stars text-highlight"></i> Saran penulis · <span x-text="d.saran[c.id] && d.saran[c.id].kelompok"></span></span>
                  <i class="bi" :class="saranBuka[c.id] ? 'bi-chevron-up' : 'bi-chevron-down'"></i>
                </button>
                <ul x-show="saranBuka[c.id]" class="px-2.5 pb-2 space-y-1.5">
                  <template x-for="u in (d.saran[c.id] ? d.saran[c.id].daftar : [])" :key="u.id">
                    <li class="flex items-start justify-between gap-2 text-xs">
                      <span class="min-w-0"><b class="text-slate-800" x-text="u.name"></b><span class="block text-[10px] text-slate-500" x-text="u.alasan"></span></span>
                      <span x-show="u.diTim" class="shrink-0 px-2 py-0.5 rounded-full bg-primary-soft text-primary text-[9px] font-black uppercase tracking-widest">Di tim</span>
                      <button x-show="!u.diTim && d.izin.undangRekan" @click="undangSaran(u, c)" :disabled="sibuk" class="${tombolKecil} shrink-0 bg-white border-primary text-primary"><i class="bi bi-person-plus"></i> Undang</button>
                    </li>
                  </template>
                  <li x-show="d.saran[c.id] && !d.saran[c.id].daftar.length" class="text-[11px] text-slate-400 italic">Belum ada Pembuat Soal.</li>
                </ul>
              </div>
              <form x-show="ubahCabangId === c.id" @submit.prevent="simpanCabang()" class="space-y-2">
                <select x-model="ubahCabang.kitab" class="${input}">${kitabOpsi}</select>
                <div class="flex gap-2"><input type="number" min="1" :max="pasalMaks(ubahCabang.kitab)" x-model.number="ubahCabang.pasalAwal" class="${input}" aria-label="Pasal awal"><input type="number" min="1" :max="pasalMaks(ubahCabang.kitab)" x-model.number="ubahCabang.pasalAkhir" class="${input}" aria-label="Pasal akhir"></div>
                <input x-model="ubahCabang.judul" maxlength="120" class="${input}" aria-label="Judul bagian">
                <div class="flex gap-2"><button class="${tombolUtama}" :disabled="sibuk">Simpan</button><button type="button" @click="ubahCabangId = null" class="${tombolSekunder}">Batal</button></div>
              </form>

              <template x-for="s in c.slot" :key="s.id">
                <div class="rounded-xl border p-2.5 space-y-1.5" :class="SLOT[s.status].cls">
                  <template x-if="ubahSlotId !== s.id">
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[9px] font-black tracking-widest text-primary" x-text="s.tingkat"></span>
                        <span class="text-[10px] font-bold text-slate-500" x-text="SLOT[s.status].label"></span>
                      </div>
                      <p class="text-sm text-slate-800 break-words" x-text="s.fokus"></p>
                      <p x-show="s.namaPengambil" class="text-[11px] text-slate-500"><i class="bi bi-person"></i> <span x-text="milikku(s) ? 'Kamu' : s.namaPengambil"></span></p>
                      <div x-show="s.drafSoal && drafId !== s.id" class="rounded-lg bg-white/80 border border-slate-200 p-2 text-xs text-slate-700 space-y-0.5">
                        <p class="whitespace-pre-line break-words" x-text="s.drafSoal"></p>
                        <p x-show="s.drafJawaban"><b>Jawaban:</b> <span x-text="s.drafJawaban"></span></p>
                        <p x-show="s.drafRujukan" class="text-slate-500"><i class="bi bi-book"></i> <span x-text="s.drafRujukan"></span></p>
                      </div>
                      <form x-show="drafId === s.id" @submit.prevent="simpanDraf()" class="space-y-1.5">
                        <textarea :id="'draf-' + s.id" x-model="draf.drafSoal" rows="3" maxlength="2000" class="${input}" placeholder="Tulis soalnya (pertanyaan, pilihan, atau petunjuk TTS)…"></textarea>
                        <input x-model="draf.drafJawaban" maxlength="255" class="${input}" placeholder="Jawaban benar">
                        <input x-model="draf.drafRujukan" maxlength="80" class="${input}" placeholder="Rujukan ayat, mis. Kisah Para Rasul 9:3-6">
                        <div class="flex gap-2"><button class="${tombolUtama}" :disabled="sibuk">Simpan draf</button><button type="button" @click="drafId = null" class="${tombolSekunder}">Batal</button></div>
                      </form>
                      <div class="flex flex-wrap gap-1.5">
                        <button x-show="d.izin.ambilSlot && s.status === 'KOSONG'" @click="aksi('slot-ambil', { slotId: s.id })" :disabled="sibuk" class="${tombolKecil} bg-primary border-primary text-highlight"><i class="bi bi-hand-index"></i> Ambil</button>
                        <button x-show="milikku(s) && s.status !== 'DIMASUKKAN' && drafId !== s.id" @click="bukaDraf(s)" class="${tombolKecil} bg-white border-primary text-primary"><i class="bi bi-pencil"></i> <span x-text="s.drafSoal ? 'Ubah draf' : 'Tulis draf'"></span></button>
                        <button x-show="d.izin.tandaiDimasukkan && (s.status === 'DRAF_SIAP' || s.status === 'DIMASUKKAN')" @click="aksi('slot-dimasukkan', { slotId: s.id })" :disabled="sibuk" class="${tombolKecil} bg-white border-success text-success"><i class="bi" :class="s.status === 'DIMASUKKAN' ? 'bi-arrow-counterclockwise' : 'bi-check2-square'"></i> <span x-text="s.status === 'DIMASUKKAN' ? 'Batal tandai' : 'Sudah di editor'"></span></button>
                        <button x-show="bolehLepas(s) && drafId !== s.id" @click="lepas(s)" :disabled="sibuk" class="${tombolKecil} bg-white border-slate-300 text-slate-500"><i class="bi bi-x-lg"></i> Lepas</button>
                        <button x-show="d.izin.ubahStruktur" @click="mulaiUbahSlot(s)" class="${tombolKecil} bg-white border-slate-300 text-slate-500" aria-label="Ubah slot"><i class="bi bi-pencil"></i></button>
                        <button x-show="d.izin.ubahStruktur && (s.status === 'KOSONG' || s.status === 'DIAMBIL')" @click="hapusSlot(s)" :disabled="sibuk" class="${tombolKecil} bg-white border-slate-300 text-slate-500 hover:text-error" aria-label="Hapus slot"><i class="bi bi-trash"></i></button>
                      </div>
                    </div>
                  </template>
                  <form x-show="ubahSlotId === s.id" @submit.prevent="simpanSlot()" class="space-y-1.5">
                    <select x-model="ubahSlot.tingkat" class="${input}"><template x-for="t in d.tingkat" :key="t"><option :value="t" x-text="t"></option></template></select>
                    <input x-model="ubahSlot.fokus" maxlength="200" class="${input}" aria-label="Fokus soal">
                    <div class="flex gap-2"><button class="${tombolUtama}" :disabled="sibuk">Simpan</button><button type="button" @click="ubahSlotId = null" class="${tombolSekunder}">Batal</button></div>
                  </form>
                </div>
              </template>
              <p x-show="!c.slot.length" class="text-xs text-slate-400 italic">Belum ada slot soal.</p>

              <form x-show="d.izin.ubahStruktur" @submit.prevent="tambahSlot(c)" class="rounded-xl border border-dashed border-primary/30 bg-white p-2 space-y-1.5">
                <p class="${label}">Tambah slot soal</p>
                <select x-model="slotBaru(c).tingkat" class="${input}" aria-label="Tingkat"><template x-for="t in d.tingkat" :key="t"><option :value="t" x-text="t" :selected="t === slotBaru(c).tingkat"></option></template></select>
                <input x-model="slotBaru(c).fokus" maxlength="200" class="${input}" placeholder="Fokus, mis. tokoh: Ananias" aria-label="Fokus soal">
                <button class="${tombolSekunder} w-full" :disabled="sibuk"><i class="bi bi-plus-lg"></i> Tambah slot</button>
              </form>
            </div>
          </template>

          <form id="form-cabang" x-show="d.izin.ubahStruktur" @submit.prevent="tambahCabang()" class="md:w-72 md:shrink-0 rounded-2xl border-2 border-dashed border-primary/30 p-3 space-y-2 self-start">
            <p class="font-bold text-primary"><i class="bi bi-plus-circle"></i> Tambah bagian Alkitab</p>
            <p class="text-[11px] text-slate-500">Tip: klik pasal di Peta Cakupan untuk mengisi kitab dan pasal.</p>
            <div><label class="${label}" for="cabang-kitab">Kitab</label>
              <select id="cabang-kitab" x-model="formCabang.kitab" class="${input}" required><option value="">Pilih kitab…</option>${kitabOpsi}</select></div>
            <div class="flex gap-2">
              <div class="flex-1"><label class="${label}" for="cabang-awal">Pasal awal</label><input id="cabang-awal" type="number" min="1" :max="pasalMaks(formCabang.kitab)" x-model.number="formCabang.pasalAwal" class="${input}" required></div>
              <div class="flex-1"><label class="${label}" for="cabang-akhir">Pasal akhir</label><input id="cabang-akhir" type="number" min="1" :max="pasalMaks(formCabang.kitab)" x-model.number="formCabang.pasalAkhir" class="${input}" required></div>
            </div>
            <div><label class="${label}" for="cabang-judul">Judul bagian</label><input id="cabang-judul" x-model="formCabang.judul" minlength="3" maxlength="120" class="${input}" placeholder="Pertobatan Saulus" required></div>
            <button class="${tombolUtama} w-full" :disabled="sibuk"><i class="bi bi-plus-lg"></i> Tambah bagian</button>
          </form>
        </div>
      </section>

      <aside class="space-y-6">
        <!-- Rekan -->
        <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <h3 class="font-bold text-primary"><i class="bi bi-people-fill"></i> Rekan paket</h3>
          <p class="text-xs text-slate-500">Rekan ikut mengambil slot dan menulis draf soal. Hanya Pembuat utama yang memasukkan draf ke editor paket.</p>
          <ul class="space-y-1.5">
            <template x-for="r in d.rekan" :key="r.id">
              <li class="flex items-center justify-between gap-2 rounded-xl bg-page px-3 py-2 text-sm">
                <span class="truncate"><i class="bi bi-person-circle text-primary"></i> <span x-text="r.name"></span></span>
                <button x-show="d.izin.undangRekan" @click="keluarkan(r)" :disabled="sibuk" class="text-slate-400 hover:text-error" title="Keluarkan rekan" aria-label="Keluarkan rekan"><i class="bi bi-person-dash"></i></button>
              </li>
            </template>
          </ul>
          <p x-show="!d.rekan.length" class="text-xs text-slate-400 italic">Belum ada rekan.</p>
          <form x-show="d.izin.undangRekan" @submit.prevent="undang()" class="flex gap-2">
            <select x-model="calonRekan" class="${input}" aria-label="Pilih Pembuat Soal">
              <option value="">Pilih Pembuat Soal…</option>
              <template x-for="u in d.kandidatRekan" :key="u.id"><option :value="u.id" x-text="u.name"></option></template>
            </select>
            <button class="${tombolUtama}" :disabled="sibuk || !calonRekan" title="Undang"><i class="bi bi-person-plus"></i></button>
          </form>
        </section>

        <!-- Keahlian tim (Ketua Tim) -->
        <section x-show="d.keahlian" class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <h3 class="font-bold text-primary"><i class="bi bi-stars"></i> Keahlian tim</h3>
          <p class="text-xs text-slate-500">Jumlah soal tiap Pembuat Soal yang lolos Pakar per kelompok kitab (dari rujukan ayat). Kotak lebih gelap = skor lebih tinggi; skor turun bila paketnya sering direvisi. Tugas 0 (hijau) = sedang luang.</p>
          <div class="overflow-x-auto">
            <table class="w-full text-[11px]">
              <thead><tr class="text-slate-400">
                <th class="text-left font-bold py-1 pr-1">Nama</th>
                <template x-for="k in (d.keahlian ? d.keahlian.kelompok : [])" :key="k.kunci"><th class="font-bold px-0.5" :title="k.nama" x-text="k.singkat"></th></template>
                <th class="font-bold px-0.5" title="Tugas aktif: paket yang sedang dikerjakan + slot yang sedang diambil (0 = luang)">Tugas</th>
              </tr></thead>
              <tbody>
                <template x-for="o in (d.keahlian ? d.keahlian.orang : [])" :key="o.id">
                  <tr class="border-t border-slate-100">
                    <td class="py-1 pr-1 font-semibold text-slate-700 truncate max-w-[5.5rem]" :title="o.name" x-text="o.name"></td>
                    <template x-for="k in d.keahlian.kelompok" :key="k.kunci">
                      <td class="px-0.5 py-1 text-center"><span class="inline-block min-w-[1.5rem] rounded-md px-1 py-0.5 font-bold tabular-nums"
                        :class="!o.nilai[k.kunci].skor ? 'text-slate-300' : (o.nilai[k.kunci].skor >= 10 ? 'bg-primary text-white' : 'bg-primary/15 text-primary')"
                        :title="o.nilai[k.kunci].soal + ' soal, skor ' + o.nilai[k.kunci].skor" x-text="o.nilai[k.kunci].soal"></span></td>
                    </template>
                    <td class="px-0.5 py-1 text-center tabular-nums" :class="o.beban ? 'text-slate-600' : 'text-success font-bold'" :title="o.beban ? o.beban + ' tugas aktif' : 'sedang luang'" x-text="o.beban"></td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
          <p x-show="d.keahlian && !d.keahlian.orang.length" class="text-xs text-slate-400 italic">Belum ada Pembuat Soal.</p>
        </section>

        <!-- Peta Cakupan Alkitab -->
        <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <h3 class="font-bold text-primary"><i class="bi bi-grid-3x3-gap-fill"></i> Peta Cakupan Alkitab</h3>
          <p class="text-xs text-slate-500">Jumlah soal di Bank per pasal Perjanjian Baru (dari rujukan ayat di penjelasan soal). <b x-text="ringkasCakupan.kosong"></b> dari <span x-text="ringkasCakupan.total"></span> pasal belum punya soal.</p>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
            <span class="inline-flex items-center gap-1"><span class="h-3 w-3 rounded-sm bg-white border border-slate-200"></span>0</span>
            <span class="inline-flex items-center gap-1"><span class="h-3 w-3 rounded-sm bg-primary/15"></span>1–2</span>
            <span class="inline-flex items-center gap-1"><span class="h-3 w-3 rounded-sm bg-primary/45"></span>3–9</span>
            <span class="inline-flex items-center gap-1"><span class="h-3 w-3 rounded-sm bg-primary/75"></span>10–19</span>
            <span class="inline-flex items-center gap-1"><span class="h-3 w-3 rounded-sm bg-primary"></span>20+</span>
            <span class="inline-flex items-center gap-1"><span class="h-3 w-3 rounded-sm bg-white ring-2 ring-accent"></span>direncanakan</span>
          </div>
          <select x-model="kitabCakupan" class="${input}" aria-label="Tampilkan kitab"><option value="">Semua kitab</option>${kitabOpsi}</select>
          <div class="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
            <template x-for="k in cakupanTampil" :key="k.kitab">
              <div>
                <p class="text-[11px] font-bold text-slate-700 flex justify-between"><span x-text="k.kitab"></span><span class="font-normal text-slate-400"><span x-text="totalKitab(k)"></span> soal · <span x-text="kosongKitab(k)"></span> pasal kosong</span></p>
                <div class="flex flex-wrap gap-1 mt-0.5">
                  <template x-for="(p, i) in k.pasal" :key="i">
                    <button type="button" @click="pilihPasal(k.kitab, i)" :class="[sel(p), p.rencana ? 'ring-2 ring-accent' : '', d.izin.ubahStruktur ? 'hover:scale-125 cursor-pointer' : 'cursor-default']"
                      class="h-4 w-4 rounded-sm text-[0] transition-transform" :title="k.kitab + ' ' + (i + 1) + ': ' + p.n + ' soal di Bank' + (p.rencana ? ', ' + p.rencana + ' slot direncanakan' : '')"
                      :aria-label="k.kitab + ' pasal ' + (i + 1) + ', ' + p.n + ' soal'" x-text="i + 1"></button>
                  </template>
                </div>
              </div>
            </template>
          </div>
        </section>
      </aside>
    </div>
  </div>
  </template>
</div>`;
}

/** Kartu di dashboard Pembuat Soal: paket milik orang lain tempat ia diundang sebagai rekan. Kosong = tidak tampil. */
export function DaftarPaketRekan(list: { id: number; title: string; gameType: string | null; pembuat: string }[]) {
  if (!list.length) return "";
  return `
  <section class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-3">
    <h3 class="font-bold text-primary"><i class="bi bi-people-fill"></i> Paket sebagai rekan</h3>
    <p class="text-xs text-slate-500">Kamu diundang ikut menulis soal di paket ini. Buka Kanvas Rancangan untuk mengambil slot soal.</p>
    <ul class="grid gap-2 md:grid-cols-2">
      ${list.map((p) => `
      <li><a href="/dashboard/kanvas/${Number(p.id)}" class="flex items-center gap-3 rounded-xl border border-slate-200 bg-page px-3 py-2 hover:border-primary transition-colors">
        <span class="h-9 w-9 shrink-0 rounded-lg bg-primary-soft text-primary flex items-center justify-center"><i class="bi bi-diagram-3"></i></span>
        <span class="min-w-0"><span class="block font-semibold text-slate-800 truncate">${escapeHtml(p.title)}</span>
        <span class="block text-[11px] text-slate-500">${escapeHtml(p.gameType ?? "-")} · Pembuat utama: ${escapeHtml(p.pembuat)}</span></span>
      </a></li>`).join("")}
    </ul>
  </section>`;
}

/** Kartu di dashboard Pembuat Soal: paket yang sedang "Butuh bantuan" (mode keroyok). Kosong = tidak tampil. */
export function DaftarButuhBantuan(list: { id: number; title: string; gameType: string | null; deadline: Date | null; kosong: number }[]) {
  if (!list.length) return "";
  const tgl = (d: Date | null) => d ? new Date(d).toLocaleDateString("id-ID", { timeZone: APP_TIME_ZONE, day: "numeric", month: "short" }) : "-";
  return `
  <section class="bg-white rounded-2xl border border-accent/30 shadow-sm p-4 md:p-5 space-y-3">
    <h3 class="font-bold text-accent"><i class="bi bi-megaphone-fill"></i> Paket butuh bantuan</h3>
    <p class="text-xs text-slate-500">Ketua Tim meminta bantuan menulis soal. Ambil satu slot kosong bila kamu sedang luang; kamu otomatis menjadi rekan paket itu.</p>
    <ul class="grid gap-2 md:grid-cols-2">
      ${list.map((p) => `
      <li><a href="/dashboard/kanvas/${Number(p.id)}" class="flex items-center gap-3 rounded-xl border border-accent/30 bg-accent-soft/40 px-3 py-2 hover:border-accent transition-colors">
        <span class="h-9 w-9 shrink-0 rounded-lg bg-accent text-white flex items-center justify-center"><i class="bi bi-hand-index"></i></span>
        <span class="min-w-0"><span class="block font-semibold text-slate-800 truncate">${escapeHtml(p.title)}</span>
        <span class="block text-[11px] text-slate-500">${escapeHtml(p.gameType ?? "-")} · <b class="text-accent">${Number(p.kosong)} slot kosong</b> · tenggat ${escapeHtml(tgl(p.deadline))}</span></span>
      </a></li>`).join("")}
    </ul>
  </section>`;
}
