/**
 * Logos LAB - Main JavaScript
 */

document.addEventListener('DOMContentLoaded', () => {
  initHeaderScroll();
  initCarousel();
  initRevealAnimations();
  initCounters();

  // ========== UNIFIED AUTH MODAL LOGIC ==========
  const authModal = document.getElementById('auth-modal');
  const authContainer = document.getElementById('auth-container');
  const authTrigger = document.getElementById('btn-login-trigger');
  const authClose = document.getElementById('auth-modal-close');
  const signUpBtn = document.getElementById('signUp');
  const signInBtn = document.getElementById('signIn');

  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const loginError = document.getElementById('login-error');
  const signupError = document.getElementById('signup-error');
  const signupSuccess = document.getElementById('signup-success');
  const loginSubmitBtn = document.getElementById('login-submit-btn');
  const signupSubmitBtn = document.getElementById('signup-submit-btn');

  if (authTrigger && authModal && authContainer) {
    authTrigger.addEventListener('click', () => {
      authModal.classList.add('active');
      document.body.style.overflow = 'hidden';
    });

    const closeAuthModal = () => {
      authModal.classList.remove('active');
      document.body.style.overflow = '';
      if(loginError) loginError.style.display = 'none';
      const okMasuk = document.getElementById('login-success');
      const tombolUlang = document.getElementById('kirim-ulang-verifikasi');
      if(okMasuk) okMasuk.style.display = 'none';
      if(tombolUlang) tombolUlang.style.display = 'none';
      if(signupError) signupError.style.display = 'none';
      if(signupSuccess) signupSuccess.style.display = 'none';
      if(loginForm) loginForm.reset();
      if(signupForm) signupForm.reset();
      authContainer.classList.remove('right-panel-active');
    };

    if (authClose) authClose.addEventListener('click', closeAuthModal);
    authModal.addEventListener('click', (e) => {
      if (e.target === authModal) closeAuthModal();
    });

    if (signUpBtn) {
      signUpBtn.addEventListener('click', (e) => {
        e.preventDefault();
        authContainer.classList.add('right-panel-active');
      });
    }

    if (signInBtn) {
      signInBtn.addEventListener('click', (e) => {
        e.preventDefault();
        authContainer.classList.remove('right-panel-active');
      });
    }

    // Dibuka dari halaman lain (/kota, /materi): ?auth=masuk atau ?auth=daftar langsung membuka jendela login/daftar
    const authParam = new URLSearchParams(window.location.search).get('auth');
    const loginSuccess = document.getElementById('login-success');
    const kirimUlangBtn = document.getElementById('kirim-ulang-verifikasi');
    // Kembali dari tautan verifikasi email yang berhasil (tahap 19)
    if (loginSuccess && new URLSearchParams(window.location.search).get('verified') === '1') {
      loginSuccess.textContent = 'Email terverifikasi, akunmu sudah aktif. Silakan masuk.';
      loginSuccess.style.display = 'block';
    }
    // Akun belum aktif: kirim ulang email verifikasi ke email/username yang diketik (balasan selalu sama)
    if (kirimUlangBtn && loginForm) {
      kirimUlangBtn.addEventListener('click', async () => {
        const identitas = String(new FormData(loginForm).get('username') || '').trim();
        kirimUlangBtn.disabled = true;
        kirimUlangBtn.textContent = 'Mengirim...';
        try {
          const res = await fetch('/api/auth/kirim-ulang-verifikasi', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: identitas })
          });
          const data = await res.json().catch(() => ({}));
          loginError.style.display = 'none';
          if (res.ok) {
            loginSuccess.textContent = data.pesan || 'Email verifikasi baru sudah dikirim.';
            loginSuccess.style.display = 'block';
            kirimUlangBtn.style.display = 'none';
          } else {
            loginError.textContent = data.error || 'Gagal mengirim. Coba lagi.';
            loginError.style.display = 'block';
          }
        } catch (err) {
          loginError.textContent = 'Terjadi kesalahan koneksi.';
          loginError.style.display = 'block';
        } finally {
          kirimUlangBtn.disabled = false;
          kirimUlangBtn.textContent = 'Kirim ulang email verifikasi';
        }
      });
    }
    if (authParam === 'masuk' || authParam === 'daftar') {
      authModal.classList.add('active');
      document.body.style.overflow = 'hidden';
      if (authParam === 'daftar') authContainer.classList.add('right-panel-active');
    }

    // Handle Login Submission
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginError.style.display = 'none';
        if (loginSuccess) loginSuccess.style.display = 'none';
        if (kirimUlangBtn) kirimUlangBtn.style.display = 'none';
        loginSubmitBtn.disabled = true;
        loginSubmitBtn.textContent = 'Memproses...';

        const formData = new FormData(loginForm);
        const payload = Object.fromEntries(formData.entries());

        try {
          const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          const result = await response.json();

          if (response.ok) {
            // Kembali ke halaman asal (misalnya game yang sedang dimainkan) jika alamatnya aman: diawali "/" tapi bukan "//", tanpa spasi, garis miring terbalik, atau karakter kontrol
            const backTo = new URLSearchParams(window.location.search).get('kembali') || '';
            window.location.href = /^\/(?!\/)/.test(backTo) && !/[\s\\\x00-\x1f]/.test(backTo) ? backTo : result.redirect;
          } else {
            loginError.textContent = result.error || 'Login gagal. Silakan coba lagi.';
            loginError.style.display = 'block';
            if (result.code === 'BELUM_VERIFIKASI' && kirimUlangBtn) kirimUlangBtn.style.display = 'inline-block';
          }
        } catch (err) {
          console.error('Login error:', err);
          loginError.textContent = 'Terjadi kesalahan koneksi.';
          loginError.style.display = 'block';
        } finally {
          loginSubmitBtn.disabled = false;
          loginSubmitBtn.textContent = 'Masuk';
        }
      });
    }

    // Handle Signup Submission
    if (signupForm) {
      signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        signupError.style.display = 'none';
        signupSuccess.style.display = 'none';

        const formData = new FormData(signupForm);
        const payload = Object.fromEntries(formData.entries());

        // Aturan sama dengan server: minimal 8 karakter (src/utils/lupaPassword.ts)
        if (String(payload.password || '').length < 8) {
          signupError.textContent = 'Password minimal 8 karakter.';
          signupError.style.display = 'block';
          return;
        }

        if (payload.password !== payload.password_confirm) {
          signupError.textContent = 'Konfirmasi password tidak cocok.';
          signupError.style.display = 'block';
          return;
        }

        signupSubmitBtn.disabled = true;
        signupSubmitBtn.textContent = 'Memproses...';

        try {
          const response = await fetch('/api/auth/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: payload.name,
              email: payload.email,
              password: payload.password,
              setujuPrivasi: payload.setuju_privasi === '1'
            })
          });

          const result = await response.json();

          if (response.ok) {
            signupSuccess.textContent = result.message || 'Pendaftaran berhasil. Silakan cek email Anda.';
            signupSuccess.style.display = 'block';
            signupForm.reset();
          } else {
            signupError.textContent = result.error || 'Pendaftaran gagal.';
            signupError.style.display = 'block';
          }
        } catch (err) {
          console.error('Signup error:', err);
          signupError.textContent = 'Terjadi kesalahan koneksi.';
          signupError.style.display = 'block';
        } finally {
          signupSubmitBtn.disabled = false;
          signupSubmitBtn.textContent = 'Daftar';
        }
      });
    }
  }
});

/* --- Header Scroll Effect --- */
function initHeaderScroll() {
  const header = document.getElementById('header');
  if (!header) return; // halaman tanpa header ini tidak memakai efek gulir
  
  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  });
}

/* --- Games Carousel Logic --- */
function initCarousel() {
  const track = document.getElementById('carousel-track');
  const btnPrev = document.getElementById('carousel-prev');
  const btnNext = document.getElementById('carousel-next');
  
  if (!track || !btnPrev || !btnNext) return;
  
  const scrollAmount = 320; // Width of card + gap
  
  btnNext.addEventListener('click', () => {
    track.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  });
  
  btnPrev.addEventListener('click', () => {
    track.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
  });
}

/* --- Scroll Reveal Animations --- */
function initRevealAnimations() {
  const reveals = document.querySelectorAll('.reveal');
  
  const revealOnScroll = () => {
    const windowHeight = window.innerHeight;
    const elementVisible = 100; // Trigger point
    
    reveals.forEach(reveal => {
      const elementTop = reveal.getBoundingClientRect().top;
      if (elementTop < windowHeight - elementVisible) {
        reveal.classList.add('visible');
      }
    });
  };
  
  // Initial check
  revealOnScroll();
  
  // Listen for scroll
  window.addEventListener('scroll', revealOnScroll);
}

/* --- Stats Counters --- */
// Angka statistik dikirim server (data-count) dan hanya dianimasikan dari 0; tidak ada angka tambahan.
function initCounters() {
  document.querySelectorAll('[data-count]').forEach(el => {
    const target = parseInt(el.dataset.count, 10);
    if (Number.isFinite(target) && target > 0) animateCounter(el, 0, target, 2000);
  });
}

/* --- Utility: Animate Counter --- */
function animateCounter(element, start, end, duration) {
  let startTimestamp = null;
  const step = (timestamp) => {
    if (!startTimestamp) startTimestamp = timestamp;
    const progress = Math.min((timestamp - startTimestamp) / duration, 1);
    
    // Ease out cubic
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    const current = Math.floor(easeProgress * (end - start) + start);
    
    element.innerText = current.toLocaleString('id-ID');
    
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      element.innerText = end.toLocaleString('id-ID');
    }
  };
  
  window.requestAnimationFrame(step);
}
