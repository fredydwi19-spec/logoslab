import { escapeHtml } from "../../utils/html";
import { BOT_NAMES, TANGGA_GEO, QUESTION_SECONDS, SHUFFLE_AT, MAX_TOWER, ROOM_SIZE } from "../../utils/tangga";
import { CHAT_QUICK, CHAT_MAX_LENGTH, REPORT_REASONS } from "../../utils/chat";

// Tangga Yakub: mode main Quiz bertingkat (Tahap 1: pemain melawan 9 bot).
// Pemain berjalan/melompat ke kotak jawaban A–D. Lima detik terakhir huruf di kotak bertukar tempat.
// Saat waktu habis server memberi jawaban benar: kotak lain runtuh, pemain di kotak benar naik satu lantai.
// Jatuh = nyawa berkurang (3 nyawa), tetap di lantai yang sama. Permainan selesai saat ada yang sampai puncak.
// Tahap 2 (ruang bersama): jika roomCode diisi (halaman /tangga/:kode) atau pemain membuat ruang, permainan
// dijalankan server lewat WebSocket /ws/tangga (src/routes/tanggaLive.ts); halaman ini hanya menggambar dan mengirim posisi.
// Kotak obrolan ruang (dipakai di ruang tunggu dan saat bermain). Isi pesan ditampilkan lewat x-text (aman dari HTML).
const chatBox = (padding: string, logHeight: string, showRules: boolean) => `
          <div class="${padding}">
            <div data-chat-log class="${logHeight} overflow-y-auto space-y-1 text-sm" aria-live="polite">
              <p x-show="!chat.length" class="text-xs text-white/50">Belum ada pesan. Sapa teman-temanmu!</p>
              <template x-for="c in visibleChat()" :key="c.key">
                <div>
                  <p class="leading-snug break-words"><b :class="c.mine ? 'text-highlight' : ''" x-text="c.name + ': '"></b><span class="text-white/90" x-text="c.text"></span><button x-show="!c.mine && c.u" type="button" @click="toggleChatMenu(c)" :aria-label="'Pilihan untuk pesan dari ' + c.name" class="ml-1 px-1 rounded text-white/40 hover:text-white hover:bg-white/10"><i class="bi bi-three-dots"></i></button></p>
                  <div x-show="chatMenu && chatMenu.key === c.key" class="mt-1 mb-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <template x-if="chatMenu && chatMenu.key === c.key && chatMenu.step === 'main'">
                      <div class="contents">
                        <button type="button" @click="chatMenu = { key: c.key, step: 'reason' }" class="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1"><i class="bi bi-flag"></i> Laporkan</button>
                        <button type="button" @click="hideChatPlayer(c)" class="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1"><i class="bi bi-eye-slash"></i> <span x-text="'Sembunyikan ' + c.name"></span></button>
                        <button type="button" @click="chatMenu = null" class="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1"><i class="bi bi-x"></i> Batal</button>
                      </div>
                    </template>
                    <template x-if="chatMenu && chatMenu.key === c.key && chatMenu.step === 'reason'">
                      <div class="contents">
                        <span class="w-full font-normal text-white/70">Alasan melaporkan:</span>
                        <template x-for="r in reportReasons" :key="r.code">
                          <button type="button" @click="reportChat(c, r.code)" class="inline-flex items-center gap-1 rounded-full bg-accent/90 hover:bg-accent px-2.5 py-1"><i class="bi bi-flag-fill"></i> <span x-text="r.text"></span></button>
                        </template>
                        <button type="button" @click="chatMenu = null" class="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1"><i class="bi bi-x"></i> Batal</button>
                      </div>
                    </template>
                  </div>
                </div>
              </template>
            </div>
            <p x-show="hiddenPlayers.length" class="mt-1 text-[11px] text-white/60"><i class="bi bi-eye-slash"></i> <span x-text="hiddenPlayers.length + ' pemain disembunyikan'"></span> · <button type="button" @click="unhideAll()" class="font-bold text-highlight hover:underline">Tampilkan lagi</button></p>
            <div class="mt-2 flex gap-1.5 overflow-x-auto pb-1">
              <template x-for="q in chatQuick" :key="q">
                <button type="button" @click="sendChat(q)" :disabled="!!chatMuted" class="shrink-0 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 px-3 py-1 text-xs font-bold whitespace-nowrap" x-text="q"></button>
              </template>
            </div>
            <form @submit.prevent="sendChat(chatText)" class="mt-1 flex gap-2">
              <input x-model="chatText" maxlength="${CHAT_MAX_LENGTH}" autocomplete="off" enterkeyhint="send" :placeholder="chatMuted ? 'Kamu sedang dilarang mengobrol' : 'Tulis pesan…'" aria-label="Tulis pesan" :disabled="!!chatMuted"
                     @keydown.escape="chatOpen = false"
                     class="flex-1 min-w-0 rounded-xl bg-white text-primary px-3 py-2 text-sm font-semibold placeholder:text-slate-400 disabled:opacity-60">
              <button type="submit" :disabled="!!chatMuted" class="shrink-0 w-10 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50" aria-label="Kirim"><i class="bi bi-send-fill"></i></button>
            </form>
            <p x-show="chatMuted" class="mt-1 text-[11px] font-bold text-red-300"><i class="bi bi-mic-mute-fill"></i> <span x-text="mutedText()"></span></p>
            <p x-show="chatNote" x-text="chatNote" class="mt-1 text-[11px] font-bold text-highlight"></p>
            ${showRules ? `<p class="mt-1 text-[10px] text-white/50">Jaga sopan santun; kata kasar disaring otomatis. Tekan <i class="bi bi-three-dots"></i> pada pesan untuk melaporkan atau menyembunyikan pemain.</p>` : ""}
          </div>`;

export const TanggaYakubGame = ({ projectId, title, roomCode }: { projectId: number; title: string; roomCode?: string }) => {
  const config = JSON.stringify({
    projectId, title, roomCode: roomCode ?? null, botNames: BOT_NAMES, geo: TANGGA_GEO,
    questionSeconds: QUESTION_SECONDS, shuffleAt: SHUFFLE_AT, maxTower: MAX_TOWER, roomSize: ROOM_SIZE, chatQuick: CHAT_QUICK, reportReasons: REPORT_REASONS,
  }).replace(/</g, "\\u003c");
  return `
  <div x-data="tanggaYakub()" class="relative h-full flex flex-col bg-gradient-to-br from-primary to-primary-dark text-white overflow-hidden select-none">

    <!-- Header: judul, lantai, nyawa, waktu -->
    <div class="relative z-20 px-3 md:px-6 pt-3 pb-2 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="shrink-0 h-11 w-11 md:h-12 md:w-12 rounded-xl flex flex-col items-center justify-center shadow-lg transition-colors"
             :class="phase === 'play' && timeLeft <= 5 ? 'bg-red-600 tg-pulse' : 'bg-accent'" :aria-label="'Sisa waktu ' + timeLeft + ' detik'">
          <span class="text-lg font-black leading-none tabular-nums" x-text="phase === 'play' ? timeLeft : '–'"></span>
          <span class="text-[8px] font-bold uppercase tracking-widest opacity-90">dtk</span>
        </div>
        <div class="min-w-0">
          <h1 class="text-xs md:text-sm font-bold uppercase tracking-widest text-highlight truncate"><i class="bi bi-bar-chart-steps"></i> Tangga Yakub</h1>
          <p class="text-[10px] md:text-xs font-medium text-white/70 uppercase tracking-widest truncate">${escapeHtml(title)}</p>
        </div>
      </div>
      <div class="flex items-center gap-3 md:gap-5 shrink-0">
        <div x-show="phase !== 'lobby'" class="text-right">
          <div class="text-[9px] md:text-[10px] font-bold uppercase tracking-widest text-white/60">Lantai</div>
          <div class="text-base md:text-lg font-black text-highlight tabular-nums leading-none" x-text="me.floor + '/' + tower"></div>
        </div>
        <div x-show="phase !== 'lobby'" class="flex gap-0.5 text-base md:text-lg" :aria-label="'Nyawa ' + me.lives">
          <template x-for="i in 3" :key="i"><i class="bi" :class="i <= me.lives ? 'bi-heart-fill text-accent' : 'bi-heart text-white/30'"></i></template>
        </div>
        <button x-show="mode === 'room' && room && inGame()" type="button" @click="toggleChat()" :aria-expanded="chatOpen" aria-label="Obrolan ruang"
                class="relative h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
          <i class="bi bi-chat-dots-fill text-highlight"></i>
          <span x-show="chatUnread > 0" class="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-accent text-[10px] font-black leading-5 text-center" x-text="chatUnread > 9 ? '9+' : chatUnread"></span>
        </button>
        <a :href="exitUrl()" @click="leaveRoom()" class="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors" aria-label="Keluar"><i class="bi bi-x-lg"></i></a>
      </div>
    </div>

    <!-- Bilah waktu -->
    <div x-show="phase === 'play'" class="px-3 md:px-6">
      <div class="h-1.5 bg-white/15 rounded-full overflow-hidden">
        <div class="h-full rounded-full transition-all duration-200 ease-linear" :class="timeLeft <= 5 ? 'bg-red-500' : 'bg-highlight'" :style="'width:' + (timeLeft / QUESTION_SECONDS * 100) + '%'"></div>
      </div>
    </div>

    <!-- Soal dan pilihan -->
    <div x-show="question && (phase === 'play' || phase === 'reveal')" class="relative z-10 px-3 md:px-6 pt-3">
      <div class="max-w-4xl mx-auto bg-white text-primary rounded-2xl shadow-xl px-4 py-3 md:px-6 md:py-4">
        <h2 class="font-heading font-bold text-sm md:text-lg leading-snug text-center" x-text="question?.question"></h2>
        <div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 md:gap-2">
          <template x-for="l in ['A','B','C','D']" :key="l">
            <div class="flex items-center gap-2 rounded-lg px-2 py-1 md:py-1.5 text-xs md:text-sm font-semibold border-2 transition-colors"
                 :class="reveal && l === reveal.correct ? 'border-green-500 bg-green-50' : (reveal ? 'border-transparent opacity-50' : 'border-transparent bg-primary/5')">
              <span class="h-6 w-6 shrink-0 rounded-md bg-highlight text-primary flex items-center justify-center font-black text-xs" x-text="l"></span>
              <span class="leading-snug" x-text="question ? question['option' + l] : ''"></span>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Arena: kanvas menara + papan posisi -->
    <div class="relative flex-1 min-h-0 flex gap-3 px-3 md:px-6 py-3">
      <div x-ref="stage" class="relative flex-1 min-w-0 rounded-2xl overflow-hidden ring-1 ring-white/10 bg-primary-dark/40" style="touch-action:none">
        <canvas x-ref="canvas" class="absolute inset-0 w-full h-full" role="img" aria-label="Menara Tangga Yakub: kotak jawaban A sampai D"></canvas>

        <!-- Pesan di tengah arena -->
        <div x-show="banner" x-transition.opacity class="absolute inset-x-0 top-4 flex justify-center pointer-events-none px-3">
          <div class="px-5 py-2 rounded-full font-black uppercase tracking-widest text-xs md:text-sm shadow-xl text-center"
               :class="bannerTone === 'good' ? 'bg-green-500 text-white' : (bannerTone === 'bad' ? 'bg-red-600 text-white' : 'bg-highlight text-primary')" x-text="banner"></div>
        </div>
        <div x-show="phase === 'countdown'" class="absolute inset-0 flex items-center justify-center bg-primary-dark/60">
          <span class="text-7xl md:text-8xl font-black text-highlight" x-text="countdown"></span>
        </div>

        <!-- Obrolan saat bermain (ruang bersama): pesan baru tampil sebentar; tombol obrolan membuka kolom tulis -->
        <div x-show="mode === 'room' && !chatOpen && inGame()" class="absolute left-2 bottom-2 max-w-[80%] space-y-1 pointer-events-none" aria-hidden="true">
          <template x-for="c in visibleChat().filter(function (c) { return c.fresh; }).slice(-3)" :key="c.key">
            <p class="w-fit max-w-full rounded-xl bg-primary-dark/80 px-2.5 py-1 text-xs leading-snug break-words"><b :class="c.mine ? 'text-highlight' : ''" x-text="c.name + ': '"></b><span x-text="c.text"></span></p>
          </template>
        </div>
        <div x-show="mode === 'room' && chatOpen && inGame()" class="absolute inset-x-2 bottom-2 sm:right-auto sm:w-80 rounded-2xl bg-primary-dark/95 ring-1 ring-white/10 shadow-2xl">
          ${chatBox("p-2.5", "max-h-20 sm:max-h-28", false)}
        </div>
      </div>

      <!-- Papan posisi (tablet/desktop) -->
      <aside class="hidden md:flex w-52 shrink-0 flex-col rounded-2xl bg-white/5 ring-1 ring-white/10 p-3 overflow-y-auto" x-show="phase !== 'lobby'">
        <h3 class="text-[10px] font-black uppercase tracking-widest text-white/60 mb-2">Posisi pemain</h3>
        <template x-for="p in standings" :key="p.id">
          <div class="flex items-center gap-2 py-1 text-xs" :class="p.lives === 0 ? 'opacity-40' : ''">
            <span class="h-5 w-5 rounded-full shrink-0" :style="'background:' + p.color"></span>
            <span class="flex-1 truncate font-bold" :class="p.isMe ? 'text-highlight' : ''" x-text="p.name"></span>
            <span class="tabular-nums font-black" x-text="p.floor"></span>
            <i class="bi bi-heart-fill text-[10px]" :class="p.lives > 0 ? 'text-accent' : 'text-white/30'"></i><span class="tabular-nums text-[10px]" x-text="p.lives"></span>
          </div>
        </template>
      </aside>
    </div>

    <!-- Tombol kendali HP -->
    <div x-show="phase === 'play' || phase === 'countdown'" class="md:hidden relative z-20 px-3 pb-3 flex items-center justify-between gap-3">
      <div class="flex gap-3">
        <button type="button" class="tg-pad" aria-label="Ke kiri" @pointerdown.prevent="press('left', true)" @pointerup="press('left', false)" @pointerleave="press('left', false)" @pointercancel="press('left', false)" @contextmenu.prevent><i class="bi bi-caret-left-fill"></i></button>
        <button type="button" class="tg-pad" aria-label="Ke kanan" @pointerdown.prevent="press('right', true)" @pointerup="press('right', false)" @pointerleave="press('right', false)" @pointercancel="press('right', false)" @contextmenu.prevent><i class="bi bi-caret-right-fill"></i></button>
      </div>
      <span class="text-[10px] font-bold uppercase tracking-widest text-white/60 text-center" x-text="'Lantai ' + me.floor + ' · posisi ' + myRank"></span>
      <button type="button" class="tg-pad tg-pad-jump" aria-label="Lompat" @pointerdown.prevent="press('jump', true)" @pointerup="press('jump', false)" @pointerleave="press('jump', false)" @pointercancel="press('jump', false)" @contextmenu.prevent><i class="bi bi-arrow-up"></i></button>
    </div>
    <p x-show="phase === 'play'" class="hidden md:block text-center text-[11px] text-white/50 pb-2">Gerak: tombol panah kiri/kanan · Lompat: panah atas atau spasi</p>

    <!-- Lobi: aturan + pilih level -->
    <div x-show="phase === 'lobby'" class="absolute inset-0 z-30 flex items-center justify-center p-4 bg-primary-dark/80 overflow-y-auto">
      <div class="w-full max-w-md text-center py-6">
        <div class="mx-auto h-16 w-16 rounded-2xl bg-highlight text-primary flex items-center justify-center text-3xl shadow-xl"><i class="bi bi-bar-chart-steps"></i></div>
        <p class="mt-4 text-xs font-black uppercase tracking-widest text-highlight">Tangga Yakub</p>
        <h2 class="mt-1 text-2xl font-heading font-black">${escapeHtml(title)}</h2>
        <p class="mt-1 text-xs text-white/60 italic">"Ada sebuah tangga yang berdiri di bumi dan ujungnya sampai di langit." (Kejadian 28:12)</p>
        <ul class="mt-5 text-left text-sm space-y-2 bg-white/10 rounded-2xl p-4">
          <li class="flex gap-2"><i class="bi bi-signpost-split text-highlight"></i><span>Jawab dengan berdiri di kotak <b>A, B, C, atau D</b>. Berjalan dan melompatlah, hati-hati celah di antara kotak.</span></li>
          <li class="flex gap-2"><i class="bi bi-shuffle text-highlight"></i><span>Di <b>5 detik terakhir</b> huruf di kotak bertukar tempat. Kejar lagi huruf pilihanmu!</span></li>
          <li class="flex gap-2"><i class="bi bi-arrow-up-circle text-highlight"></i><span>Benar: naik satu lantai. Salah: kotak runtuh, nyawa berkurang, tetap di lantai yang sama.</span></li>
          <li class="flex gap-2"><i class="bi bi-heart-fill text-accent"></i><span><b>3 nyawa.</b> Makin tinggi, kotak makin kecil. Yang pertama sampai puncak menang.</span></li>
          <li class="flex gap-2"><i class="bi bi-people-fill text-highlight"></i><span>Main sendiri melawan 9 bot, atau buat ruang dan ajak teman (kursi kosong diisi bot).</span></li>
        </ul>
        <div x-show="loading" class="mt-5 text-sm text-white/70"><i class="bi bi-arrow-repeat animate-spin"></i> Memuat level…</div>
        <div x-show="!loading && levels.length > 1" class="mt-5">
          <p class="text-[10px] font-black uppercase tracking-widest text-white/60 mb-2">Pilih level soal</p>
          <div class="flex flex-wrap justify-center gap-2">
            <template x-for="lv in levels" :key="lv.level">
              <button type="button" @click="lv.unlocked && (level = lv.level)" :disabled="!lv.unlocked"
                      class="h-10 min-w-10 px-3 rounded-xl font-black text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      :class="level === lv.level ? 'bg-highlight text-primary' : 'bg-white/10 hover:bg-white/20'">
                <i x-show="!lv.unlocked" class="bi bi-lock-fill text-xs"></i> <span x-text="lv.level"></span>
              </button>
            </template>
          </div>
        </div>
        <p x-show="error" x-text="error" class="mt-4 text-sm font-bold text-red-300"></p>
        <button type="button" @click="startGame()" :disabled="loading || starting || !levels.length"
                class="mt-6 w-full bg-accent hover:bg-accent-hover disabled:opacity-60 text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-colors">
          <i class="bi text-xl" :class="starting ? 'bi-arrow-repeat animate-spin' : 'bi-play-fill'"></i> Main Sendiri
        </button>
        <div class="mt-4 rounded-2xl bg-white/10 p-4 text-left">
          <p class="text-xs font-black uppercase tracking-widest text-highlight"><i class="bi bi-people-fill"></i> Main bersama teman</p>
          <p class="mt-1 text-xs text-white/70">Buat ruang, bagikan kodenya, lalu teman bergabung dari HP masing-masing. Maksimal 10 pemain; kursi kosong diisi bot.</p>
          <button type="button" @click="createRoom()" :disabled="loading || starting || !levels.length"
                  class="mt-3 w-full bg-white/15 hover:bg-white/25 disabled:opacity-50 py-3 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-colors">
            <i class="bi bi-door-open-fill text-highlight"></i> Buat Ruang (Level <span x-text="level"></span>)
          </button>
          <form @submit.prevent="joinCode()" class="mt-2 flex gap-2">
            <label for="tg-code" class="sr-only">Kode ruang</label>
            <input id="tg-code" x-model="codeInput" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="KODE RUANG"
                   class="flex-1 min-w-0 rounded-xl bg-white text-primary px-3 py-3 font-black tracking-[0.3em] uppercase placeholder:tracking-widest placeholder:text-slate-400 placeholder:font-bold text-sm">
            <button type="submit" class="shrink-0 bg-accent hover:bg-accent-hover px-4 rounded-xl font-black uppercase tracking-widest text-xs">Gabung</button>
          </form>
        </div>
        <a href="/play/${projectId}" class="mt-3 inline-block text-xs font-bold uppercase tracking-widest opacity-70 hover:opacity-100">Kembali ke Quiz</a>
      </div>
    </div>

    <!-- Ruang tunggu (main bersama) -->
    <div x-show="phase === 'room'" class="absolute inset-0 z-30 flex items-center justify-center p-4 bg-primary-dark/90 overflow-y-auto">
      <div class="w-full max-w-md text-center py-6">
        <div x-show="!room && !error" class="text-sm text-white/70"><i class="bi bi-arrow-repeat animate-spin"></i> Menyambung ke ruang…</div>
        <div x-show="!room && error" class="space-y-4">
          <i class="bi bi-exclamation-circle text-4xl text-highlight"></i>
          <p class="font-bold" x-text="error"></p>
          <a :href="exitUrl()" class="inline-block bg-accent hover:bg-accent-hover px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs">Kembali</a>
        </div>
        <template x-if="room">
          <div>
            <p class="text-xs font-black uppercase tracking-widest text-highlight"><i class="bi bi-people-fill"></i> Ruang Tangga Yakub</p>
            <h2 class="mt-1 text-xl font-heading font-black" x-text="room.title"></h2>
            <p class="text-xs text-white/60" x-text="'Level ' + room.level"></p>
            <div class="mt-4 rounded-2xl bg-white text-primary p-4">
              <div class="text-[10px] font-black uppercase tracking-widest text-primary/60">Kode ruang</div>
              <div class="font-heading font-black text-4xl tracking-[0.3em] pl-[0.3em]" x-text="room.code"></div>
              <button type="button" @click="shareRoom()" class="mt-2 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-accent hover:text-accent-hover">
                <i class="bi" :class="copied ? 'bi-check2' : 'bi-share-fill'"></i> <span x-text="copied ? 'Tautan disalin' : 'Bagikan tautan'"></span>
              </button>
            </div>
            <div class="mt-4 text-left bg-white/5 rounded-2xl p-3">
              <div class="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-white/60 mb-2">
                <span>Pemain</span><span x-text="room.members.length + '/' + room.size"></span>
              </div>
              <template x-for="m in room.members" :key="m.id">
                <div class="flex items-center gap-2 py-1.5 text-sm">
                  <i class="bi bi-person-circle text-white/50"></i>
                  <span class="flex-1 truncate font-bold" :class="m.id === room.you ? 'text-highlight' : ''" x-text="m.name + (m.id === room.you ? ' (kamu)' : '')"></span>
                  <span x-show="m.id === room.host" class="text-[10px] font-black uppercase tracking-widest bg-highlight text-primary rounded-full px-2 py-0.5">Tuan rumah</span>
                </div>
              </template>
              <p class="mt-2 text-xs text-white/60" x-text="(room.size - room.members.length) > 0 ? (room.size - room.members.length) + ' kursi kosong akan diisi bot.' : 'Ruang penuh.'"></p>
            </div>
            <div class="mt-3 text-left bg-white/5 rounded-2xl">
              <p class="px-3 pt-3 text-[10px] font-black uppercase tracking-widest text-white/60"><i class="bi bi-chat-dots-fill text-highlight"></i> Obrolan ruang</p>
              ${chatBox("p-3 pt-2", "max-h-36", true)}
            </div>
            <p x-show="error" x-text="error" class="mt-3 text-sm font-bold text-red-300"></p>
            <button x-show="room.you === room.host" type="button" @click="startRoom()" :disabled="starting"
                    class="mt-5 w-full bg-accent hover:bg-accent-hover disabled:opacity-60 text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-colors">
              <i class="bi text-xl" :class="starting ? 'bi-arrow-repeat animate-spin' : 'bi-play-fill'"></i> Mulai Mendaki
            </button>
            <p x-show="room.you !== room.host" class="mt-5 text-sm text-white/70"><i class="bi bi-hourglass-split text-highlight"></i> Menunggu tuan rumah memulai…</p>
            <a :href="exitUrl()" @click="leaveRoom()" class="mt-3 inline-block text-xs font-bold uppercase tracking-widest opacity-70 hover:opacity-100">Keluar dari ruang</a>
          </div>
        </template>
      </div>
    </div>

    <!-- Hasil -->
    <div x-show="phase === 'finished'" x-transition.opacity class="absolute inset-0 z-30 flex items-center justify-center p-4 bg-primary-dark/90 overflow-y-auto">
      <div class="w-full max-w-md text-center py-6">
        <div class="mx-auto h-20 w-20 rounded-full flex items-center justify-center text-4xl shadow-xl"
             :class="result?.winner ? 'bg-highlight text-primary' : 'bg-white/10 text-white'">
          <i class="bi" :class="result?.winner ? 'bi-trophy-fill' : (me.lives === 0 ? 'bi-heartbreak-fill' : 'bi-flag-fill')"></i>
        </div>
        <h2 class="mt-4 text-2xl font-heading font-black" x-text="result?.headline"></h2>
        <p class="mt-1 text-sm text-white/70" x-text="result?.detail"></p>
        <div class="mt-5 grid grid-cols-3 gap-2">
          <div class="bg-white/10 rounded-2xl p-3"><div class="text-xl font-black text-highlight" x-text="'#' + myRank"></div><div class="text-[10px] uppercase tracking-widest opacity-70">Posisi</div></div>
          <div class="bg-white/10 rounded-2xl p-3"><div class="text-xl font-black" x-text="me.floor + '/' + tower"></div><div class="text-[10px] uppercase tracking-widest opacity-70">Lantai</div></div>
          <div class="bg-white/10 rounded-2xl p-3"><div class="text-xl font-black text-green-400" x-text="me.correct"></div><div class="text-[10px] uppercase tracking-widest opacity-70">Benar</div></div>
        </div>
        <ol class="mt-5 text-left bg-white/5 rounded-2xl p-3 space-y-1">
          <template x-for="(p, i) in standings" :key="p.id">
            <li class="flex items-center gap-2 text-sm py-1 px-2 rounded-lg" :class="p.isMe ? 'bg-highlight/20' : ''">
              <span class="w-6 font-black tabular-nums text-white/60" x-text="p.rank + '.'"></span>
              <span class="h-4 w-4 rounded-full shrink-0" :style="'background:' + p.color"></span>
              <span class="flex-1 truncate font-bold" :class="p.isMe ? 'text-highlight' : ''" x-text="p.name"></span>
              <i x-show="p.floor >= tower" class="bi bi-trophy-fill text-highlight"></i>
              <span class="tabular-nums font-black" x-text="'Lantai ' + p.floor"></span>
            </li>
          </template>
        </ol>
        <button type="button" @click="restart()" class="mt-6 w-full bg-accent hover:bg-accent-hover text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-colors">
          <i class="bi text-xl" :class="mode === 'room' ? 'bi-people-fill' : 'bi-arrow-repeat'"></i> <span x-text="mode === 'room' ? 'Kembali ke Ruang' : 'Main Lagi'"></span>
        </button>
        <a :href="exitUrl()" @click="leaveRoom()" class="mt-3 inline-block text-xs font-bold uppercase tracking-widest opacity-70 hover:opacity-100" x-text="mode === 'room' ? 'Keluar dari ruang' : 'Kembali ke Quiz'"></a>
      </div>
    </div>

    <!-- Kesalahan saat bermain (misalnya koneksi putus) -->
    <div x-show="phase === 'error'" class="absolute inset-0 z-30 flex items-center justify-center p-4 bg-primary-dark/90">
      <div class="max-w-sm text-center">
        <i class="bi bi-wifi-off text-4xl text-highlight"></i>
        <p class="mt-3 font-bold" x-text="error"></p>
        <button type="button" @click="restart()" class="mt-5 bg-accent hover:bg-accent-hover text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs">Coba Lagi</button>
      </div>
    </div>
  </div>

  <style>
    .font-heading { font-family: 'Poppins', sans-serif; }
    .tg-pad { height: 3.5rem; width: 3.5rem; border-radius: 1rem; background: rgba(255,255,255,0.12); color: #fff; font-size: 1.5rem; display: flex; align-items: center; justify-content: center; touch-action: none; }
    .tg-pad:active { background: rgba(255,255,255,0.25); transform: scale(0.95); }
    .tg-pad-jump { width: 5rem; background: #FF5722; }
    .tg-pad-jump:active { background: #E64A19; }
    @keyframes tgPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
    .tg-pulse { animation: tgPulse 0.8s ease-in-out infinite; }
    @keyframes tgPop { 0% { transform: scale(0.4); opacity: 0; } 60% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); } }
    .tg-pop { animation: tgPop 0.5s ease-out; }
    @media (prefers-reduced-motion: reduce) { .tg-pulse, .tg-pop { animation: none; } }
  </style>

  <script>
  (function () {
    var CONFIG = ${config};
    var LETTERS = ['A', 'B', 'C', 'D'];
    var QUESTION_SECONDS = CONFIG.questionSeconds, SHUFFLE_AT = CONFIG.shuffleAt, MAX_TOWER = CONFIG.maxTower;
    // Dunia permainan memakai satuan tetap 860 x 560, lalu diperbesar/diperkecil mengikuti ukuran layar
    var LW = 860, LH = 560, FLOOR_Y = CONFIG.geo.floorY;
    var PAD = { left: CONFIG.geo.padLeft, right: CONFIG.geo.padRight };
    var SLOT_START = CONFIG.geo.slotStart, SLOT_W = CONFIG.geo.slotW;
    var GRAVITY = 2300, JUMP_V = 900, SPEED = 360;
    var PLAYER_W = 30, PLAYER_H = 44;
    var COLORS = ['#FF5722', '#FFFFFF', '#FFC107', '#4ADE80', '#60A5FA', '#F472B6', '#A78BFA', '#2DD4BF', '#FB923C', '#CBD5E1'];
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Lebar kotak mengecil tiap naik lantai (lantai 0: 150, minimal 64)
    function tileWidth(floor) { return Math.max(64, 150 - floor * 9.5); }
    function tileRect(i, floor) {
      var w = tileWidth(floor), cx = SLOT_START + SLOT_W * i + SLOT_W / 2;
      return { left: cx - w / 2, right: cx + w / 2, cx: cx };
    }
    function shuffledCopy(list) {
      var a = list.slice();
      for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    // Susunan huruf baru yang memindahkan setiap huruf ke kotak lain
    function derange(list) {
      var next;
      do { next = shuffledCopy(list); } while (next.some(function (l, i) { return l === list[i]; }));
      return next;
    }
    function post(url, body) {
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
        .then(function (res) { return res.json().then(function (json) { if (!res.ok) throw new Error(json.error || 'Gagal terhubung ke server.'); return json; }); });
    }

    window.tanggaYakub = function () {
      // Data gerak (diperbarui 60x per detik) disimpan di luar Alpine supaya ringan
      var G = {
        ctx: null, dpr: 1, scale: 1, offX: 0, offY: 0, raf: 0, last: 0,
        keys: { left: false, right: false, jump: false }, jumpHeld: false,
        tiles: [], pad: null, labels: LETTERS.slice(), labelAnim: null,
        avatars: [], round: null, timerEnd: 0, shuffled: false, collapsing: false, collapseT: 0, sparkles: [],
        says: {} // balon kata obrolan: id pemain -> { text, until }
      };

      return {
        QUESTION_SECONDS: QUESTION_SECONDS,
        phase: 'lobby', loading: true, starting: false, error: '',
        levels: [], level: 1, tower: MAX_TOWER, countdown: 3,
        attemptId: null, questions: [], qIndex: 0, question: null, timeLeft: QUESTION_SECONDS,
        banner: '', bannerTone: 'info', reveal: null, result: null,
        me: { floor: 0, lives: 3, correct: 0 }, players: [], standings: [], myRank: 1,
        // Ruang bersama
        mode: CONFIG.roomCode ? 'room' : 'solo', room: null, codeInput: '', copied: false, live: null, pending: null, sentAt: 0, lastSent: '',
        // Obrolan ruang
        chat: [], chatText: '', chatOpen: false, chatUnread: 0, chatNote: '', chatQuick: CONFIG.chatQuick,
        chatMenu: null, hiddenPlayers: [], chatMuted: null,
        reportReasons: Object.keys(CONFIG.reportReasons).map(function (code) { return { code: code, text: CONFIG.reportReasons[code] }; }),

        // Dipanggil otomatis oleh Alpine sekali saja (jangan tambah x-init="init()", nanti sambungan ruang terbuka dua kali)
        init: function () {
          var self = this;
          this.loadHidden();
          G.ctx = this.$refs.canvas.getContext('2d');
          this.$refs.canvas._tangga = G; // dibaca oleh uji otomatis (posisi kotak dan pemain), tidak berisi kunci jawaban
          var resize = function () { self.resize(); };
          new ResizeObserver(resize).observe(this.$refs.stage);
          resize();
          window.addEventListener('keydown', function (e) { self.onKey(e, true); });
          window.addEventListener('keyup', function (e) { self.onKey(e, false); });
          if (CONFIG.roomCode) {
            this.phase = 'room'; this.loading = false;
            this.connectRoom({ t: 'join', code: CONFIG.roomCode });
          } else fetch('/api/projects/' + CONFIG.projectId + '/progress').then(function (r) { return r.json(); }).then(function (json) {
            self.levels = (json.data && json.data.levels) || [];
            var open = self.levels.filter(function (l) { return l.unlocked; });
            self.level = open.length ? open[open.length - 1].level : 1;
            if (!self.levels.length) self.error = json.error || 'Game ini belum punya level yang terbit.';
          }).catch(function () { self.error = 'Gagal memuat level. Periksa koneksi lalu muat ulang halaman.'; })
            .finally(function () { self.loading = false; });
          this.resetFloor(0);
          G.last = performance.now();
          var loop = function (now) { self.frame(now); G.raf = requestAnimationFrame(loop); };
          G.raf = requestAnimationFrame(loop);
        },

        resize: function () {
          var stage = this.$refs.stage, canvas = this.$refs.canvas;
          G.dpr = window.devicePixelRatio || 1;
          canvas.width = Math.round(stage.clientWidth * G.dpr);
          canvas.height = Math.round(stage.clientHeight * G.dpr);
          G.scale = Math.min(canvas.width / LW, canvas.height / LH);
          G.offX = (canvas.width - LW * G.scale) / 2;
          G.offY = (canvas.height - LH * G.scale) / 2;
        },

        onKey: function (e, down) {
          if (this.phase !== 'play' && this.phase !== 'countdown') return;
          if (e.target && e.target.closest && e.target.closest('input,textarea')) return; // sedang mengetik obrolan
          var k = e.key;
          if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.press('left', down);
          else if (k === 'ArrowRight' || k === 'd' || k === 'D') this.press('right', down);
          else if (k === 'ArrowUp' || k === ' ' || k === 'w' || k === 'W') this.press('jump', down);
          else return;
          e.preventDefault();
        },
        press: function (key, down) { G.keys[key] = down; if (key === 'jump' && !down) G.jumpHeld = false; },

        exitUrl: function () {
          var id = (this.room && this.room.projectId) || CONFIG.projectId;
          return id ? '/play/' + id : '/kota';
        },

        // --- Ruang bersama (WebSocket) ---
        connectRoom: function (firstMessage) {
          var self = this;
          this.mode = 'room'; this.error = ''; this.pending = firstMessage;
          var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/tangga');
          this.live = ws;
          ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (err) { return; } self.onLive(m); };
          ws.onclose = function () {
            if (self.live !== ws) return;
            self.live = null;
            if (self.left) return;
            if (!self.room) { if (!self.error) self.error = 'Gagal tersambung ke ruang.'; return; }
            self.fail(new Error('Sambungan ke ruang terputus. Tekan Coba Lagi untuk bergabung kembali.'));
          };
        },
        sendLive: function (msg) { if (this.live && this.live.readyState === 1) this.live.send(JSON.stringify(msg)); },
        createRoom: function () {
          this.phase = 'room'; this.room = null;
          this.connectRoom({ t: 'create', projectId: CONFIG.projectId, level: this.level });
        },
        joinCode: function () {
          var code = (this.codeInput || '').trim().toUpperCase();
          if (!/^[A-Z0-9]{5}$/.test(code)) { this.error = 'Kode ruang terdiri dari 5 huruf/angka.'; return; }
          window.location.href = '/tangga/' + code;
        },
        startRoom: function () { this.starting = true; this.error = ''; this.sendLive({ t: 'start' }); },
        leaveRoom: function () { if (this.live) { this.left = true; this.sendLive({ t: 'leave' }); this.live.close(); } },
        shareRoom: function () {
          var self = this, url = location.origin + '/tangga/' + this.room.code;
          var done = function () { self.copied = true; setTimeout(function () { self.copied = false; }, 2000); };
          if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
            navigator.share({ title: 'Tangga Yakub', text: 'Ayo main Tangga Yakub bersama! Kode ruang: ' + this.room.code, url: url }).catch(function () {});
          } else if (navigator.clipboard) navigator.clipboard.writeText(url).then(done).catch(function () {});
        },
        // --- Obrolan ruang ---
        inGame: function () { return this.phase === 'play' || this.phase === 'reveal' || this.phase === 'countdown'; },
        onChat: function (m, isNew) {
          var self = this, mine = this.room && m.id === this.room.you;
          var item = { key: Math.random().toString(36).slice(2), id: m.id, m: m.m, u: m.u, name: mine ? 'Kamu' : String(m.name || 'Pemain'), text: String(m.text || ''), mine: mine, fresh: isNew };
          this.chat.push(item);
          if (this.chat.length > 40) this.chat.shift();
          if (!isNew || (!mine && this.isHiddenPlayer(m.u))) return;
          setTimeout(function () { item.fresh = false; var i = self.chat.indexOf(item); if (i !== -1) self.chat.splice(i, 1, Object.assign({}, item)); }, 5000);
          // Balon kata di atas tokoh (kanvas) dan penanda pesan belum dibaca saat bermain
          G.says[m.id] = { text: item.text, until: performance.now() + 4000 + item.text.length * 60 };
          if (!mine && this.inGame() && !this.chatOpen) this.chatUnread++;
          this.$nextTick(function () { document.querySelectorAll('[data-chat-log]').forEach(function (el) { el.scrollTop = el.scrollHeight; }); });
        },
        // --- Sembunyikan & laporkan (daftar sembunyi disimpan di perangkat, dipakai bersama Kota Logos) ---
        loadHidden: function () {
          try { var v = JSON.parse(localStorage.getItem('logos-sembunyi') || '[]'); this.hiddenPlayers = Array.isArray(v) ? v.filter(function (h) { return h && typeof h.u === 'string'; }) : []; } catch (e) { this.hiddenPlayers = []; }
        },
        isHiddenPlayer: function (u) { return !!u && this.hiddenPlayers.some(function (h) { return h.u === u; }); },
        visibleChat: function () { var self = this; return this.chat.filter(function (c) { return c.mine || !self.isHiddenPlayer(c.u); }); },
        toggleChatMenu: function (c) { this.chatMenu = this.chatMenu && this.chatMenu.key === c.key ? null : { key: c.key, step: 'main' }; },
        hideChatPlayer: function (c) {
          var list = this.hiddenPlayers.filter(function (h) { return h.u !== c.u; });
          list.push({ u: c.u, n: String(c.name).slice(0, 60) });
          this.hiddenPlayers = list.slice(-50);
          try { localStorage.setItem('logos-sembunyi', JSON.stringify(this.hiddenPlayers)); } catch (e) { /* penyimpanan penuh: abaikan */ }
          this.chatMenu = null;
          if (G.says[c.id]) delete G.says[c.id];
          this.showChatNote('Pesan dari ' + c.name + ' tidak akan tampil lagi di perangkat ini.');
        },
        unhideAll: function () {
          this.hiddenPlayers = [];
          try { localStorage.removeItem('logos-sembunyi'); } catch (e) { /* abaikan */ }
          this.showChatNote('Semua pemain ditampilkan lagi.');
        },
        // Larangan mengobrol dari Ketua Tim (dikirim server saat tersambung dan saat diubah)
        mutedText: function () {
          var m = this.chatMuted;
          if (!m) return '';
          var when = 'tanpa batas waktu';
          if (m.until !== null) {
            var d = new Date(m.until);
            when = 'sampai ' + d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ' pukul ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
          }
          return 'Kamu dilarang mengirim pesan ' + when + ' karena laporan pesan yang tidak sesuai aturan. Kamu tetap bisa bermain.';
        },
        reportChat: function (c, reason) {
          this.chatMenu = null;
          if (!this.live || this.live.readyState !== 1) return this.showChatNote('Belum tersambung. Coba lagi sebentar.');
          this.sendLive({ t: 'report', m: c.m, reason: reason });
        },
        sendChat: function (text) {
          var clean = String(text || '').trim();
          if (!clean) return;
          if (!this.live || this.live.readyState !== 1) return this.showChatNote('Obrolan belum tersambung.');
          this.sendLive({ t: 'chat', text: clean });
          if (text === this.chatText) this.chatText = '';
        },
        showChatNote: function (text) {
          var self = this;
          this.chatNote = text;
          clearTimeout(this._noteTimer);
          this._noteTimer = setTimeout(function () { self.chatNote = ''; }, 3500);
        },
        toggleChat: function () {
          var self = this;
          this.chatOpen = !this.chatOpen; this.chatUnread = 0;
          G.keys.left = G.keys.right = G.keys.jump = false;
          this.$nextTick(function () {
            document.querySelectorAll('[data-chat-log]').forEach(function (el) { el.scrollTop = el.scrollHeight; });
            if (self.chatOpen && !window.matchMedia('(pointer: coarse)').matches) { var input = self.$refs.stage.querySelector('input'); if (input) input.focus(); }
          });
        },
        syncPlayers: function (list) {
          var self = this;
          var colorOf = {}; this.players.forEach(function (p) { colorOf[p.id] = p.color; });
          var next = 1;
          this.players = list.map(function (p) {
            var isMe = self.room && p.id === self.room.you;
            return { id: p.id, name: p.name, bot: p.bot, isMe: isMe, color: colorOf[p.id] || (isMe ? COLORS[0] : COLORS[Math.min(COLORS.length - 1, next++)]), floor: p.floor, lives: p.lives, correct: p.correct || 0 };
          });
          var mine = this.players.find(function (p) { return p.isMe; });
          if (mine) this.me = { floor: mine.floor, lives: mine.lives, correct: mine.correct };
          this.updateStandings();
        },
        onLive: function (m) {
          var self = this, now = performance.now();
          if (m.t === 'ready') { this.chatMuted = m.muted || null; if (this.pending) { this.sendLive(this.pending); this.pending = null; } return; }
          if (m.t === 'error') {
            this.starting = false;
            if (this.phase === 'play' || this.phase === 'reveal' || this.phase === 'countdown') return this.fail(new Error(m.message));
            this.error = m.message; return;
          }
          if (m.t === 'chat') return this.onChat(m, true);
          if (m.t === 'chat-hist') { this.chat = []; m.items.forEach(function (c) { self.onChat(c, false); }); return; }
          if (m.t === 'chat-slow') return this.showChatNote('Tunggu sebentar sebelum mengirim pesan lagi.');
          if (m.t === 'report-result') return this.showChatNote(String(m.text || ''));
          if (m.t === 'chat-muted') { this.chatMuted = m.muted || null; return; }
          if (m.t === 'moved-away') { this.left = true; return this.fail(new Error('Ruang ini dibuka di tab lain.')); }
          if (m.t === 'room') {
            this.room = m;
            if (history.replaceState && location.pathname !== '/tangga/' + m.code) history.replaceState(null, '', '/tangga/' + m.code);
            if (m.state === 'lobby') this.starting = false;
            if (this.phase === 'lobby' || this.phase === 'error') this.phase = 'room';
            return;
          }
          if (m.t === 'start') {
            this.starting = false; this.error = '';
            this.players = [];
            this.tower = m.tower; this.question = null; this.reveal = null; this.banner = '';
            this.syncPlayers(m.players);
            this.resetFloor(this.me.floor);
            if (m.resume) { this.phase = 'reveal'; this.banner = 'Menunggu soal berikutnya…'; this.bannerTone = 'info'; return; }
            this.phase = 'countdown'; this.countdown = 3;
            var tick = setInterval(function () { self.countdown--; if (self.countdown <= 0) clearInterval(tick); }, 800);
            return;
          }
          if (m.t === 'round') {
            this.syncPlayers(m.players);
            this.question = m.question; this.reveal = null; this.banner = '';
            this.resetFloor(this.me.floor);
            G.labels = m.labels.slice(); G.shuffled = m.seconds <= SHUFFLE_AT;
            G.round = { questionId: m.question.id, bots: null };
            G.timerEnd = now + m.seconds * 1000;
            this.timeLeft = Math.ceil(m.seconds);
            this.phase = 'play';
            if (this.me.lives <= 0) { this.banner = 'Nyawamu habis. Kamu menonton.'; this.bannerTone = 'info'; }
            return;
          }
          if (m.t === 'shuffle') { if (this.phase === 'play') this.shuffleLabels(now, m.labels); else G.labels = m.labels.slice(); return; }
          if (m.t === 'pos') {
            m.p.forEach(function (p) {
              if (self.room && p.i === self.room.you) return;
              var a = G.avatars.find(function (x) { return x.id === p.i; });
              if (!a) return;
              if (p.fl !== self.me.floor) { a.dead = true; return; }
              a.tx = p.x; a.ty = p.y; a.face = p.f;
            });
            return;
          }
          if (m.t === 'lives') {
            var who = this.players.find(function (p) { return p.id === m.id; });
            if (who) who.lives = m.lives;
            if (who && who.isMe) {
              this.me.lives = m.lives;
              if (m.lives <= 0) { if (G.me) G.me.dead = true; this.banner = 'Nyawa habis! Kamu sekarang menonton.'; this.bannerTone = 'bad'; }
              else { this.banner = 'Jatuh! Sisa nyawa ' + m.lives; this.bannerTone = 'bad'; setTimeout(function () { if (self.phase === 'play' && self.bannerTone === 'bad') self.banner = ''; }, 1200); }
            } else if (m.lives <= 0) {
              var av = G.avatars.find(function (x) { return x.id === m.id; }); if (av) av.dead = true;
            }
            this.updateStandings();
            return;
          }
          if (m.t === 'reveal') return this.applyRoomReveal(m);
          if (m.t === 'finish') { this.syncPlayers(m.players); this.tower = m.tower; return this.finish(); }
        },

        // Jawaban dari server (ruang bersama): kotak runtuh, lantai dan nyawa semua pemain diperbarui
        applyRoomReveal: function (m) {
          var self = this, byId = {};
          m.players.forEach(function (p) { byId[p.id] = p; });
          this.phase = 'reveal';
          this.reveal = { correct: m.correct, explanation: m.explanation };
          G.labels = m.labels.slice(); G.labelAnim = null;
          var correctTile = G.labels.indexOf(m.correct);
          G.avatars.forEach(function (a) {
            var r = byId[a.id];
            if (a.isMe || a.dead || !r || r.answer === null || !a.bot) return;
            var idx = r.answer ? G.labels.indexOf(r.answer) : -1;
            a.x = idx === -1 ? 67 : G.tiles[idx].cx + (Math.random() * 24 - 12); a.y = FLOOR_Y; a.vy = 0; a.onGround = true;
          });
          G.tiles.forEach(function (t, i) { if (i === correctTile) t.glow = true; else { t.falling = true; t.vy = -120 - Math.random() * 120; } });
          G.pad.falling = true; G.pad.vy = -80; G.collapsing = true;
          for (var s = 0; s < 18; s++) G.sparkles.push({ x: G.tiles[correctTile].cx + (Math.random() - 0.5) * 120, y: FLOOR_Y - Math.random() * 60, vy: -80 - Math.random() * 120, life: 1 });
          var mine = this.room && byId[this.room.you];
          this.players.forEach(function (p) { var r = byId[p.id]; if (r) { p.floor = r.floor; p.lives = r.lives; p.correct = r.correct; } });
          var meP = this.players.find(function (p) { return p.isMe; });
          if (meP) this.me = { floor: meP.floor, lives: meP.lives, correct: meP.correct };
          if (mine && mine.answer !== null) {
            var ok = mine.answer === m.correct;
            if (ok) { this.banner = this.me.floor >= this.tower ? 'Sampai di puncak!' : 'Benar! Naik ke lantai ' + this.me.floor; this.bannerTone = 'good'; }
            else { this.banner = (mine.answer ? 'Kotak runtuh! ' : 'Tidak di kotak mana pun! ') + (this.me.lives > 0 ? 'Sisa nyawa ' + this.me.lives : 'Nyawa habis'); this.bannerTone = 'bad'; }
          }
          this.updateStandings();
          setTimeout(function () { if (self.phase === 'reveal') { self.banner = self.me.lives > 0 ? 'Lantai ' + self.me.floor : 'Kamu menonton'; self.bannerTone = 'info'; } }, 3200);
        },

        // --- Persiapan permainan ---
        startGame: function () {
          var self = this;
          this.starting = true; this.error = '';
          post('/api/projects/' + CONFIG.projectId + '/levels/' + this.level + '/start', { mode: 'TANGGA' }).then(function (json) {
            self.attemptId = json.attemptId;
            self.questions = json.questions || [];
            if (!self.questions.length) throw new Error('Level ini belum punya soal.');
            self.tower = Math.min(MAX_TOWER, self.questions.length);
            self.qIndex = 0;
            self.me = { floor: 0, lives: 3, correct: 0 };
            self.players = [{ id: 'me', name: 'Kamu', isMe: true, color: COLORS[0], floor: 0, lives: 3 }].concat(CONFIG.botNames.map(function (n, i) {
              return { id: 'bot' + i, name: n + ' (bot)', isMe: false, color: COLORS[i + 1], floor: 0, lives: 3 };
            }));
            self.updateStandings();
            self.resetFloor(0);
            self.phase = 'countdown';
            self.countdown = 3;
            var tick = setInterval(function () {
              self.countdown--;
              if (self.countdown <= 0) { clearInterval(tick); self.nextRound(); }
            }, 800);
          }).catch(function (e) { self.error = e.message; })
            .finally(function () { self.starting = false; });
        },
        restart: function () {
          if (this.mode === 'room') {
            if (!this.live) { window.location.href = this.room ? '/tangga/' + this.room.code : (CONFIG.roomCode ? '/tangga/' + CONFIG.roomCode : this.exitUrl()); return; }
            this.phase = 'room'; this.reveal = null; this.question = null; this.banner = ''; this.error = '';
            return;
          }
          this.phase = 'lobby'; this.reveal = null; this.question = null; this.banner = ''; this.error = '';
          this.resetFloor(0);
        },

        // Lantai baru: kotak utuh, huruf urut A–D, pemain dan bot di landasan kiri
        resetFloor: function (floor) {
          G.tiles = LETTERS.map(function (_, i) { var r = tileRect(i, floor); return { left: r.left, right: r.right, cx: r.cx, y: FLOOR_Y, vy: 0, rot: 0, falling: false, glow: false }; });
          G.pad = { left: PAD.left, right: PAD.right, y: FLOOR_Y, vy: 0, falling: false };
          G.labels = LETTERS.slice(); G.labelAnim = null; G.shuffled = false; G.collapsing = false;
          var self = this;
          G.avatars = (this.players.length ? this.players : [{ id: 'me', isMe: true, color: COLORS[0], floor: 0, lives: 3, name: 'Kamu' }])
            .filter(function (p) { return p.lives > 0 && p.floor === floor; })
            .map(function (p, i) {
              var bot = self.mode === 'room' ? !!p.bot : !p.isMe;
              var x = p.isMe ? 67 : 30 + ((i * 37) % 80);
              return { id: p.id, isMe: p.isMe, bot: bot, remote: !p.isMe && !bot, color: p.color, name: p.isMe ? 'Kamu' : p.name.replace(' (bot)', ''),
                x: x, tx: x, ty: FLOOR_Y, y: FLOOR_Y, vy: 0, onGround: true, dead: false,
                target: null, decideAt: 0, plan: null, wanderAt: 0, face: 1 };
            });
          G.me = G.avatars.find(function (a) { return a.isMe; }) || null;
        },

        nextRound: function () {
          var self = this;
          if (this.qIndex >= this.questions.length) return this.finish();
          this.question = this.questions[this.qIndex];
          this.reveal = null; this.banner = '';
          this.resetFloor(this.me.floor);
          this.phase = 'play';
          G.timerEnd = performance.now() + QUESTION_SECONDS * 1000;
          this.timeLeft = QUESTION_SECONDS;
          G.round = { questionId: this.question.id, bots: null };
          // Pilihan bot ditentukan server; bot bergerak ke pilihannya pada detik acak
          post('/api/projects/' + CONFIG.projectId + '/levels/' + this.level + '/tangga-bots', { attemptId: this.attemptId, questionId: this.question.id })
            .then(function (json) {
              if (!G.round || G.round.questionId !== self.question.id) return;
              G.round.bots = json.bots;
              G.avatars.forEach(function (a) {
                if (a.isMe) return;
                a.plan = json.bots[Number(a.id.replace('bot', ''))];
                a.decideAt = performance.now() + (3 + Math.random() * 12) * 1000;
              });
            }).catch(function (e) { self.fail(e); });
        },

        // --- Akhir ronde: kirim kotak pemain, server menjawab huruf yang benar ---
        endRound: function () {
          var self = this;
          if (this.phase !== 'play') return;
          this.phase = 'reveal';
          G.keys.left = G.keys.right = G.keys.jump = false;
          if (this.mode === 'room') {
            // Kirim posisi terakhir; server menilai semua pemain lalu mengirim jawaban
            if (G.me && !G.me.dead) this.sendLive({ t: 'pos', x: G.me.x, y: G.me.y, f: G.me.face });
            if (this.me.lives > 0) { this.banner = 'Memeriksa…'; this.bannerTone = 'info'; }
            return;
          }
          var me = G.me, answer = '';
          if (me && !me.dead) {
            var idx = G.tiles.findIndex(function (t) { return me.x >= t.left - 4 && me.x <= t.right + 4; });
            if (idx !== -1) answer = G.labels[idx];
          }
          this.banner = 'Memeriksa…'; this.bannerTone = 'info';
          var botsReady = G.round && G.round.bots ? Promise.resolve() :
            post('/api/projects/' + CONFIG.projectId + '/levels/' + this.level + '/tangga-bots', { attemptId: this.attemptId, questionId: this.question.id }).then(function (j) { G.round.bots = j.bots; });
          botsReady.then(function () {
            return post('/api/projects/' + CONFIG.projectId + '/levels/' + self.level + '/answer', { attemptId: self.attemptId, questionId: self.question.id, answer: answer });
          }).then(function (json) { self.applyReveal(json, answer); }).catch(function (e) { self.fail(e); });
        },

        applyReveal: function (json, answer) {
          var self = this, correct = json.correctAnswer;
          this.reveal = { correct: correct, explanation: json.explanation };
          var correctTile = G.labels.indexOf(correct);
          // Bot di lantai ini berdiri tepat di kotak pilihannya saat runtuh
          G.avatars.forEach(function (a) {
            if (a.isMe || a.dead || !a.plan) return;
            var t = G.tiles[G.labels.indexOf(a.plan)];
            a.x = t.cx + (Math.random() * 24 - 12); a.y = FLOOR_Y; a.vy = 0; a.onGround = true;
          });
          G.tiles.forEach(function (t, i) { if (i === correctTile) t.glow = true; else { t.falling = true; t.vy = -120 - Math.random() * 120; } });
          G.pad.falling = true; G.pad.vy = -80;
          G.collapsing = true;
          for (var s = 0; s < 18; s++) G.sparkles.push({ x: G.tiles[correctTile].cx + (Math.random() - 0.5) * 120, y: FLOOR_Y - Math.random() * 60, vy: -80 - Math.random() * 120, life: 1 });

          var meCorrect = answer !== '' && answer === correct;
          var meAlive = this.me.lives > 0 && G.me && !G.me.dead;
          // Hasil semua pemain: benar naik satu lantai, salah kehilangan satu nyawa
          this.players.forEach(function (p, i) {
            if (p.lives <= 0) return;
            var ok = p.isMe ? meCorrect : (G.round.bots && G.round.bots[i - 1] === correct);
            if (p.isMe && !meAlive) return;
            if (ok) p.floor++; else p.lives--;
          });
          var meP = this.players[0];
          if (meAlive) { if (meCorrect) this.me.correct++; }
          this.me.floor = meP.floor; this.me.lives = meP.lives;
          if (meAlive && meCorrect) { this.banner = meP.floor >= this.tower ? 'Sampai di puncak!' : 'Benar! Naik ke lantai ' + meP.floor; this.bannerTone = 'good'; }
          else if (meAlive) { this.banner = (answer ? 'Kotak runtuh! ' : 'Tidak di kotak mana pun! ') + (meP.lives > 0 ? 'Sisa nyawa ' + meP.lives : 'Nyawa habis'); this.bannerTone = 'bad'; }
          this.updateStandings();

          setTimeout(function () {
            self.qIndex++;
            var topReached = self.players.some(function (p) { return p.floor >= self.tower; });
            if (topReached || self.me.lives <= 0 || self.qIndex >= self.questions.length) return self.finish();
            self.banner = meCorrect ? 'Lantai ' + self.me.floor : 'Tetap di lantai ' + self.me.floor; self.bannerTone = 'info';
            setTimeout(function () { self.nextRound(); }, 700);
          }, 3200);
        },

        // Pemain jatuh ke celah saat soal berjalan: nyawa berkurang, kembali ke landasan
        playerFell: function () {
          var meP = this.players[0], self = this;
          if (this.mode === 'room') {
            // Server mengurangi nyawa dan mengumumkannya ke semua pemain (pesan "lives")
            this.sendLive({ t: 'fell' });
            G.me.x = 67; G.me.y = FLOOR_Y; G.me.vy = 0; G.me.onGround = true;
            return;
          }
          meP.lives--; this.me.lives = meP.lives; this.updateStandings();
          if (meP.lives <= 0) {
            G.me.dead = true; this.banner = 'Nyawa habis!'; this.bannerTone = 'bad';
            this.phase = 'reveal';
            setTimeout(function () { self.finish(); }, 1600);
            return;
          }
          this.banner = 'Jatuh! Sisa nyawa ' + meP.lives; this.bannerTone = 'bad';
          G.me.x = 67; G.me.y = FLOOR_Y; G.me.vy = 0; G.me.onGround = true;
          setTimeout(function () { if (self.phase === 'play' && self.bannerTone === 'bad') self.banner = ''; }, 1200);
        },

        finish: function () {
          this.updateStandings();
          var self = this, meP = this.players.find(function (p) { return p.isMe; }) || this.players[0], top = this.standings[0];
          var winner = meP.floor >= this.tower;
          var others = this.standings.filter(function (p) { return !p.isMe && p.floor >= self.tower; }).map(function (p) { return p.name.replace(' (bot)', ''); });
          this.result = {
            winner: winner,
            headline: winner ? 'Kamu sampai di puncak!' : (meP.lives <= 0 ? 'Nyawamu habis' : (top && top.floor >= this.tower ? top.name.replace(' (bot)', '') + ' sampai di puncak' : 'Soal sudah habis')),
            detail: winner
              ? (others.length ? 'Juara bersama ' + others.join(', ') + '. Luar biasa!' : 'Juara Tangga Yakub. Luar biasa!')
              : 'Kamu berhenti di lantai ' + meP.floor + ' dari ' + this.tower + '. Coba lagi untuk mendaki lebih tinggi.'
          };
          this.phase = 'finished'; this.banner = '';
        },
        fail: function (e) { this.error = (e && e.message) || 'Koneksi terputus.'; this.phase = 'error'; },

        // Urutan: lantai tertinggi, lalu nyawa terbanyak; posisi sama untuk nilai yang sama
        updateStandings: function () {
          var self = this;
          var list = this.players.slice().sort(function (a, b) { return b.floor - a.floor || b.lives - a.lives || (a.isMe ? -1 : b.isMe ? 1 : 0); });
          list.forEach(function (p, i) {
            var prev = list[i - 1];
            // Yang sampai puncak di ronde yang sama sama-sama juara (posisi 1)
            var tie = prev && prev.floor === p.floor && (p.floor >= self.tower || prev.lives === p.lives);
            p.rank = tie ? prev.rank : i + 1;
          });
          this.standings = list.map(function (p) { return Object.assign({}, p); });
          var mine = list.find(function (p) { return p.isMe; });
          this.myRank = mine ? mine.rank : 1;
        },

        // --- Simulasi dan gambar tiap frame ---
        frame: function (now) {
          var dt = Math.min(0.033, (now - G.last) / 1000); G.last = now;
          if (this.phase === 'play') {
            var left = Math.max(0, (G.timerEnd - now) / 1000);
            this.timeLeft = Math.ceil(left);
            if (this.mode !== 'room' && !G.shuffled && left <= SHUFFLE_AT) this.shuffleLabels(now);
            if (left <= 0) this.endRound();
            // Ruang bersama: kirim posisi sendiri paling sering 8 kali per detik
            if (this.mode === 'room' && G.me && !G.me.dead && now - this.sentAt > 125) {
              var msg = JSON.stringify({ t: 'pos', x: Math.round(G.me.x), y: Math.round(G.me.y), f: G.me.face });
              if (msg !== this.lastSent) { this.sendLive(JSON.parse(msg)); this.lastSent = msg; this.sentAt = now; }
            }
          }
          this.step(dt, now);
          this.draw(now);
        },

        shuffleLabels: function (now, labels) {
          G.shuffled = true;
          var from = G.labels.slice();
          G.labels = labels ? labels.slice() : derange(G.labels);
          G.labelAnim = { from: from, start: now, dur: reduceMotion ? 1 : 600 };
          this.banner = 'Kotak bertukar!'; this.bannerTone = 'info';
          var self = this;
          setTimeout(function () { if (self.banner === 'Kotak bertukar!') self.banner = ''; }, 1400);
          // Bot menyusul huruf pilihannya setelah jeda reaksi
          G.avatars.forEach(function (a) { if (!a.isMe && a.plan) a.decideAt = now + 300 + Math.random() * 1200; });
        },

        platforms: function () {
          var list = G.tiles.filter(function (t) { return !t.falling; });
          if (!G.pad.falling) list.push(G.pad);
          return list;
        },

        step: function (dt, now) {
          var self = this, plats = this.platforms(), playing = this.phase === 'play';
          G.avatars.forEach(function (a) {
            if (a.dead) return;
            if (a.remote) {
              // Pemain lain (ruang bersama): bergerak halus menuju posisi terakhir dari server
              var k = Math.min(1, dt * 12);
              if (Math.abs(a.tx - a.x) > 1) a.face = a.tx > a.x ? 1 : -1;
              a.x += (a.tx - a.x) * k; a.y += (a.ty - a.y) * k;
              a.onGround = Math.abs(a.ty - FLOOR_Y) < 2;
              return;
            }
            var move = 0, wantJump = false;
            if (a.isMe) {
              if (playing) {
                move = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
                if (G.keys.jump && !G.jumpHeld) { wantJump = true; G.jumpHeld = true; }
              }
            } else if (playing) {
              // Bot: berkeliling sebentar, lalu menuju kotak huruf pilihannya dan melompati celah
              if (a.plan && now >= a.decideAt) a.target = G.tiles[G.labels.indexOf(a.plan)].cx + ((a.id.charCodeAt(3) % 5) - 2) * 8;
              else if (!a.target || now > a.wanderAt) { a.target = G.tiles[Math.floor(Math.random() * 4)].cx; a.wanderAt = now + 1500 + Math.random() * 2500; }
              var dx = a.target - a.x;
              if (Math.abs(dx) > 6) move = dx > 0 ? 0.8 : -0.8;
              if (a.onGround && move !== 0) {
                var ahead = a.x + move * 40;
                var supported = plats.some(function (p) { return ahead >= p.left && ahead <= p.right; });
                if (!supported) wantJump = true;
              }
            }
            if (move) a.face = move > 0 ? 1 : -1;
            a.x = Math.max(PLAYER_W / 2, Math.min(LW - PLAYER_W / 2, a.x + move * SPEED * dt));
            if (wantJump && a.onGround) { a.vy = -JUMP_V; a.onGround = false; }
            var prevY = a.y;
            a.vy += GRAVITY * dt; a.y += a.vy * dt;
            a.onGround = false;
            if (a.vy >= 0) {
              plats.forEach(function (p) {
                if (prevY <= p.y + 1 && a.y >= p.y && a.x >= p.left - 6 && a.x <= p.right + 6) { a.y = p.y; a.vy = 0; a.onGround = true; }
              });
            }
            if (a.y > LH + 80) {
              if (a.isMe && playing) self.playerFell();
              else if (!a.isMe && playing) { a.x = 67; a.y = FLOOR_Y; a.vy = 0; }
              else a.dead = true;
            }
          });
          // Kotak yang runtuh jatuh dan berputar
          G.tiles.concat([G.pad]).forEach(function (t) { if (t.falling) { t.vy += GRAVITY * 0.6 * dt; t.y += t.vy * dt; t.rot = (t.rot || 0) + dt * 1.5; } });
          G.sparkles.forEach(function (s) { s.y += s.vy * dt; s.life -= dt * 0.9; });
          G.sparkles = G.sparkles.filter(function (s) { return s.life > 0; });
        },

        draw: function (now) {
          var ctx = G.ctx, cv = this.$refs.canvas;
          if (!ctx) return;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = '#121858'; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.setTransform(G.scale, 0, 0, G.scale, G.offX, G.offY);
          var floor = this.me.floor;

          // Langit + cahaya puncak menara
          var sky = ctx.createLinearGradient(0, 0, 0, LH);
          sky.addColorStop(0, '#121858'); sky.addColorStop(1, '#1A237E');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, LW, LH);
          var glow = ctx.createRadialGradient(LW / 2, -40, 10, LW / 2, -40, 420);
          glow.addColorStop(0, 'rgba(255,193,7,' + (0.18 + floor * 0.03) + ')'); glow.addColorStop(1, 'rgba(255,193,7,0)');
          ctx.fillStyle = glow; ctx.fillRect(0, 0, LW, LH);

          // Tangga kecil di pojok kanan atas: anak tangga yang sudah didaki berwarna emas, puncak bertanda bintang
          ctx.save();
          var stepH = 150 / this.tower;
          for (var i = 0; i < this.tower; i++) {
            var y = 200 - (i + 1) * stepH, done = i < floor;
            ctx.fillStyle = done ? 'rgba(255,193,7,0.8)' : 'rgba(255,255,255,0.12)';
            roundRect(ctx, LW - 90, y, 60, Math.max(3, stepH - 4), 2); ctx.fill();
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(LW - 96, 200); ctx.lineTo(LW - 96, 44); ctx.moveTo(LW - 24, 200); ctx.lineTo(LW - 24, 44); ctx.stroke();
          ctx.fillStyle = '#FFC107'; ctx.font = '900 20px Poppins, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', LW - 60, 36);
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.font = '700 16px Poppins, sans-serif'; ctx.textAlign = 'left';
          ctx.fillText('LANTAI ' + floor + ' / ' + this.tower, 24, 40);
          ctx.restore();

          // Landasan awal
          var pad = G.pad;
          ctx.save();
          ctx.translate((pad.left + pad.right) / 2, pad.y);
          if (pad.falling) ctx.globalAlpha = Math.max(0, 1 - (pad.y - FLOOR_Y) / 300);
          ctx.fillStyle = '#475569'; roundRect(ctx, -(pad.right - pad.left) / 2, 0, pad.right - pad.left, 26, 6); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '700 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('MULAI', 0, 18);
          ctx.restore();

          // Kotak jawaban + huruf
          var anim = G.labelAnim, p = anim ? Math.min(1, (now - anim.start) / anim.dur) : 1;
          var self = this;
          G.tiles.forEach(function (t, i) {
            ctx.save();
            ctx.translate(t.cx, t.y);
            if (t.falling) { ctx.rotate(t.rot * (i % 2 ? 1 : -1)); ctx.globalAlpha = Math.max(0, 1 - (t.y - FLOOR_Y) / 400); }
            var w = t.right - t.left;
            if (t.glow) { ctx.shadowColor = '#4ADE80'; ctx.shadowBlur = 30; }
            ctx.fillStyle = t.glow ? '#16A34A' : '#FFFFFF'; roundRect(ctx, -w / 2, 0, w, 30, 8); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = t.glow ? '#4ADE80' : '#FFC107'; roundRect(ctx, -w / 2, 0, w, 8, 4); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(-w / 2 + 6, 30, w - 12, 60);
            ctx.restore();
          });
          // Huruf melayang di atas kotak; saat bertukar, huruf terbang ke kotak barunya
          G.labels.forEach(function (letter, i) {
            var t = G.tiles[i], x = t.cx;
            if (anim && p < 1) {
              var fromIdx = anim.from.indexOf(letter), fromX = G.tiles[fromIdx].cx;
              var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
              x = fromX + (t.cx - fromX) * e;
            }
            var y = t.y - 108 - (anim && p < 1 ? Math.sin(p * Math.PI) * 40 : 0);
            ctx.save();
            if (t.falling) ctx.globalAlpha = Math.max(0, 1 - (t.y - FLOOR_Y) / 200);
            ctx.fillStyle = self.reveal && letter === self.reveal.correct ? '#16A34A' : '#FFC107';
            var r = Math.max(22, 11 / G.scale);
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1A237E'; ctx.font = '900 ' + Math.round(r * 1.1) + 'px Poppins, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(letter, x, y + 1);
            ctx.restore();
          });

          // Pemain dan bot (pemain digambar terakhir supaya di depan)
          G.avatars.filter(function (a) { return !a.isMe; }).concat(G.avatars.filter(function (a) { return a.isMe; })).forEach(function (a) {
            if (a.dead) return;
            drawAvatar(ctx, a, now, G.scale);
            var say = G.says[a.id];
            if (say && now < say.until) drawBubble(ctx, a, say.text);
          });
          G.sparkles.forEach(function (s) {
            ctx.fillStyle = 'rgba(255,193,7,' + s.life + ')';
            ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
          });
        }
      };
    };

    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }

    // Balon kata obrolan di atas tokoh (satu baris, dipotong jika terlalu panjang)
    function drawBubble(ctx, a, text) {
      ctx.save();
      ctx.font = '700 15px Inter, sans-serif';
      var t = text;
      if (ctx.measureText(t).width > 220) { while (t.length > 1 && ctx.measureText(t + '…').width > 220) t = t.slice(0, -1); t += '…'; }
      var w = ctx.measureText(t).width + 20, h = 28, x = Math.max(4, Math.min(LW - w - 4, a.x - w / 2)), y = a.y - PLAYER_H - 70;
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      roundRect(ctx, x, y, w, h, 10); ctx.fill();
      ctx.beginPath(); ctx.moveTo(a.x - 6, y + h); ctx.lineTo(a.x + 6, y + h); ctx.lineTo(a.x, y + h + 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#121858'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(t, x + 10, y + h / 2 + 1);
      ctx.restore();
    }

    // Tokoh sederhana: badan bulat berwarna, mata menghadap arah jalan, nama di atas
    function drawAvatar(ctx, a, now, scale) {
      var bob = a.onGround && !reduceMotion ? Math.sin(now / 120 + a.x) * 1.5 : 0;
      var x = a.x, y = a.y + bob;
      ctx.save();
      ctx.globalAlpha = a.isMe ? 1 : 0.92;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(x, a.y + 2, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = a.color;
      roundRect(ctx, x - PLAYER_W / 2, y - PLAYER_H, PLAYER_W, PLAYER_H, 13); ctx.fill();
      if (a.isMe) { ctx.lineWidth = 3; ctx.strokeStyle = '#FFC107'; ctx.stroke(); }
      ctx.fillStyle = '#1A237E';
      ctx.beginPath(); ctx.arc(x - 5 + a.face * 4, y - PLAYER_H + 15, 3, 0, Math.PI * 2); ctx.arc(x + 5 + a.face * 4, y - PLAYER_H + 15, 3, 0, Math.PI * 2); ctx.fill();
      // Di layar kecil nama bot disembunyikan supaya tidak bertumpuk; nama "Kamu" tetap terbaca
      var small = scale < 0.6;
      ctx.font = (a.isMe ? '800 ' + Math.round(Math.max(15, 10 / scale)) + 'px' : '600 12px') + ' Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = a.isMe ? '#FFC107' : 'rgba(255,255,255,0.75)';
      if (a.isMe || !small) ctx.fillText(a.name, x, y - PLAYER_H - 8);
      if (a.isMe) { ctx.beginPath(); ctx.moveTo(x - 6, y - PLAYER_H - 28); ctx.lineTo(x + 6, y - PLAYER_H - 28); ctx.lineTo(x, y - PLAYER_H - 21); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  })();
  </script>
  `;
};
