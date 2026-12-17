// Jendela "Kirim Masukan" (tahap 10). Markup dari src/views/components/MasukanDialog.tsx.
// Tombol pembuka: elemen apa pun dengan atribut data-masukan-open. Dikirim ke POST /api/masukan (wajib login).
const dialog = document.getElementById('masukan-dialog');
if (dialog) {
  const form = document.getElementById('masukan-form');
  const pesan = document.getElementById('masukan-pesan');
  const hitung = document.getElementById('masukan-hitung');
  const error = document.getElementById('masukan-error');
  const kirim = document.getElementById('masukan-kirim');
  const sukses = document.getElementById('masukan-sukses');
  let fokusSebelum = null;

  const tampilError = (text) => { error.textContent = text; error.classList.toggle('hidden', !text); };

  function buka() {
    fokusSebelum = document.activeElement;
    dialog.classList.remove('hidden');
    if (form) {
      form.classList.remove('hidden'); sukses.classList.add('hidden'); tampilError('');
      setTimeout(() => pesan.focus(), 50);
    } else {
      const link = dialog.querySelector('a'); if (link) link.focus();
    }
  }
  function tutup() {
    dialog.classList.add('hidden');
    if (fokusSebelum && fokusSebelum.focus) fokusSebelum.focus();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-masukan-open]')) { e.preventDefault(); buka(); return; }
    if (e.target.closest('[data-masukan-close]') || e.target === dialog) tutup();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dialog.classList.contains('hidden')) { e.stopPropagation(); tutup(); }
  }, true);

  if (form) {
    pesan.addEventListener('input', () => { hitung.textContent = String(pesan.value.length); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const isi = pesan.value.trim();
      const min = Number(pesan.getAttribute('minlength')) || 10;
      if (isi.length < min) { tampilError(`Tulis masukan paling sedikit ${min} huruf.`); pesan.focus(); return; }
      tampilError('');
      kirim.disabled = true; kirim.querySelector('span').textContent = 'Mengirim…';
      try {
        const res = await fetch('/api/masukan', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jenis: new FormData(form).get('jenis'), pesan: isi, halaman: location.pathname + location.search }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { tampilError(data.error || 'Masukan gagal dikirim. Coba lagi.'); return; }
        form.reset(); hitung.textContent = '0';
        form.classList.add('hidden'); sukses.classList.remove('hidden');
        const tutupBtn = sukses.querySelector('[data-masukan-close]'); if (tutupBtn) tutupBtn.focus();
      } catch (err) {
        tampilError('Masukan gagal dikirim. Periksa koneksi lalu coba lagi.');
      } finally {
        kirim.disabled = false; kirim.querySelector('span').textContent = 'Kirim';
      }
    });
  }
}
