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

export const MenaraPantauGame = ({ title, roomCode, uji }: { title: string; roomCode?: string; uji?: { projectId: number } }) => {
  const config = JSON.stringify({
    title, roomCode: roomCode ?? null, uji: uji ?? null, botNames: BOT_NAMES,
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
          <p class="text-[10px] md:text-xs font-medium text-white/70 uppercase tracking-widest truncate" x-text="gameTitle()">${escapeHtml(title)}</p>
        </div>
      </div>
      <div class="flex items-center gap-3 md:gap-5 shrink-0">
        <div x-show="phase !== 'lobby'" class="text-right">
          <div class="text-[9px] md:text-[10px] font-bold uppercase tracking-widest text-white/60">Lantai</div>
          <div class="text-base md:text-lg font-black text-highlight tabular-nums leading-none" x-text="me.floor + '/' + tower"></div>
        </div>
        <div x-show="phase !== 'lobby' && !ujiId()" class="flex gap-0.5 text-base md:text-lg" :aria-label="'Nyawa ' + me.lives">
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
        <p class="mt-1 text-[10px] md:text-[11px] leading-snug text-center text-primary/60">
          <template x-if="question && question.sumber"><span><i class="bi bi-person-check"></i> Tema "<span x-text="question.sumber.paket"></span>" · Disusun oleh <b class="text-primary/80" x-text="question.sumber.penyusun"></b> · Ditinjau oleh <b class="text-primary/80" x-text="question.sumber.peninjau"></b></span></template>
          <template x-if="question && !question.sumber && !ujiId()"><span><i class="bi bi-archive"></i> Soal lama · belum ditinjau Pakar</span></template>
          <template x-if="question && ujiId()"><span><i class="bi bi-clipboard2-check"></i> Soal draf · uji main tim · soal <span x-text="roomIndex + 1"></span></span></template>
        </p>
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
      <!-- Arena 3D digambar oleh public/js/menara-pantau.js (kanvasnya ditaruh di dalam div ini) -->
      <div x-ref="stage" data-menara-stage role="img" aria-label="Lantai Menara Pantau: empat pintu A sampai D"
           @menara-door="choose($event.detail)" @menara-ready="sceneReady = true" @menara-error="sceneError = $event.detail"
           class="relative flex-1 min-w-0 rounded-2xl overflow-hidden ring-1 ring-white/10 bg-primary-dark/40" style="touch-action:manipulation">
        <div x-show="!sceneReady && !sceneError" class="absolute inset-0 flex items-center justify-center text-sm text-white/70"><i class="bi bi-arrow-repeat animate-spin mr-2"></i> Memuat menara…</div>
        <div x-show="sceneError" class="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80"><p><i class="bi bi-door-closed-fill text-highlight text-3xl block mb-2"></i><span x-text="sceneError"></span></p></div>

        <!-- Pesan di tengah arena -->
        <div x-show="banner" x-transition.opacity class="absolute inset-x-0 top-3 z-10 flex justify-center pointer-events-none px-3">
          <div class="px-5 py-2 rounded-full font-black uppercase tracking-widest text-xs md:text-sm shadow-xl text-center"
               :class="bannerTone === 'good' ? 'bg-green-500 text-white' : (bannerTone === 'bad' ? 'bg-red-600 text-white' : 'bg-highlight text-primary')" x-text="banner"></div>
        </div>
        <!-- Kontrol sentuh (HP): joystick untuk berjalan/berlari, tombol Lompat. Digerakkan oleh public/js/menara-pantau.js -->
        <div data-menara-joy x-show="sceneReady && (phase === 'play' || phase === 'countdown') && me.lives > 0 && !myChoice"
             class="menara-touch absolute left-3 bottom-3 z-10 w-24 h-24 rounded-full bg-white/15 border-2 border-white/30 touch-none" aria-label="Joystick untuk berjalan">
          <div data-menara-knob class="absolute left-1/2 top-1/2 w-10 h-10 rounded-full bg-white/80 shadow-lg" style="transform: translate(-50%, -50%)"></div>
        </div>
        <button type="button" data-menara-jump x-show="sceneReady && (phase === 'play' || phase === 'countdown') && me.lives > 0"
                class="menara-touch absolute right-3 bottom-3 z-10 w-16 h-16 rounded-full bg-accent/90 items-center justify-center text-[11px] font-black shadow-lg touch-none">
          <span class="flex flex-col items-center"><i class="bi bi-arrow-up-circle-fill text-xl"></i>Lompat</span>
        </button>
        <div x-show="phase === 'countdown'" class="absolute inset-0 flex items-center justify-center bg-primary-dark/60 pointer-events-none">
          <span class="text-7xl md:text-8xl font-black text-highlight" x-text="countdown"></span>
        </div>

        <!-- Obrolan saat bermain (ruang bersama): pesan baru tampil sebentar; tombol obrolan membuka kolom tulis -->
        <div x-show="mode === 'room' && !chatOpen && inGame()" class="absolute left-2 top-14 z-10 max-w-[80%] space-y-1 pointer-events-none" aria-hidden="true">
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
            <template x-if="!ujiId()"><span class="flex items-center gap-1"><i class="bi bi-heart-fill text-[10px]" :class="p.lives > 0 ? 'text-accent' : 'text-white/30'"></i><span class="tabular-nums text-[10px]" x-text="p.lives"></span></span></template>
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
      <!-- Uji Main Bersama: tandai soal yang janggal -->
      <div x-show="ujiId() && (phase === 'play' || phase === 'reveal')" class="max-w-4xl mx-auto mt-2">
        <div class="flex justify-center">
          <button type="button" @click="tandaiBuka = !tandaiBuka; tandaiNote = ''; if (tandaiBuka) $nextTick(() => $refs.tandaiTeks && $refs.tandaiTeks.focus())"
                  class="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-widest transition-colors"
                  :class="tandaiBuka ? 'bg-highlight text-primary' : 'bg-white/10 hover:bg-white/20 text-white'">
            <i class="bi bi-flag-fill" :class="tandaiBuka ? '' : 'text-highlight'"></i> <span x-text="'Tandai soal ' + (roomIndex + 1)"></span>
          </button>
        </div>
        <form x-show="tandaiBuka" @submit.prevent="kirimTandai()" class="mt-2 flex gap-2 rounded-2xl bg-primary-dark/90 ring-1 ring-white/10 p-2">
          <input x-ref="tandaiTeks" x-model="tandaiTeks" maxlength="300" @keydown.stop class="flex-1 min-w-0 rounded-xl bg-white/10 px-3 py-2 text-sm text-white placeholder-white/40 outline-none focus:ring-2 focus:ring-highlight" placeholder="Apa yang janggal? Mis. pilihan B juga bisa benar">
          <button class="shrink-0 rounded-xl bg-accent hover:bg-accent-hover px-4 text-xs font-black uppercase tracking-widest"><i class="bi bi-send-fill"></i></button>
        </form>
        <p x-show="tandaiNote" class="mt-1 text-center text-[11px] font-bold text-highlight" x-text="tandaiNote"></p>
      </div>
    </div>

    <!-- Lobi: aturan + pilih tema / tingkat soal -->
    <div x-show="phase === 'lobby'" class="absolute inset-0 z-30 flex items-center justify-center p-4 bg-primary-dark/80 overflow-y-auto">
      <div class="w-full max-w-md text-center py-6">
        <div class="mx-auto h-16 w-16 rounded-2xl bg-highlight text-primary flex items-center justify-center text-3xl shadow-xl"><i class="bi bi-door-closed-fill"></i></div>
        <p class="mt-4 text-xs font-black uppercase tracking-widest text-highlight">Menara Pantau</p>
        <h2 class="mt-1 text-2xl font-heading font-black" x-text="pilihan ? pilihan.title : 'Pilih tema soal'">Pilih tema soal</h2>
        <p class="mt-1 text-xs text-white/60 italic">"…Ia menggali lobang tempat memeras anggur dan mendirikan menara jaga di dalam kebun itu." (Matius 21:33)</p>
        <ul class="mt-5 text-left text-sm space-y-2 bg-white/10 rounded-2xl p-4">
          <li class="flex gap-2"><i class="bi bi-door-closed-fill text-highlight"></i><span>Di setiap lantai ada <b>4 pintu: A, B, C, D</b>. Hanya pintu jawaban benar yang menuju tangga ke lantai atas. Tiga pintu lain menuju jurang.</span></li>
          <li class="flex gap-2"><i class="bi bi-person-walking text-highlight"></i><span><b>Jalankan tokohmu</b> ke pijakan berhuruf di depan pintu dan berdiri sebentar di sana sampai lingkarannya penuh. Laptop: <b>WASD/panah</b> berjalan, <b>Shift</b> berlari, <b>Spasi</b> melompat. HP: <b>joystick</b> (dorong penuh untuk berlari) dan tombol <b>Lompat</b>. Bisa juga ketuk pintunya atau tombol A–D.</span></li>
          <li class="flex gap-2"><i class="bi bi-stopwatch text-highlight"></i><span>Kamu punya <b>15 detik</b> untuk memilih. Pilihan pertama <b>dikunci</b> dan tidak bisa diubah.</span></li>
          <li class="flex gap-2"><i class="bi bi-arrow-up-circle text-highlight"></i><span>Saat waktu habis semua pintu terbuka. Benar: naik ke lantai berikutnya. Salah atau tidak memilih: jatuh ke jurang, nyawa berkurang, tetap di lantai yang sama.</span></li>
          <li class="flex gap-2"><i class="bi bi-heart-fill text-accent"></i><span><b>3 nyawa.</b> Yang pertama sampai puncak menara menang.</span></li>
          <li class="flex gap-2"><i class="bi bi-people-fill text-highlight"></i><span>Main sendiri melawan 9 bot, atau buat ruang dan ajak teman (kursi kosong diisi bot).</span></li>
        </ul>
        <div class="mt-5 text-left">
          <p class="text-[10px] font-black uppercase tracking-widest text-white/60 mb-2"><i class="bi bi-collection text-highlight"></i> Pilih tema</p>
          <div x-show="loading" class="text-sm text-white/70"><i class="bi bi-arrow-repeat animate-spin"></i> Memuat tema…</div>
          <p x-show="!loading && !pakets.length" class="text-xs text-white/60">Belum ada tema Quiz yang terbit. Pilih tingkat soal Bank di bawah.</p>
          <div class="space-y-2 max-h-56 overflow-y-auto">
            <template x-for="p in pakets" :key="p.paketId">
              <button type="button" @click="p.total >= minSoal && pick({ paketId: p.paketId, title: p.paket })" :disabled="p.total < minSoal"
                      class="w-full rounded-xl px-3 py-2.5 text-left flex items-center gap-3 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                      :class="pilihan && pilihan.paketId === p.paketId ? 'bg-highlight text-primary' : 'bg-white/10 hover:bg-white/20'">
                <i class="bi bi-journal-richtext text-lg" :class="pilihan && pilihan.paketId === p.paketId ? '' : 'text-highlight'"></i>
                <span class="flex-1 min-w-0">
                  <span class="block font-bold text-sm truncate" x-text="p.paket"></span>
                  <span class="block text-[11px] font-semibold opacity-80" x-text="p.total + ' soal' + (p.total < minSoal ? ' · belum cukup' : '')"></span>
                  <span class="block text-[11px] opacity-70 truncate" x-text="'Disusun oleh ' + p.penyusun + ' · Ditinjau oleh ' + p.peninjau"></span>
                </span>
              </button>
            </template>
          </div>
          <p class="mt-4 text-[10px] font-black uppercase tracking-widest text-white/60 mb-2"><i class="bi bi-shuffle text-highlight"></i> Atau soal acak dari Bank</p>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <template x-for="t in tingkat" :key="t.key">
              <button type="button" @click="pick({ tingkat: t.key, title: 'Soal Bank · ' + t.name })"
                      class="h-10 rounded-xl font-black text-sm transition-colors"
                      :class="pilihan && pilihan.tingkat === t.key ? 'bg-highlight text-primary' : 'bg-white/10 hover:bg-white/20'" x-text="t.name"></button>
            </template>
          </div>
        </div>
        <p x-show="error" x-text="error" class="mt-4 text-sm font-bold text-red-300"></p>
        <button type="button" @click="startGame()" :disabled="starting || !pilihan"
                class="mt-6 w-full bg-accent hover:bg-accent-hover disabled:opacity-60 text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-colors">
          <i class="bi text-xl" :class="starting ? 'bi-arrow-repeat animate-spin' : 'bi-play-fill'"></i> Main Sendiri
        </button>
        <div class="mt-4 rounded-2xl bg-white/10 p-4 text-left">
          <p class="text-xs font-black uppercase tracking-widest text-highlight"><i class="bi bi-people-fill"></i> Main bersama teman</p>
          <p class="mt-1 text-xs text-white/70">Buat ruang, bagikan kodenya, lalu teman bergabung dari HP masing-masing. Maksimal 10 pemain; kursi kosong diisi bot.</p>
          <button type="button" @click="createRoom()" :disabled="starting || !pilihan"
                  class="mt-3 w-full bg-white/15 hover:bg-white/25 disabled:opacity-50 py-3 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-colors">
            <i class="bi bi-door-open-fill text-highlight"></i> Buat Ruang
          </button>
          <form @submit.prevent="joinCode()" class="mt-2 flex gap-2">
            <label for="mp-code" class="sr-only">Kode ruang</label>
            <input id="mp-code" x-model="codeInput" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="KODE RUANG"
                   class="flex-1 min-w-0 rounded-xl bg-white text-primary px-3 py-3 font-black tracking-[0.3em] uppercase placeholder:tracking-widest placeholder:text-slate-400 placeholder:font-bold text-sm">
            <button type="submit" class="shrink-0 bg-accent hover:bg-accent-hover px-4 rounded-xl font-black uppercase tracking-widest text-xs">Gabung</button>
          </form>
        </div>
        <a href="/kota" class="mt-3 inline-block text-xs font-bold uppercase tracking-widest opacity-70 hover:opacity-100">Kembali ke Kota</a>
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
            <p class="text-xs font-black uppercase tracking-widest text-highlight"><i class="bi" :class="ujiId() ? 'bi-clipboard2-check-fill' : 'bi-people-fill'"></i> <span x-text="ujiId() ? 'Uji Main Bersama · khusus tim paket' : 'Ruang Menara Pantau'"></span></p>
            <ul x-show="ujiId()" class="mt-3 text-left text-xs space-y-1.5 bg-white/10 rounded-2xl p-3">
              <li class="flex gap-2"><i class="bi bi-list-ol text-highlight"></i><span>Semua soal draf dimainkan <b>berurutan</b>, pilihan A–D sama dengan di editor. Tanpa bot, dan nyawa tidak berkurang.</span></li>
              <li class="flex gap-2"><i class="bi bi-flag-fill text-highlight"></i><span>Soal terasa janggal? Tekan <b>Tandai soal</b> lalu tulis catatan singkat.</span></li>
              <li class="flex gap-2"><i class="bi bi-clipboard2-data text-highlight"></i><span>Setelah selesai, jawaban dan catatan tim masuk ke <b>Laporan Uji Main</b>. Tidak menambah XP.</span></li>
            </ul>
            <h2 class="mt-1 text-xl font-heading font-black" x-text="room.title"></h2>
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
              <p class="mt-2 text-xs text-white/60" x-text="ujiId() ? 'Anggota tim (Pembuat, rekan, Pakar, Ketua) bisa gabung dengan kode di atas.' : ((room.size - room.members.length) > 0 ? (room.size - room.members.length) + ' kursi kosong akan diisi bot.' : 'Ruang penuh.')"></p>
            </div>
            <div class="mt-3 text-left bg-white/5 rounded-2xl">
              <p class="px-3 pt-3 text-[10px] font-black uppercase tracking-widest text-white/60"><i class="bi bi-chat-dots-fill text-highlight"></i> Obrolan ruang</p>
              ${chatBox("p-3 pt-2", "max-h-36", true)}
            </div>
            <p x-show="error" x-text="error" class="mt-3 text-sm font-bold text-red-300"></p>
            <button x-show="room.you === room.host" type="button" @click="startRoom()" :disabled="starting"
                    class="mt-5 w-full bg-accent hover:bg-accent-hover disabled:opacity-60 text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-colors">
              <i class="bi text-xl" :class="starting ? 'bi-arrow-repeat animate-spin' : 'bi-play-fill'"></i> <span x-text="ujiId() ? 'Mulai Uji Main' : 'Mulai Mendaki'"></span>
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
        <a x-show="ujiId()" :href="'/dashboard/uji-main/' + ujiId()" @click="leaveRoom()" class="mt-6 w-full bg-highlight hover:bg-yellow-400 text-primary py-4 rounded-xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-colors">
          <i class="bi bi-clipboard2-data-fill text-xl"></i> Lihat Laporan Uji Main
        </a>
        <button type="button" @click="restart()" class="mt-3 w-full bg-accent hover:bg-accent-hover text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-colors">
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
    .menara-touch { display: none !important; }
    @media (pointer: coarse) { .menara-touch:not([style*="display: none"]) { display: flex !important; } }
    @media (prefers-reduced-motion: reduce) { .mp-pulse { animation: none; } }
  </style>

  <script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>
  <script type="module" src="/public/js/menara-pantau.js?v=7"></script>
  <script>
  (function () {
    var CONFIG = ${config};
    var LETTERS = ['A', 'B', 'C', 'D'];
    var TOUCH = window.matchMedia('(pointer: coarse)').matches;
    var QUESTION_SECONDS = CONFIG.questionSeconds, MAX_TOWER = CONFIG.maxTower;
    // Urutan animasi setelah waktu habis (detik sejak pintu mulai terbuka); dipakai juga gambar 3D (G.timing):
    // pintu terbuka -> semua berjalan ke antrean pintunya -> masuk satu per satu -> naik tangga atau jatuh ke jurang
    var TIMING = { open: 0.6, walk: 1.4, enter: 2.1, gap: 0.24, step: 0.6, climb: 1.6 };
    var COLORS = ['#FF5722', '#FFFFFF', '#FFC107', '#4ADE80', '#60A5FA', '#F472B6', '#A78BFA', '#2DD4BF', '#FB923C', '#CBD5E1'];
    var REVEAL_SOLO_MS = 6300;

    function post(url, body) {
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
        .then(function (res) { return res.json().then(function (json) { if (!res.ok) throw new Error(json.error || 'Gagal terhubung ke server.'); return json; }); });
    }

    window.menaraPantau = function () {
      // Keadaan yang dibaca gambar 3D (public/js/menara-pantau.js) disimpan di luar Alpine supaya ringan
      var G = {
        raf: 0, avatars: [], me: null, round: null, timerEnd: 0, timing: TIMING,
        revealAt: 0, correct: null, fadeAt: 0, floor: 0, tower: MAX_TOWER, myChoice: '', canPick: false, canMove: false,
        says: {} // balon kata obrolan: id pemain -> { text, until }
      };

      return {
        QUESTION_SECONDS: QUESTION_SECONDS, doors: LETTERS,
        phase: 'lobby', loading: true, starting: false, error: '',
        pakets: [], minSoal: 3, pilihan: null, tower: MAX_TOWER, countdown: 3,
        tingkat: [{ key: 'MUDAH', name: 'Mudah' }, { key: 'SEDANG', name: 'Sedang' }, { key: 'SULIT', name: 'Sulit' }, { key: 'BONUS', name: 'Bonus' }],
        sceneReady: false, sceneError: '',
        sessionId: null, questions: [], qIndex: 0, question: null, timeLeft: QUESTION_SECONDS, myChoice: '',
        banner: '', bannerTone: 'info', reveal: null, result: null,
        me: { floor: 0, lives: 3, correct: 0 }, players: [], standings: [], myRank: 1,
        // Ruang bersama
        mode: CONFIG.roomCode || CONFIG.uji ? 'room' : 'solo', room: null, codeInput: '', copied: false, live: null, pending: null,
        // Uji Main Bersama: nomor soal ronde ini dan formulir catatan 🚩
        roomIndex: 0, tandaiBuka: false, tandaiTeks: '', tandaiNote: '',
        // Obrolan ruang
        chat: [], chatText: '', chatOpen: false, chatUnread: 0, chatNote: '', chatQuick: CONFIG.chatQuick,
        chatMenu: null, hiddenPlayers: [], chatMuted: null,
        reportReasons: Object.keys(CONFIG.reportReasons).map(function (code) { return { code: code, text: CONFIG.reportReasons[code] }; }),

        // Dipanggil otomatis oleh Alpine sekali saja (jangan tambah x-init="init()", nanti sambungan ruang terbuka dua kali)
        init: function () {
          var self = this;
          this.loadHidden();
          this.$refs.stage._menara = G; // dibaca gambar 3D dan uji otomatis; tidak berisi kunci jawaban sebelum waktu habis
          if (this.$refs.stage.dataset.menara === 'ready') this.sceneReady = true;
          if (this.$refs.stage.dataset.menara === 'error') this.sceneError = this.$refs.stage.dataset.menaraError || '';
          window.addEventListener('keydown', function (e) { self.onKey(e); });
          if (CONFIG.uji) {
            this.phase = 'room'; this.loading = false;
            this.connectRoom({ t: 'create', ujiPaketId: CONFIG.uji.projectId });
          } else if (CONFIG.roomCode) {
            this.phase = 'room'; this.loading = false;
            this.connectRoom({ t: 'join', code: CONFIG.roomCode });
          } else fetch('/api/kota/paket?gedung=menara-pantau').then(function (r) { return r.json(); }).then(function (json) {
            if (!json.success) throw new Error(json.error);
            self.pakets = (json.paket && json.paket.quiz) || [];
            self.minSoal = json.minSoal || 3;
          }).catch(function () { self.error = 'Gagal memuat daftar tema. Soal acak dari Bank tetap bisa dipilih.'; })
            .finally(function () { self.loading = false; });
          this.resetFloor(0);
          var loop = function (now) { self.frame(now); G.raf = requestAnimationFrame(loop); };
          G.raf = requestAnimationFrame(loop);
        },

        // Pilihan soal: { paketId, title } (satu tema paket) atau { tingkat, title } (soal acak dari Bank)
        pick: function (p) { this.pilihan = p; this.error = ''; },
        pilihanBody: function () { return this.pilihan.paketId ? { paketId: this.pilihan.paketId } : { tingkat: this.pilihan.tingkat }; },
        gameTitle: function () { return this.room ? this.room.title : (this.pilihan ? this.pilihan.title : CONFIG.title); },

        // Tombol keyboard 1–4 memilih pintu (huruf A dan D dipakai untuk berjalan)
        onKey: function (e) {
          if (this.phase !== 'play') return;
          if (e.target && e.target.closest && e.target.closest('input,textarea')) return; // sedang mengetik obrolan
          var k = String(e.key || '');
          var i = ['1', '2', '3', '4'].indexOf(k);
          if (i === -1) return;
          e.preventDefault();
          this.choose(LETTERS[i]);
        },
        choiceHint: function () {
          if (this.me.lives <= 0) return 'Nyawamu habis. Kamu menonton.';
          if (this.phase === 'countdown') return 'Bersiap… Pilih satu pintu saat soal muncul.';
          if (this.phase === 'reveal') return this.myChoice ? 'Pilihanmu: Pintu ' + this.myChoice : 'Kamu tidak memilih pintu.';
          if (this.myChoice) return 'Pintu ' + this.myChoice + ' terkunci. Pintu dibuka saat waktu habis.';
          return TOUCH ? 'Gerakkan joystick ke pijakan di depan pintu dan diam sebentar, atau ketuk pintunya.'
            : 'Jalan ke pijakan di depan pintu (WASD/panah, Shift lari, Spasi lompat) dan diam sebentar, atau klik pintunya.';
        },

        // Pilih pintu: hanya sekali per soal. Tokoh berjalan ke depan pintu itu.
        choose: function (letter) {
          if (this.phase !== 'play' || this.myChoice || this.me.lives <= 0 || !G.me || LETTERS.indexOf(letter) === -1) return;
          this.myChoice = letter;
          G.me.picked = true; G.me.chosen = letter;
          if (this.mode === 'room') this.sendLive({ t: 'pick', door: letter });
          else {
            // Jawaban langsung dicatat server (pilihan pertama dikunci); hasilnya baru ditampilkan saat waktu habis
            G.round.answer = post('/api/kota/menara/jawab', { sessionId: this.sessionId, questionId: this.question.id, answer: letter });
            G.round.answer.catch(function () {});
          }
        },

        exitUrl: function () { return this.ujiId() ? '/dashboard/uji-main/' + this.ujiId() : '/kota'; },
        ujiId: function () { return (this.room && this.room.uji && this.room.uji.projectId) || (CONFIG.uji && CONFIG.uji.projectId) || null; },
        kirimTandai: function () {
          var teks = (this.tandaiTeks || '').trim();
          if (teks.length < 3) { this.tandaiNote = 'Tulis catatan minimal 3 huruf.'; return; }
          this.sendLive({ t: 'tandai', index: this.roomIndex, catatan: teks });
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
          this.connectRoom(Object.assign({ t: 'create' }, this.pilihanBody()));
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
        // --- Sembunyikan & laporkan (daftar sembunyi disimpan di perangkat, dipakai bersama Logos World) ---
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
            if (this.roomIndex !== m.index) { this.tandaiBuka = false; this.tandaiTeks = ''; this.tandaiNote = ''; }
            this.roomIndex = m.index || 0;
            this.resetFloor(this.me.floor);
            G.round = { questionId: m.question.id };
            G.timerEnd = now + m.seconds * 1000;
            this.timeLeft = Math.ceil(m.seconds);
            this.phase = 'play';
            (m.picked || []).forEach(function (id) { var a = G.avatars.find(function (x) { return x.id === id; }); if (a) a.picked = true; });
            // Sambung ulang setelah memilih: pintu tetap terkunci
            if (m.mine && G.me) { this.myChoice = m.mine; G.me.picked = true; G.me.chosen = m.mine; }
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
          if (m.t === 'tandai-hasil') {
            this.tandaiNote = String(m.text || '');
            if (m.ok) { this.tandaiTeks = ''; this.tandaiBuka = false; }
            return;
          }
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
          post('/api/kota/menara/mulai', this.pilihanBody()).then(function (json) {
            self.sessionId = json.sessionId;
            self.questions = json.questions || [];
            if (!self.questions.length) throw new Error('Tema ini belum punya soal.');
            self.tower = json.tower || Math.min(MAX_TOWER, self.questions.length);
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
          G.revealAt = 0; G.correct = null; G.fadeAt = performance.now();
          var list = (this.players.length ? this.players : [{ id: 'me', isMe: true, color: COLORS[0], floor: 0, lives: 3, name: 'Kamu' }])
            .filter(function (p) { return p.lives > 0 && p.floor === floor; });
          // Pemain sendiri di tengah barisan supaya mudah ditemukan
          var me = list.filter(function (p) { return p.isMe; }), others = list.filter(function (p) { return !p.isMe; });
          var half = Math.floor(others.length / 2);
          list = others.slice(0, half).concat(me, others.slice(half));
          G.avatars = list.map(function (p) {
            return { id: p.id, isMe: p.isMe, bot: self.mode === 'room' ? !!p.bot : !p.isMe, color: p.color, name: p.isMe ? 'Kamu' : p.name,
              picked: false, pickAt: 0, chosen: '', door: '', queue: 0 };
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
          var question = this.question, answer = this.myChoice;
          var answered = G.round.answer || post('/api/kota/menara/jawab', { sessionId: this.sessionId, questionId: question.id, answer: '' });
          answered.then(function (json) {
            return post('/api/kota/menara/bot', { sessionId: self.sessionId, questionId: question.id }).then(function (b) { self.applyReveal(json, answer, b.bots); });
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
            if (a.door) a.queue = queues[a.door]++;
          });
          var mine = G.me && G.me.door;
          return Math.round((mine ? TIMING.enter + TIMING.step + 0.45 : TIMING.open + 0.5) * 1000);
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

        // --- Tiap frame: hitung mundur dan keadaan untuk gambar 3D ---
        frame: function (now) {
          if (this.phase === 'play') {
            var left = Math.max(0, (G.timerEnd - now) / 1000);
            this.timeLeft = Math.ceil(left);
            if (this.mode !== 'room') G.avatars.forEach(function (a) { if (!a.isMe && a.pickAt && now >= a.pickAt) a.picked = true; });
            if (left <= 0) this.endRound();
          }
          G.floor = this.me.floor; G.tower = this.tower; G.myChoice = this.myChoice;
          G.canPick = this.phase === 'play' && !this.myChoice && this.me.lives > 0;
          G.canMove = (this.phase === 'play' || this.phase === 'countdown') && this.me.lives > 0 && !!G.me;
        }
      };
    };
  })();
  </script>
  `;
};
