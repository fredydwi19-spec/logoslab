import { GradasiEmas } from "../components/OrnamenAlkitab";
import { Sidebar } from "../components/Sidebar";
import { FloatingChatWidget } from "../components/FloatingChatWidget";
import { ProjectChatDrawer } from "../components/ProjectChatDrawer";
import { escapeHtml, roleLabel } from "../../utils/html";
import { FAVICON_TAGS } from "../../utils/html";

import { MasukanDialog } from "../components/MasukanDialog";
import { skripLabelStatus } from "../../utils/statusPaket";
import { PaginasiScript } from "../components/Paginasi";
export const Layout = ({ children, title, username, role, notifications = [], currentPage, avatarUrl, email }: { children: string; title: string; username: string; role: string; notifications?: any[]; currentPage?: string; avatarUrl?: string; email?: string }) => {
  const unreadCount = notifications.filter(n => !n.isRead).length;
  // Show AI widget for all team roles (not for regular USER)
  const showChatWidget = role !== 'USER';
  const widgetPageContext = currentPage || title;
  // Data dari database/pengguna di-escape sebelum masuk ke HTML (cegah XSS)
  const safeTitle = escapeHtml(title);
  const safeUsername = escapeHtml(username);
  const safeEmail = escapeHtml(email);
  const safeAvatarUrl = escapeHtml(avatarUrl);
  const safeInitial = escapeHtml((username || '?').charAt(0).toUpperCase());
  return `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />${FAVICON_TAGS}
      <title>${safeTitle} | Logos LAB Dashboard</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <script src="/public/js/tailwind-config.js?v=3"></script>
      ${skripLabelStatus()}
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Poppins:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      <style>
        body { font-family: 'Inter', sans-serif; }
        h1, h2, h3, h4 { font-family: 'Poppins', sans-serif; }
        ::-webkit-scrollbar { width: 8px; }
        ::-webkit-scrollbar-track { background: #F4F5FB; }
        ::-webkit-scrollbar-thumb { background: #1A237E; border-radius: 10px; }
        ::-webkit-scrollbar-thumb:hover { background: #FFC107; }
        /* Gaya "Disegarkan" (DESIGN_SYSTEM §06): kartu putih di dashboard bergaris navy muda dan berbayang lembut kebiruan.
           Panel di dalam jendela (modal, posisi fixed) tidak ikut. */
        main .bg-white:is([class*="rounded-2xl"], [class*="rounded-3xl"], [class*="rounded-[2"]):not(.fixed *) {
          border-color: #E8EAF6; box-shadow: 0 6px 18px rgba(26, 35, 126, .06);
        }
        main .bg-white:is([class*="rounded-2xl"], [class*="rounded-3xl"], [class*="rounded-[2"]):not(.fixed *):is(a, button):hover {
          box-shadow: 0 10px 24px rgba(26, 35, 126, .12);
        }
        /* Banner navy (judul halaman, kepala jendela): gradasi navy dengan cahaya biru terang di kiri atas
           (kuning/oranye di atas navy membuat warna keruh) */
        .bg-primary.border-b-4.border-highlight {
          background-image: radial-gradient(ellipse at 0% 0%, rgba(92, 107, 192, .45), transparent 55%),
            linear-gradient(135deg, #1A237E, #121858);
        }
      </style>
      ${PaginasiScript()}
      <script src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js" defer></script>
      <script>window.USER_ROLE = "${role}";</script>
    </head>
    <body class="bg-page text-slate-900" x-data="{ mobileNavOpen: false }" @keydown.escape.window="mobileNavOpen = false">
      ${GradasiEmas()}
      <div class="flex">
        ${Sidebar({ username, role })}

        <!-- Latar gelap saat sidebar dibuka di layar kecil -->
        <div x-show="mobileNavOpen" x-transition.opacity @click="mobileNavOpen = false" class="fixed inset-0 bg-black/50 z-[90] lg:hidden" style="display: none;"></div>

        <div class="flex-1 lg:ml-48 min-w-0 min-h-screen flex flex-col">
          <!-- Main Header -->
          <header class="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-primary-soft px-4 md:px-8 py-4 flex items-center justify-between gap-4 shadow-sm">
            <div class="flex items-center gap-3 min-w-0">
               <button type="button" @click="mobileNavOpen = true" class="lg:hidden text-primary text-2xl leading-none" aria-label="Buka menu"><i class="bi bi-list"></i></button>
               ${(title.toLowerCase() !== 'dashboard' && !title.toLowerCase().startsWith('bank soal')) ? `
               <div class="h-6 w-1.5 bg-gradient-to-b from-accent to-highlight rounded-full shrink-0"></div>
               <h1 class="text-lg md:text-xl font-bold text-primary uppercase tracking-widest leading-tight truncate">${safeTitle}</h1>
               ` : ''}
            </div>

            <div class="flex items-center gap-4 md:gap-8 shrink-0">
              <!-- Kirim Masukan (tahap 10): membuka jendela MasukanDialog -->
              <button type="button" data-masukan-open class="inline-flex items-center gap-1.5 text-slate-400 hover:text-primary transition-colors" aria-label="Kirim masukan atau lapor bug">
                <i class="bi bi-megaphone text-2xl"></i><span class="hidden md:inline text-xs font-bold uppercase tracking-widest">Masukan</span>
              </button>

              <!-- Notification Center -->
              <div x-data="{ open: false }" class="relative">
                <button @click="open = !open" class="relative text-slate-400 hover:text-primary transition-all transform hover:scale-110">
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  ${unreadCount > 0 ? `<span class="absolute -top-1 -right-1 bg-accent text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg ring-2 ring-white">${unreadCount}</span>` : ''}
                </button>
                
                <div x-show="open" @click.away="open = false" x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0 scale-95" x-transition:enter-end="opacity-100 scale-100" style="display:none;" class="absolute right-0 mt-4 w-96 bg-white border border-slate-100 rounded-3xl shadow-2xl z-50 overflow-hidden ring-8 ring-black/5">
                  <div class="bg-primary px-6 py-4 flex justify-between items-center">
                    <span class="text-xs font-black text-white uppercase tracking-widest">Pusat Notifikasi</span>
                    ${unreadCount > 0 ? `<span class="bg-highlight text-primary text-[9px] font-black px-3 py-1 rounded-full uppercase">${unreadCount} Pesan Baru</span>` : ''}
                  </div>
                  <div class="max-h-[500px] overflow-y-auto divide-y divide-slate-50">
                    ${notifications.length === 0 ? '<div class="p-10 text-center text-xs text-slate-400 font-bold italic uppercase tracking-widest opacity-50">Tidak ada notifikasi baru.</div>' : notifications.map(n => `
                      <a href="/dashboard/${role.toLowerCase().split('_')[0]}" class="block p-6 hover:bg-slate-50 transition-all ${!n.isRead ? 'bg-blue-50/30' : ''} group">
                        <p class="text-sm md:text-base text-slate-800 ${!n.isRead ? 'font-black' : 'font-medium'} group-hover:text-primary transition-colors leading-relaxed">${escapeHtml(n.message)}</p>
                        <p class="text-[10px] text-slate-400 mt-2 font-black uppercase tracking-tighter">${new Date(n.createdAt).toLocaleString('id-ID')}</p>
                      </a>
                    `).join('')}
                  </div>
                </div>
              </div>

              <!-- User Profile (Corner Right) -->
              <div x-data="{ openProfile: false }" class="relative">
                <button @click="openProfile = !openProfile" @click.away="openProfile = false" class="flex items-center justify-center h-10 w-10 rounded-full border border-slate-200 shadow-inner group transition-transform hover:scale-105 bg-gradient-to-br from-primary to-blue-600 text-white font-black overflow-hidden ring-2 ring-white hover:ring-highlight">
                  ${avatarUrl ? `<img src="${safeAvatarUrl}" alt="${safeUsername}" class="w-full h-full object-cover">` : safeInitial}
                </button>

                <!-- Dropdown Menu -->
                <div x-show="openProfile" x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0 scale-95" x-transition:enter-end="opacity-100 scale-100" style="display:none;" class="absolute right-0 mt-3 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div class="p-3">
                    <div class="bg-slate-50 p-3 rounded-xl flex items-center gap-3">
                      <div class="w-12 h-12 rounded-full bg-primary text-white font-bold flex items-center justify-center text-lg shadow-sm shrink-0 overflow-hidden">
                        ${avatarUrl ? `<img src="${safeAvatarUrl}" alt="${safeUsername}" class="w-full h-full object-cover">` : safeInitial}
                      </div>
                      <div class="flex flex-col overflow-hidden">
                        <span class="font-bold text-slate-800 text-sm truncate">${safeUsername}</span>
                        ${email ? `<span class="text-slate-500 text-xs truncate">${safeEmail}</span>` : ''}
                        <span class="text-[9px] font-black text-accent mt-1 tracking-widest uppercase">${escapeHtml(roleLabel(role))}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div class="border-t border-slate-100 my-1"></div>
                  
                  <div class="p-2 space-y-1">
                    <a href="/dashboard/${role.toLowerCase().split('_')[0]}" class="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:text-primary hover:bg-slate-50 rounded-lg transition-colors font-medium">
                      <i class="bi bi-grid-1x2 text-lg"></i> Dashboard Utama
                    </a>
                    <a href="/profile" class="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:text-primary hover:bg-slate-50 rounded-lg transition-colors font-medium">
                      <i class="bi bi-person-gear text-lg"></i> Pengaturan Profil
                    </a>
                  </div>
                  
                  <div class="border-t border-slate-100 my-1"></div>
                  
                  <div class="p-2">
                    <form action="/api/auth/logout" method="POST" class="m-0">
                      <button type="submit" class="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors font-semibold">
                        <i class="bi bi-box-arrow-right text-lg"></i> Keluar
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          </header>

          <!-- Main Content View -->
          <main class="flex-1 p-4 md:p-8 leading-relaxed">
            ${children}
          </main>

          <!-- System Footer -->
          <footer class="px-8 py-6 text-center text-slate-300 text-[10px] font-black uppercase tracking-[0.4em] opacity-40">
            &copy; 2026 LOGOS LAB PRODUCTION &bull; FAITH MEETS TECHNOLOGY
          </footer>
        </div>
      </div>
      ${showChatWidget ? FloatingChatWidget({ role, currentPage: widgetPageContext }) : ''}
      ${ProjectChatDrawer()}
      ${MasukanDialog({ loggedIn: true })}
    </body>
    </html>
  `;
};
