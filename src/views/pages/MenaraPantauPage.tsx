import { escapeHtml } from "../../utils/html";
import { BOT_NAMES, QUESTION_SECONDS, MAX_TOWER, ROOM_SIZE } from "../../utils/tangga";
import { CHAT_QUICK, CHAT_MAX_LENGTH, REPORT_REASONS } from "../../utils/chat";

// Menara Pantau (dulu Tangga Yakub): mode main Quiz bertingkat.
// Di setiap lantai ada 4 pintu berhuruf A–D. Hanya pintu jawaban benar yang menuju tangga ke lantai atas;
// tiga pintu lain menuju jurang di bawah menara. Pemain punya 15 detik untuk memilih, dan pilihan pertama dikunci.
// Saat waktu habis semua pintu terbuka: pemain berjalan melewati pintunya, lalu naik tangga (benar)
// atau jatuh ke jurang (salah/tidak memilih: nyawa berkurang, tetap di lantai yang sama). 3 nyawa; yang pertama sampai puncak menang.
// Main sendiri melawan 9 bot, atau ruang bersama (halaman /tangga/:kode) yang dijalankan server lewat WebSocket /ws/tangga
// (src/routes/tanggaLive.ts). Alamat lama /tangga dipertahankan supaya tautan yang sudah dibagikan tetap jalan.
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

export const MenaraPantauGame = ({ projectId, title, roomCode }: { projectId: number; title: string; roomCode?: string }) => {
  const config = JSON.stringify({
    projectId, title, roomCode: roomCode ?? null, botNames: BOT_NAMES,
    questionSeconds: QUESTION_SECONDS, maxTower: MAX_TOWER, roomSize: ROOM_SIZE, chatQuick: CHAT_QUICK, reportReasons: REPORT_REASONS,
  }).replace(/</g, "\\u003c");
  return `
  <div x-data="menaraPantau()" class="relative h-full flex flex-col bg-gradient-to-br from-primary to-primary-dark text-white overflow-hidden select-none">

    <!-- Header: judul, lantai, nyawa, waktu -->
    <div class="relative z-20 px-3 md:px-6 pt-3 pb-2 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="shrink-0 h-11 w-11 md:h-12 md:w-12 rounded-xl flex flex-col items-center justify-center shadow-lg transition-colors"
             :class="phase === 'play' && timeLeft <= 5 ? 'bg-red-600 mp-pulse' : 'bg-accent'" :aria-label="'Sisa waktu ' + timeLeft + ' detik'">
          <span class="text-lg font-black leading-none tabular-nums" x-text="phase === 'play' ? timeLeft : '–'"></span>
          <span class="text-[8px] font-bold uppercase tracking-widest opacity-90">dtk</span>
        </div>
        <div class="min-w-0">
          <h1 class="text-xs md:text-sm font-bold uppercase tracking-widest text-highlight truncate"><i class="bi bi-door-closed-fill"></i> Menara Pantau</h1>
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
          <template x-for="l in doors" :key="l">
            <div class="flex items-center gap-2 rounded-lg px-2 py-1 md:py-1.5 text-xs md:text-sm font-semibold border-2 transition-colors"
                 :class="reveal && l === reveal.correct ? 'border-green-500 bg-green-50' : (reveal ? 'border-transparent opacity-50' : (myChoice === l ? 'border-highlight bg-highlight/10' : 'border-transparent bg-primary/5'))">
              <span class="h-6 w-6 shrink-0 rounded-md bg-highlight text-primary flex items-center justify-center font-black text-xs" x-text="l"></span>
              <span class="leading-snug" x-text="question ? question['option' + l] : ''"></span>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Arena: kanvas lantai menara + papan posisi -->
    <div class="relative flex-1 min-h-0 flex gap-3 px-3 md:px-6 py-3">
      <div x-ref="stage" class="relative flex-1 min-w-0 rounded-2xl overflow-hidden ring-1 ring-white/10 bg-primary-dark/40">
        <canvas x-ref="canvas" @pointerdown="tapCanvas($event)" class="absolute inset-0 w-full h-full" :class="phase === 'play' && !myChoice && me.lives > 0 ? 'cursor-pointer' : ''" role="img" aria-label="Lantai Menara Pantau: empat pintu A sampai D"></canvas>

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

    <!-- Tombol pilih pintu (semua layar). Setelah memilih, tombol terkunci. -->
    <div x-show="phase === 'play' || phase === 'reveal' || phase === 'countdown'" class="relative z-20 px-3 md:px-6 pb-3">
      <div class="max-w-4xl mx-auto grid grid-cols-4 gap-2">
        <template x-for="l in doors" :key="l">
          <button type="button" @click="choose(l)" :disabled="phase !== 'play' || !!myChoice || me.lives <= 0" :aria-pressed="myChoice === l" :aria-label="'Pintu ' + l"
                  class="py-3 rounded-xl font-black uppercase tracking-widest text-xs md:text-sm flex items-center justify-center gap-1.5 transition-colors disabled:cursor-not-allowed"
                  :class="myChoice === l ? 'bg-highlight text-primary' : (myChoice || phase !== 'play' || me.lives <= 0 ? 'bg-white/10 text-white/40' : 'bg-accent hover:bg-accent-hover text-white')">
            <i class="bi" :class="myChoice === l ? 'bi-lock-fill' : 'bi-door-closed-fill'"></i><span class="hidden sm:inline">Pintu</span><span x-text="l" class="text-base md:text-sm"></span>
          </button>
        </template>
      </div>
      <p class="mt-1.5 text-center text-[11px] text-white/60" x-text="choiceHint()"></p>
    </div>

    <!-- Lobi: aturan + pilih level -->
    <div x-show="phase === 'lobby'" class="absolute inset-0 z-30 flex items-center justify-center p-4 bg-primary-dark/80 overflow-y-auto">
      <div class="w-full max-w-md text-center py-6">
        <div class="mx-auto h-16 w-16 rounded-2xl bg-highlight text-primary flex items-center justify-center text-3xl shadow-xl"><i class="bi bi-door-closed-fill"></i></div>
        <p class="mt-4 text-xs font-black uppercase tracking-widest text-highlight">Menara Pantau</p>
        <h2 class="mt-1 text-2xl font-heading font-black">${escapeHtml(title)}</h2>
        <p class="mt-1 text-xs text-white/60 italic">"…Ia menggali lobang tempat memeras anggur dan mendirikan menara jaga di dalam kebun itu." (Matius 21:33)</p>
        <ul class="mt-5 text-left text-sm space-y-2 bg-white/10 rounded-2xl p-4">
          <li class="flex gap-2"><i class="bi bi-door-closed-fill text-highlight"></i><span>Di setiap lantai ada <b>4 pintu: A, B, C, D</b>. Hanya pintu jawaban benar yang menuju tangga ke lantai atas. Tiga pintu lain menuju jurang.</span></li>
          <li class="flex gap-2"><i class="bi bi-stopwatch text-highlight"></i><span>Kamu punya <b>15 detik</b> untuk memilih. Pilihan pertama <b>dikunci</b> dan tidak bisa diubah.</span></li>
          <li class="flex gap-2"><i class="bi bi-arrow-up-circle text-highlight"></i><span>Saat waktu habis semua pintu terbuka. Benar: naik ke lantai berikutnya. Salah atau tidak memilih: jatuh ke jurang, nyawa berkurang, tetap di lantai yang sama.</span></li>
          <li class="flex gap-2"><i class="bi bi-heart-fill text-accent"></i><span><b>3 nyawa.</b> Yang pertama sampai puncak menara menang.</span></li>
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
            <label for="mp-code" class="sr-only">Kode ruang</label>
            <input id="mp-code" x-model="codeInput" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="KODE RUANG"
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
            <p class="text-xs font-black uppercase tracking-widest text-highlight"><i class="bi bi-people-fill"></i> Ruang Menara Pantau</p>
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
    @keyframes mpPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
    .mp-pulse { animation: mpPulse 0.8s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) { .mp-pulse { animation: none; } }
  </style>

  <script>
  (function () {
    var CONFIG = ${config};
    var LETTERS = ['A', 'B', 'C', 'D'];
    var QUESTION_SECONDS = CONFIG.questionSeconds, MAX_TOWER = CONFIG.maxTower;
    // Dunia permainan memakai satuan tetap 860 x 560, lalu diperbesar/diperkecil mengikuti ukuran layar
    var LW = 860, LH = 560, FLOOR_Y = 400, DOOR_W = 112, DOOR_H = 196, WAIT_Y = 500;
    var DOOR_X = [190, 350, 510, 670];
    var PLAYER_W = 30, PLAYER_H = 44, WALK_SPEED = 300;
    var COLORS = ['#FF5722', '#FFFFFF', '#FFC107', '#4ADE80', '#60A5FA', '#F472B6', '#A78BFA', '#2DD4BF', '#FB923C', '#CBD5E1'];
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Urutan animasi setelah waktu habis (detik sejak pintu mulai terbuka):
    // pintu terbuka -> semua berjalan ke pintunya -> masuk satu per satu -> naik tangga atau jatuh ke jurang
    var T_OPEN = 0.5, D_WALK = 1.3, T_ENTER = 1.9, T_GAP = 0.18, D_ENTER = 0.35, D_CLIMB = 1.1, D_FALL = 1.1;
    var REVEAL_SOLO_MS = 5400;
    var G_REVEALING = false;

    function doorX(letter) { return DOOR_X[LETTERS.indexOf(letter)]; }
    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
    // Tempat menunggu di depan pintu, berjajar dari kiri ke kanan
    function waitSpot(i, n) { return n <= 1 ? 430 : 110 + i * (640 / (n - 1)); }
    function post(url, body) {
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
        .then(function (res) { return res.json().then(function (json) { if (!res.ok) throw new Error(json.error || 'Gagal terhubung ke server.'); return json; }); });
    }

    window.menaraPantau = function () {
      // Data gambar (diperbarui 60x per detik) disimpan di luar Alpine supaya ringan
      var G = {
        ctx: null, dpr: 1, scale: 1, offX: 0, offY: 0, raf: 0, last: 0,
        avatars: [], me: null, round: null, timerEnd: 0,
        revealAt: 0, correct: null, fadeAt: 0, sparkles: [],
        says: {} // balon kata obrolan: id pemain -> { text, until }
      };

      return {
        QUESTION_SECONDS: QUESTION_SECONDS, doors: LETTERS,
        phase: 'lobby', loading: true, starting: false, error: '',
        levels: [], level: 1, tower: MAX_TOWER, countdown: 3,
        attemptId: null, questions: [], qIndex: 0, question: null, timeLeft: QUESTION_SECONDS, myChoice: '',
        banner: '', bannerTone: 'info', reveal: null, result: null,
        me: { floor: 0, lives: 3, correct: 0 }, players: [], standings: [], myRank: 1,
        // Ruang bersama
        mode: CONFIG.roomCode ? 'room' : 'solo', room: null, codeInput: '', copied: false, live: null, pending: null,
        // Obrolan ruang
        chat: [], chatText: '', chatOpen: false, chatUnread: 0, chatNote: '', chatQuick: CONFIG.chatQuick,
        chatMenu: null, hiddenPlayers: [], chatMuted: null,
        reportReasons: Object.keys(CONFIG.reportReasons).map(function (code) { return { code: code, text: CONFIG.reportReasons[code] }; }),

        // Dipanggil otomatis oleh Alpine sekali saja (jangan tambah x-init="init()", nanti sambungan ruang terbuka dua kali)
        init: function () {
          var self = this;
          this.loadHidden();
          G.ctx = this.$refs.canvas.getContext('2d');
          this.$refs.canvas._menara = G; // dibaca oleh uji otomatis (posisi pemain dan pintu), tidak berisi kunci jawaban sebelum waktu habis
          var resize = function () { self.resize(); };
          new ResizeObserver(resize).observe(this.$refs.stage);
          resize();
          window.addEventListener('keydown', function (e) { self.onKey(e); });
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

        // Tombol keyboard A–D atau 1–4 memilih pintu
        onKey: function (e) {
          if (this.phase !== 'play') return;
          if (e.target && e.target.closest && e.target.closest('input,textarea')) return; // sedang mengetik obrolan
          var k = String(e.key || '').toUpperCase(), i = LETTERS.indexOf(k);
          if (i === -1) i = ['1', '2', '3', '4'].indexOf(k);
          if (i === -1) return;
          e.preventDefault();
          this.choose(LETTERS[i]);
        },
        // Ketuk/klik pintu di kanvas
        tapCanvas: function (e) {
          if (this.phase !== 'play') return;
          var rect = this.$refs.canvas.getBoundingClientRect();
          var x = ((e.clientX - rect.left) * G.dpr - G.offX) / G.scale, y = ((e.clientY - rect.top) * G.dpr - G.offY) / G.scale;
          if (y < FLOOR_Y - DOOR_H - 50 || y > FLOOR_Y + 20) return;
          var i = DOOR_X.findIndex(function (cx) { return Math.abs(x - cx) <= DOOR_W / 2 + 10; });
          if (i !== -1) this.choose(LETTERS[i]);
        },
        choiceHint: function () {
          if (this.me.lives <= 0) return 'Nyawamu habis. Kamu menonton.';
          if (this.phase === 'countdown') return 'Bersiap… Pilih satu pintu saat soal muncul.';
          if (this.phase === 'reveal') return this.myChoice ? 'Pilihanmu: Pintu ' + this.myChoice : 'Kamu tidak memilih pintu.';
          if (this.myChoice) return 'Pintu ' + this.myChoice + ' terkunci. Pintu dibuka saat waktu habis.';
          return 'Ketuk pintu atau tombol A–D. Pilihan pertama tidak bisa diubah.';
        },

        // Pilih pintu: hanya sekali per soal. Tokoh berjalan ke depan pintu itu.
        choose: function (letter) {
          if (this.phase !== 'play' || this.myChoice || this.me.lives <= 0 || !G.me || LETTERS.indexOf(letter) === -1) return;
          this.myChoice = letter;
          G.me.picked = true; G.me.tx = doorX(letter); G.me.ty = FLOOR_Y + 16;
          if (this.mode === 'room') this.sendLive({ t: 'pick', door: letter });
          else {
            // Jawaban langsung dicatat server (pilihan pertama dikunci); hasilnya baru ditampilkan saat waktu habis
            G.round.answer = post('/api/projects/' + CONFIG.projectId + '/levels/' + this.level + '/answer', { attemptId: this.attemptId, questionId: this.question.id, answer: letter });
            G.round.answer.catch(function () {});
          }
        },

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
            navigator.share({ title: 'Menara Pantau', text: 'Ayo main Menara Pantau bersama! Kode ruang: ' + this.room.code, url: url }).catch(function () {});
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
            if (this.inGame()) return this.fail(new Error(m.message));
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
            this.tower = m.tower; this.question = null; this.reveal = null; this.banner = ''; this.myChoice = '';
            this.syncPlayers(m.players);
            this.resetFloor(this.me.floor);
            if (m.resume) { this.phase = 'reveal'; this.banner = 'Menunggu soal berikutnya…'; this.bannerTone = 'info'; return; }
            this.phase = 'countdown'; this.countdown = 3;
            var tick = setInterval(function () { self.countdown--; if (self.countdown <= 0) clearInterval(tick); }, 800);
            return;
          }
          if (m.t === 'round') {
            this.syncPlayers(m.players);
            this.question = m.question; this.reveal = null; this.banner = ''; this.myChoice = '';
            this.resetFloor(this.me.floor);
            G.round = { questionId: m.question.id };
            G.timerEnd = now + m.seconds * 1000;
            this.timeLeft = Math.ceil(m.seconds);
            this.phase = 'play';
            (m.picked || []).forEach(function (id) { var a = G.avatars.find(function (x) { return x.id === id; }); if (a) a.picked = true; });
            // Sambung ulang setelah memilih: pintu tetap terkunci
            if (m.mine && G.me) { this.myChoice = m.mine; G.me.picked = true; G.me.x = G.me.tx = doorX(m.mine); G.me.y = G.me.ty = FLOOR_Y + 16; }
            if (this.me.lives <= 0) { this.banner = 'Nyawamu habis. Kamu menonton.'; this.bannerTone = 'info'; }
            return;
          }
          if (m.t === 'picked') {
            var who = G.avatars.find(function (x) { return x.id === m.id; });
            if (who) who.picked = true;
            if (this.room && m.id === this.room.you && m.door) this.myChoice = m.door;
            return;
          }
          if (m.t === 'reveal') return this.applyRoomReveal(m);
          if (m.t === 'finish') { this.syncPlayers(m.players); this.tower = m.tower; return this.finish(); }
        },

        // Jawaban dari server (ruang bersama): pintu dibuka, lantai dan nyawa semua pemain diperbarui setelah animasi
        applyRoomReveal: function (m) {
          var self = this, byId = {}, picks = {};
          m.players.forEach(function (p) { byId[p.id] = p; picks[p.id] = p.answer || ''; });
          this.phase = 'reveal';
          var mine = this.room && byId[this.room.you];
          var myDoor = mine && mine.answer !== null ? (mine.answer || '') : null;
          var outcomeMs = this.startDoorShow(m.correct, m.explanation, picks);
          this.banner = '';
          setTimeout(function () {
            self.players.forEach(function (p) { var r = byId[p.id]; if (r) { p.floor = r.floor; p.lives = r.lives; p.correct = r.correct; } });
            var meP = self.players.find(function (p) { return p.isMe; });
            if (meP) self.me = { floor: meP.floor, lives: meP.lives, correct: meP.correct };
            self.updateStandings();
            if (myDoor !== null) self.showOutcome(myDoor === m.correct, myDoor);
          }, outcomeMs);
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

        // Lantai baru: pintu tertutup, pemain di lantai ini berdiri berjajar di depan pintu
        resetFloor: function (floor) {
          var self = this;
          G.revealAt = 0; G.correct = null; G.sparkles = []; G.fadeAt = performance.now();
          var list = (this.players.length ? this.players : [{ id: 'me', isMe: true, color: COLORS[0], floor: 0, lives: 3, name: 'Kamu' }])
            .filter(function (p) { return p.lives > 0 && p.floor === floor; });
          // Pemain sendiri di tengah barisan supaya mudah ditemukan
          var me = list.filter(function (p) { return p.isMe; }), others = list.filter(function (p) { return !p.isMe; });
          var half = Math.floor(others.length / 2);
          list = others.slice(0, half).concat(me, others.slice(half));
          G.avatars = list.map(function (p, i) {
            var x = waitSpot(i, list.length);
            return { id: p.id, isMe: p.isMe, bot: self.mode === 'room' ? !!p.bot : !p.isMe, color: p.color, name: p.isMe ? 'Kamu' : p.name.replace(' (bot)', ''),
              x: x, y: WAIT_Y, tx: x, ty: WAIT_Y, face: 1, picked: false, pickAt: 0,
              door: '', queue: 0, from: null };
          });
          G.me = G.avatars.find(function (a) { return a.isMe; }) || null;
        },

        nextRound: function () {
          var self = this;
          if (this.qIndex >= this.questions.length) return this.finish();
          this.question = this.questions[this.qIndex];
          this.reveal = null; this.banner = ''; this.myChoice = '';
          this.resetFloor(this.me.floor);
          this.phase = 'play';
          var now = performance.now();
          G.timerEnd = now + QUESTION_SECONDS * 1000;
          this.timeLeft = QUESTION_SECONDS;
          G.round = { questionId: this.question.id, answer: null };
          // Bot tampak "sudah memilih" pada detik acak; pintunya baru diambil dari server setelah waktu habis
          G.avatars.forEach(function (a) { if (!a.isMe) a.pickAt = now + (2 + Math.random() * (QUESTION_SECONDS - 4)) * 1000; });
        },

        // --- Waktu habis: jawaban pemain sudah dikunci; server memberi jawaban benar dan pintu pilihan bot ---
        endRound: function () {
          var self = this;
          if (this.phase !== 'play') return;
          this.phase = 'reveal';
          if (this.mode === 'room') {
            if (this.me.lives > 0) { this.banner = 'Membuka pintu…'; this.bannerTone = 'info'; }
            return;
          }
          this.banner = 'Membuka pintu…'; this.bannerTone = 'info';
          var base = '/api/projects/' + CONFIG.projectId + '/levels/' + this.level;
          var question = this.question, answer = this.myChoice;
          var answered = G.round.answer || post(base + '/answer', { attemptId: this.attemptId, questionId: question.id, answer: '' });
          answered.then(function (json) {
            return post(base + '/tangga-bots', { attemptId: self.attemptId, questionId: question.id }).then(function (b) { self.applyReveal(json, answer, b.bots); });
          }).catch(function (e) { self.fail(e); });
        },

        applyReveal: function (json, answer, bots) {
          var self = this, correct = json.correctAnswer, picks = { me: answer };
          bots.forEach(function (letter, i) { picks['bot' + i] = letter; });
          var meCorrect = answer !== '' && answer === correct;
          var outcomeMs = this.startDoorShow(correct, json.explanation, picks);
          this.banner = '';
          // Hasil semua pemain: benar naik satu lantai, salah/tidak memilih kehilangan satu nyawa
          this.players.forEach(function (p) {
            if (p.lives <= 0) return;
            if (picks[p.id] && picks[p.id] === correct) { p.floor++; p.correct = (p.correct || 0) + 1; } else p.lives--;
          });
          var meP = this.players[0];
          setTimeout(function () {
            self.me = { floor: meP.floor, lives: meP.lives, correct: meP.correct || 0 };
            self.updateStandings();
            self.showOutcome(meCorrect, answer);
          }, outcomeMs);
          setTimeout(function () {
            self.qIndex++;
            var topReached = self.players.some(function (p) { return p.floor >= self.tower; });
            if (topReached || self.me.lives <= 0 || self.qIndex >= self.questions.length) return self.finish();
            self.nextRound();
          }, REVEAL_SOLO_MS);
        },

        // Pesan hasil untuk pemain sendiri
        showOutcome: function (ok, door) {
          if (ok) { this.banner = this.me.floor >= this.tower ? 'Sampai di puncak menara!' : 'Benar! Naik ke lantai ' + this.me.floor; this.bannerTone = 'good'; }
          else { this.banner = (door ? 'Jatuh ke jurang! ' : 'Tidak memilih pintu! ') + (this.me.lives > 0 ? 'Sisa nyawa ' + this.me.lives : 'Nyawa habis'); this.bannerTone = 'bad'; }
        },

        // Mulai animasi pintu. picks: id pemain -> huruf pintu ('' = tidak memilih).
        // Mengembalikan jeda (ms) sampai hasil pemain sendiri terlihat (masuk pintu lalu mulai naik/jatuh).
        startDoorShow: function (correct, explanation, picks) {
          var now = performance.now();
          this.reveal = { correct: correct, explanation: explanation };
          G.correct = correct; G.revealAt = now;
          var queues = { A: 0, B: 0, C: 0, D: 0 };
          // Pemain sendiri masuk lebih dulu di antrean pintunya
          G.avatars.slice().sort(function (a, b) { return (b.isMe ? 1 : 0) - (a.isMe ? 1 : 0); }).forEach(function (a) {
            a.door = picks[a.id] || '';
            a.from = { x: a.x, y: a.y };
            if (a.door) a.queue = queues[a.door]++;
          });
          var x = doorX(correct);
          for (var s = 0; s < 22; s++) G.sparkles.push({ x: x + (Math.random() - 0.5) * DOOR_W, y: FLOOR_Y - Math.random() * DOOR_H, vy: -60 - Math.random() * 100, life: 1 + Math.random() * 0.6, delay: T_OPEN });
          var mine = G.me && G.me.door;
          return Math.round((mine ? T_ENTER + D_ENTER + 0.35 : T_OPEN + 0.4) * 1000);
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
              ? (others.length ? 'Juara bersama ' + others.join(', ') + '. Luar biasa!' : 'Juara Menara Pantau. Luar biasa!')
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

        // --- Gerak dan gambar tiap frame ---
        frame: function (now) {
          var dt = Math.min(0.033, (now - G.last) / 1000); G.last = now;
          if (this.phase === 'play') {
            var left = Math.max(0, (G.timerEnd - now) / 1000);
            this.timeLeft = Math.ceil(left);
            if (this.mode !== 'room') G.avatars.forEach(function (a) { if (!a.isMe && a.pickAt && now >= a.pickAt) a.picked = true; });
            if (left <= 0) this.endRound();
          }
          this.step(dt);
          this.draw(now);
        },

        // Sebelum pintu dibuka: tokoh berjalan menuju tujuannya (pemain sendiri ke depan pintu pilihannya)
        step: function (dt) {
          if (G.revealAt) return;
          G.avatars.forEach(function (a) {
            var dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
            if (d < 1) { a.x = a.tx; a.y = a.ty; a.moving = false; return; }
            var k = Math.min(1, WALK_SPEED * dt / d);
            a.x += dx * k; a.y += dy * k; a.moving = true;
            if (Math.abs(dx) > 1) a.face = dx > 0 ? 1 : -1;
          });
        },

        // Posisi tokoh pada waktu t (detik sejak pintu dibuka). inside = sedang di dalam lubang pintu (digambar terpotong bingkai pintu)
        pose: function (a, t) {
          var p = { x: a.x, y: a.y, s: 1, alpha: 1, rot: 0, inside: false, moving: !!a.moving, face: a.face };
          if (!G.revealAt || !a.door) return p;
          var dx = doorX(a.door), stepX = dx + (a.queue % 3 - 1) * 18, stepY = FLOOR_Y + 16 + Math.min(a.queue, 4) * 6;
          if (t < T_OPEN) { p.x = a.from.x; p.y = a.from.y; return p; }
          var w = clamp01((t - T_OPEN) / D_WALK), e = ease(w);
          p.x = a.from.x + (stepX - a.from.x) * e; p.y = a.from.y + (stepY - a.from.y) * e;
          p.moving = w > 0 && w < 1; if (p.moving && Math.abs(stepX - a.from.x) > 2) p.face = stepX > a.from.x ? 1 : -1;
          var te = T_ENTER + a.queue * T_GAP;
          if (t < te) return p;
          var u = clamp01((t - te) / D_ENTER);
          p.x = stepX + (dx - stepX) * u; p.y = stepY + (FLOOR_Y - stepY) * u; p.s = 1 - 0.2 * u; p.moving = u < 1; p.inside = u > 0.4;
          if (u < 1) return p;
          var tt = t - te - D_ENTER;
          if (a.door === G.correct) {
            // Naik tangga di balik pintu: bergerak ke kanan atas sambil mengecil, lalu menghilang
            var c = clamp01(tt / D_CLIMB);
            p.x = dx - 4 + 30 * c; p.y = FLOOR_Y - (DOOR_H - 70) * c - Math.abs(Math.sin(c * Math.PI * 5)) * 5;
            p.s = 0.8 - 0.3 * c; p.face = 1; p.moving = c < 1; p.alpha = c < 0.75 ? 1 : 1 - (c - 0.75) / 0.25;
          } else {
            // Jurang: tokoh goyah sebentar di tepi, lalu jatuh berputar dan mengecil menuju dasar jurang (tengah lingkaran)
            var f = clamp01(tt / D_FALL);
            if (f < 0.2) { p.rot = Math.sin(f * 60) * 0.12; p.s = 0.8; }
            else {
              var g = (f - 0.2) / 0.8;
              p.y = FLOOR_Y - 18 * g; p.s = 0.8 * (1 - 0.92 * g * g); p.rot = g * 5 * (a.queue % 2 ? 1 : -1);
            }
            p.moving = false; p.alpha = f < 0.85 ? 1 : 1 - (f - 0.85) / 0.15;
          }
          return p;
        },

        draw: function (now) {
          var ctx = G.ctx, cv = this.$refs.canvas, self = this;
          if (!ctx) return;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = '#121858'; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.setTransform(G.scale, 0, 0, G.scale, G.offX, G.offY);
          var floor = this.me.floor, t = G.revealAt ? (now - G.revealAt) / 1000 : 0;
          var open = G.revealAt ? ease(clamp01(t / T_OPEN)) : 0;

          // Dinding batu menara
          var wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
          wall.addColorStop(0, '#121858'); wall.addColorStop(1, '#1A237E');
          ctx.fillStyle = wall; ctx.fillRect(0, 0, LW, FLOOR_Y);
          ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
          for (var row = 0; row * 34 < FLOOR_Y; row++) {
            var by = FLOOR_Y - row * 34;
            ctx.beginPath(); ctx.moveTo(0, by); ctx.lineTo(LW, by); ctx.stroke();
            for (var bx = (row % 2) * 40; bx < LW; bx += 80) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 34); ctx.stroke(); }
          }
          // Jendela celah di antara pintu, memperlihatkan langit
          [270, 430, 590].forEach(function (wx) {
            ctx.fillStyle = 'rgba(255,193,7,' + (0.12 + Math.min(floor, 10) * 0.02) + ')';
            roundRect(ctx, wx - 7, 70, 14, 60, 7); ctx.fill();
          });
          // Lantai depan
          var ground = ctx.createLinearGradient(0, FLOOR_Y, 0, LH);
          ground.addColorStop(0, '#475569'); ground.addColorStop(1, '#121858');
          ctx.fillStyle = ground; ctx.fillRect(0, FLOOR_Y, LW, LH - FLOOR_Y);
          ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, FLOOR_Y, LW, 3);

          // Penanda lantai: tulisan kiri atas dan menara kecil di kanan atas (lantai yang sudah dilewati berwarna emas)
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '700 16px Poppins, sans-serif'; ctx.textAlign = 'left';
          ctx.fillText('LANTAI ' + floor + ' / ' + this.tower, 24, 40);
          var stepH = 130 / this.tower;
          for (var i = 0; i < this.tower; i++) {
            ctx.fillStyle = i < floor ? 'rgba(255,193,7,0.85)' : 'rgba(255,255,255,0.12)';
            roundRect(ctx, LW - 70, 180 - (i + 1) * stepH, 40, Math.max(3, stepH - 3), 2); ctx.fill();
          }
          ctx.fillStyle = '#FFC107'; ctx.font = '900 20px Poppins, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', LW - 50, 40);
          ctx.restore();

          // Empat pintu
          LETTERS.forEach(function (letter, i) { drawDoor(ctx, letter, DOOR_X[i], open, G.correct, self.myChoice === letter, G.scale); });

          // Tokoh: yang di dalam lubang pintu digambar terpotong bingkai pintu, sisanya di depan
          G_REVEALING = !!G.revealAt; // nama bot disembunyikan saat berjalan ke pintu supaya tidak bertumpuk
          var poses = G.avatars.map(function (a) { return { a: a, p: self.pose(a, t) }; });
          poses.filter(function (o) { return o.p.inside; }).forEach(function (o) {
            ctx.save(); archPath(ctx, doorX(o.a.door), FLOOR_Y - DOOR_H, DOOR_W, DOOR_H); ctx.clip();
            drawAvatar(ctx, o.a, o.p, now, G.scale, false);
            ctx.restore();
          });
          poses.filter(function (o) { return !o.p.inside; })
            .sort(function (x, y) { return (x.a.isMe ? 1 : 0) - (y.a.isMe ? 1 : 0) || x.p.y - y.p.y; })
            .forEach(function (o) {
              drawAvatar(ctx, o.a, o.p, now, G.scale, !G.revealAt && o.a.picked && !o.a.isMe);
              var say = G.says[o.a.id];
              if (say && now < say.until) drawBubble(ctx, o.p, say.text);
            });

          // Kilau emas di pintu yang benar
          G.sparkles.forEach(function (s) {
            if (t < s.delay) return;
            var life = s.life - (t - s.delay) * 0.8;
            if (life <= 0) return;
            ctx.fillStyle = 'rgba(255,193,7,' + Math.min(1, life) + ')';
            ctx.beginPath(); ctx.arc(s.x, s.y + s.vy * (t - s.delay), 3, 0, Math.PI * 2); ctx.fill();
          });

          // Lantai baru muncul perlahan
          var fade = 1 - (now - G.fadeAt) / 450;
          if (fade > 0 && !reduceMotion) { ctx.fillStyle = 'rgba(18,24,88,' + fade + ')'; ctx.fillRect(0, 0, LW, LH); }
        }
      };
    };

    // Lubang pintu: persegi dengan atap lengkung
    function archPath(ctx, cx, top, w, h) {
      var r = w / 2;
      ctx.beginPath();
      ctx.moveTo(cx - r, top + h); ctx.lineTo(cx - r, top + r);
      ctx.arc(cx, top + r, r, Math.PI, 0);
      ctx.lineTo(cx + r, top + h); ctx.closePath();
    }

    // Satu pintu (correct = huruf pintu benar setelah waktu habis, atau null): isi di baliknya (tangga emas atau jurang gelap), daun pintu yang membuka, bingkai batu, dan huruf
    function drawDoor(ctx, letter, cx, open, correct, mine, scale) {
      var top = FLOOR_Y - DOOR_H, left = cx - DOOR_W / 2, r = DOOR_W / 2;
      var revealed = !!correct, good = revealed && letter === correct;
      ctx.save();
      archPath(ctx, cx, top, DOOR_W, DOOR_H); ctx.clip();
      if (open > 0) {
        if (good) {
          var light = ctx.createLinearGradient(0, top, 0, FLOOR_Y);
          light.addColorStop(0, '#FFFFFF'); light.addColorStop(1, '#FFC107');
          ctx.fillStyle = light; ctx.fillRect(left, top, DOOR_W, DOOR_H);
          // Anak tangga naik ke kanan atas
          for (var s = 0; s < 8; s++) {
            var sy = FLOOR_Y - (s + 1) * 18, sx = left + 8 + s * 9;
            ctx.fillStyle = s % 2 ? '#FB923C' : '#FF5722';
            ctx.fillRect(sx, sy, DOOR_W - 16 - s * 9, 18);
            ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(sx, sy, DOOR_W - 16 - s * 9, 3);
          }
        } else {
          // Jurang: gelap, dengan lingkaran samar yang makin kecil ke bawah (kesan dalam)
          var dark = ctx.createLinearGradient(0, top, 0, FLOOR_Y);
          dark.addColorStop(0, '#60A5FA'); dark.addColorStop(0.35, '#1A237E'); dark.addColorStop(1, '#000000');
          ctx.fillStyle = dark; ctx.fillRect(left, top, DOOR_W, DOOR_H);
          ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
          for (var k = 1; k <= 4; k++) { ctx.beginPath(); ctx.ellipse(cx, FLOOR_Y - 18, DOOR_W * 0.5 / k, 10 / k, 0, 0, Math.PI * 2); ctx.stroke(); }
          // Tepi lantai yang patah
          ctx.fillStyle = '#475569';
          ctx.beginPath(); ctx.moveTo(left, FLOOR_Y); ctx.lineTo(left, FLOOR_Y - 8); ctx.lineTo(left + 18, FLOOR_Y - 4); ctx.lineTo(left + 26, FLOOR_Y);
          ctx.moveTo(left + DOOR_W, FLOOR_Y); ctx.lineTo(left + DOOR_W, FLOOR_Y - 10); ctx.lineTo(left + DOOR_W - 20, FLOOR_Y - 3); ctx.lineTo(left + DOOR_W - 30, FLOOR_Y); ctx.fill();
        }
      }
      // Daun pintu (dua bilah kayu) yang bergeser ke samping saat dibuka
      if (open < 1) {
        var half = (DOOR_W / 2) * (1 - open);
        ctx.fillStyle = '#E64A19';
        ctx.fillRect(left, top, half, DOOR_H); ctx.fillRect(left + DOOR_W - half, top, half, DOOR_H);
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2;
        for (var px = 14; px < DOOR_W / 2; px += 14) {
          if (px < half) { ctx.beginPath(); ctx.moveTo(left + px, top); ctx.lineTo(left + px, FLOOR_Y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(left + DOOR_W - px, top); ctx.lineTo(left + DOOR_W - px, FLOOR_Y); ctx.stroke(); }
        }
        ctx.fillStyle = '#FFC107';
        if (half > 8) { ctx.beginPath(); ctx.arc(left + half - 8, top + DOOR_H * 0.58, 4, 0, Math.PI * 2); ctx.arc(left + DOOR_W - half + 8, top + DOOR_H * 0.58, 4, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
      // Bingkai batu
      ctx.save();
      archPath(ctx, cx, top, DOOR_W, DOOR_H);
      if (mine && !revealed) { ctx.shadowColor = '#FFC107'; ctx.shadowBlur = 26; }
      ctx.lineWidth = 10; ctx.strokeStyle = good ? '#4ADE80' : (mine ? '#FFC107' : '#CBD5E1'); ctx.stroke();
      ctx.restore();
      // Huruf pintu
      var by = top - 30, rad = Math.max(22, 11 / scale);
      ctx.save();
      if (revealed && !good) ctx.globalAlpha = 0.55;
      ctx.fillStyle = good ? '#16A34A' : (revealed ? '#475569' : '#FFC107');
      ctx.beginPath(); ctx.arc(cx, by, rad, 0, Math.PI * 2); ctx.fill();
      if (mine) { ctx.lineWidth = 4; ctx.strokeStyle = '#FFFFFF'; ctx.stroke(); }
      ctx.fillStyle = good ? '#FFFFFF' : '#1A237E'; ctx.font = '900 ' + Math.round(rad * 1.1) + 'px Poppins, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(letter, cx, by + 1);
      ctx.restore();
    }

    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }

    // Balon kata obrolan di atas tokoh (satu baris, dipotong jika terlalu panjang)
    function drawBubble(ctx, p, text) {
      ctx.save();
      ctx.font = '700 15px Inter, sans-serif';
      var t = text;
      if (ctx.measureText(t).width > 220) { while (t.length > 1 && ctx.measureText(t + '…').width > 220) t = t.slice(0, -1); t += '…'; }
      var w = ctx.measureText(t).width + 20, h = 28, x = Math.max(4, Math.min(LW - w - 4, p.x - w / 2)), y = p.y - PLAYER_H - 70;
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      roundRect(ctx, x, y, w, h, 10); ctx.fill();
      ctx.beginPath(); ctx.moveTo(p.x - 6, y + h); ctx.lineTo(p.x + 6, y + h); ctx.lineTo(p.x, y + h + 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#121858'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(t, x + 10, y + h / 2 + 1);
      ctx.restore();
    }

    // Tokoh sederhana: badan bulat berwarna, mata menghadap arah jalan, nama di atas.
    // p = posisi/ukuran saat ini (lihat pose); picked = tanda centang "sudah memilih" untuk pemain lain
    function drawAvatar(ctx, a, p, now, scale, picked) {
      if (p.alpha <= 0) return;
      var bob = p.moving && !reduceMotion ? -Math.abs(Math.sin(now / 90 + a.x)) * 4 : 0;
      ctx.save();
      ctx.globalAlpha = p.alpha * (a.isMe ? 1 : 0.92);
      ctx.translate(p.x, p.y);
      ctx.scale(p.s, p.s);
      ctx.rotate(p.rot);
      if (!p.inside) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = a.color;
      roundRect(ctx, -PLAYER_W / 2, bob - PLAYER_H, PLAYER_W, PLAYER_H, 13); ctx.fill();
      if (a.isMe) { ctx.lineWidth = 3; ctx.strokeStyle = '#FFC107'; ctx.stroke(); }
      ctx.fillStyle = '#1A237E';
      ctx.beginPath(); ctx.arc(-5 + p.face * 4, bob - PLAYER_H + 15, 3, 0, Math.PI * 2); ctx.arc(5 + p.face * 4, bob - PLAYER_H + 15, 3, 0, Math.PI * 2); ctx.fill();
      if (p.s >= 0.99 && (a.isMe || !G_REVEALING)) {
        // Di layar kecil nama bot disembunyikan supaya tidak bertumpuk; nama "Kamu" tetap terbaca
        var small = scale < 0.6;
        ctx.font = (a.isMe ? '800 ' + Math.round(Math.max(15, 10 / scale)) + 'px' : '600 12px') + ' Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = a.isMe ? '#FFC107' : 'rgba(255,255,255,0.75)';
        if (a.isMe || !small) ctx.fillText(a.name, 0, bob - PLAYER_H - 8);
        if (a.isMe) { ctx.beginPath(); ctx.moveTo(-6, bob - PLAYER_H - 28); ctx.lineTo(6, bob - PLAYER_H - 28); ctx.lineTo(0, bob - PLAYER_H - 21); ctx.closePath(); ctx.fill(); }
      }
      if (picked) {
        ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.arc(PLAYER_W / 2, bob - PLAYER_H, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.beginPath();
        ctx.moveTo(PLAYER_W / 2 - 4, bob - PLAYER_H); ctx.lineTo(PLAYER_W / 2 - 1, bob - PLAYER_H + 3); ctx.lineTo(PLAYER_W / 2 + 4, bob - PLAYER_H - 3); ctx.stroke();
      }
      ctx.restore();
    }
  })();
  </script>
  `;
};
