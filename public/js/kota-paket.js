// Paket Soal di gedung Logos World: pilihan "Main per tema" dan baris sumber soal
// ("Disusun oleh … · Ditinjau oleh …"). Data dari GET /api/kota/paket (src/utils/paketKota.ts).
// Semua teks dari server dipasang dengan textContent.

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
const icon = (name) => el('i', 'bi ' + name);
const LEVEL_NAME = { MUDAH: 'Mudah', SEDANG: 'Sedang', SULIT: 'Sulit', BONUS: 'Bonus' };

// Disimpan sebentar per gedung: setiap gedung hanya menampilkan paket yang dipilih Ketua Tim untuknya
const cache = new Map(); // gedung -> { at, data }
async function loadPaket(gedung) {
  const hit = cache.get(gedung);
  if (hit && Date.now() - hit.at < 60_000) return hit.data;
  const res = await fetch('/api/kota/paket?gedung=' + encodeURIComponent(gedung || ''));
  if (!res.ok) throw new Error('Daftar tema tidak bisa dimuat.');
  const data = await res.json();
  cache.set(gedung, { at: Date.now(), data });
  return data;
}

/** Baris kecil sumber soal. sumber = { paket, penyusun, peninjau } atau null (soal lama). */
export function sumberLine(sumber, cls = 'mt-2') {
  const p = el('p', cls + ' text-[11px] leading-snug text-white/60');
  if (!sumber) {
    p.append(icon('bi-archive mr-1'), document.createTextNode('Soal lama · belum ditinjau Pakar'));
    return p;
  }
  p.append(icon('bi-person-check mr-1 text-highlight'), document.createTextNode('Tema "' + sumber.paket + '" · Disusun oleh '),
    el('b', 'text-white/85', sumber.penyusun), document.createTextNode(' · Ditinjau oleh '), el('b', 'text-white/85', sumber.peninjau));
  return p;
}

/**
 * Bagian "Main per tema" di layar awal gedung.
 * bentuk: 'quiz' | 'ftb' | 'tts'; gedung: kunci gedung (src/utils/tempatPaket.ts, mis. 'penjaga-gerbang');
 * note: keterangan aturan; onPick(paket) dipanggil saat tema dipilih.
 */
export function paketPicker(parent, { bentuk, gedung, title = 'Main per tema', note = '', unit = 'soal', onPick }) {
  const box = el('div', 'mt-4');
  const head = el('p', 'mb-1 text-[10px] font-black uppercase tracking-[0.2em] text-highlight');
  head.append(icon('bi-collection mr-1'), document.createTextNode(title));
  box.append(head);
  if (note) box.append(el('p', 'mb-2 text-[11px] text-white/60', note));
  const list = el('div', 'space-y-1.5');
  list.append(el('p', 'text-xs text-white/60', 'Memuat tema…'));
  box.append(list);
  parent.appendChild(box);

  loadPaket(gedung).then((data) => {
    list.textContent = '';
    const items = (data.paket && data.paket[bentuk]) || [];
    if (!items.length) { list.append(el('p', 'text-xs text-white/60', 'Belum ada tema yang terbit untuk gedung ini. Tema baru muncul setelah paket soal tim diterbitkan.')); return; }
    items.forEach((p) => {
      const ready = p.total >= data.minSoal;
      const b = el('button', 'w-full rounded-xl px-3 py-2.5 text-left flex items-center gap-3 ' + (ready ? 'bg-white/10 hover:bg-white/20' : 'bg-white/5 opacity-60 cursor-not-allowed'));
      b.type = 'button'; b.disabled = !ready;
      b.append(icon('bi-journal-richtext text-highlight text-lg'));
      const t = el('span', 'flex-1 min-w-0');
      t.append(el('span', 'block truncate font-bold text-sm', p.paket));
      const levels = Object.keys(LEVEL_NAME).filter((k) => p.counts[k]).map((k) => LEVEL_NAME[k]).join('/');
      t.append(el('span', 'block text-[11px] font-bold text-white/60', p.total + ' ' + unit + (levels ? ' · ' + levels : '') + (ready ? '' : ' · belum cukup (minimal ' + data.minSoal + ')')));
      t.append(el('span', 'block truncate text-[11px] text-white/50', 'Disusun oleh ' + p.penyusun + ' · Ditinjau oleh ' + p.peninjau));
      b.append(t);
      if (ready) b.addEventListener('click', () => onPick(p));
      list.append(b);
    });
  }).catch((e) => {
    list.textContent = '';
    list.append(el('p', 'text-xs font-bold text-red-300', e.message));
  });
}
