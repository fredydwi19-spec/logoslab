import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { eq } from "drizzle-orm";
import { db } from "../db/db";
import { users } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { cleanChat, chatAllowed, chatUserKey, cleanReason, newMessageId, CHAT_HISTORY } from "../utils/chat";
import { canReport, saveChatReport } from "../utils/chatReport";
import { getMute, onMuteChange } from "../utils/chatMute";
import {
  BOT_NAMES, planBots, roomCode, isRoomCode, scoreRound, gameOver, isDoor,
  QUESTION_SECONDS, MAX_TOWER, ROOM_SIZE, START_LIVES,
} from "../utils/tangga";
import { readPilihan, soalUntukPilihan, type PilihanQuiz } from "../utils/kotaQuiz";
import { MENARA_MAX_SOAL } from "./menaraPantau";
import { catatJawaban } from "../services/jawabanSoalService";
import { aksesUji, buatSesi, catatJawabanUji, selesaiSesi, simpanCatatanUji, soalUji, undangTimUji } from "../services/ujiMainService";
import { bacaCatatan, soalPublik } from "../utils/ujiMain";

// Menara Pantau bersama: ruang main lewat WebSocket /ws/tangga (alamat lama dipertahankan supaya tautan tetap jalan).
// Server menjadi wasit: mengirim soal, mencatat pintu pilihan tiap pemain (pilihan pertama dikunci, tidak bisa diganti),
// lalu saat waktu habis menentukan siapa yang naik dan siapa yang jatuh. Kunci jawaban dan pintu pilihan pemain lain
// tidak pernah dikirim sebelum ronde selesai.
// Soal dari Bank Soal Quiz: satu Paket Soal terbit atau satu tingkat soal Bank (dipilih tuan rumah saat membuat ruang).
// Semua data ruang hanya di memori server (hilang saat restart). Skor tidak disimpan dan tidak menambah XP.

const MAX_ROOMS = 200;
const ANSWER_GRACE_MS = 300;      // tunggu pilihan yang dikirim tepat di detik terakhir
const REVEAL_MS = 6500;           // lama animasi pintu (berjalan, masuk, naik/jatuh) sebelum ronde berikutnya
const COUNTDOWN_MS = 2600;
const ROOM_MAX_AGE_MS = 3 * 60 * 60 * 1000;

type Socket = { id: string; send: (data: string) => unknown; close: (code?: number, reason?: string) => unknown };
type Seat = {
  id: string; name: string; bot: boolean; userId: number | null; socket: Socket | null;
  floor: number; lives: number; correct: number; answer?: string;
  answerAt?: number;         // uji main: kapan pintu dipilih (untuk lama menjawab)
  tandaiAt?: number;         // uji main: jeda catatan 🚩
  pickedShown?: boolean;     // bot: tanda "sudah memilih" sudah dikirim
  chatTimes?: number[];
};
type RoomQuestion = { id: number; publicQuestion: Record<string, unknown>; correct: string; explanation: string };
type RoomChat = { m: string; id: string; name: string; u: string; text: string; userId: number; reportedBy: number[] };
const publicChat = (c: RoomChat) => ({ m: c.m, id: c.id, name: c.name, u: c.u, text: c.text });
type Room = {
  code: string; pilihan: PilihanQuiz; title: string; hostUserId: number;
  state: "lobby" | "playing";
  members: Seat[];           // manusia di ruang
  seats: Seat[];             // pemain saat permainan berjalan (manusia + bot)
  questions: RoomQuestion[]; qIndex: number; tower: number;
  roundOpen: boolean; roundEndsAt: number;
  timers: ReturnType<typeof setTimeout>[];
  createdAt: number;
  // obrolan ruang (pesan terakhir); m = id pesan, u = kode pemain untuk fitur sembunyikan; userId & reportedBy hanya di server
  chat: RoomChat[];
  // Uji Main Bersama (Studio Paket tahap 3): ruang khusus tim untuk paket Quiz draf. Tanpa bot, nyawa tidak berkurang,
  // semua soal dimainkan berurutan; jawaban dan catatan 🚩 disimpan ke uji_main_* untuk laporan.
  uji: { projectId: number; sesiId: number | null } | null;
  roundStartedAt: number;
};

const rooms = new Map<string, Room>();
const socketRoom = new Map<string, { room: Room; seat: Seat }>();
const lastCreateAt = new Map<number, number>();

export function tanggaRoomTitle(code: string): string | null {
  return rooms.get(code)?.title ?? null;
}

const send = (seat: Seat, message: object) => { seat.socket?.send(JSON.stringify(message)); };
const broadcast = (room: Room, message: object) => {
  const text = JSON.stringify(message);
  room.members.forEach((m) => m.socket?.send(text));
};
const clamp = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, typeof v === "number" && Number.isFinite(v) ? v : 0));

function roomMessage(room: Room, you: Seat) {
  const host = room.members.find((m) => m.userId === room.hostUserId);
  return {
    t: "room", code: room.code, title: room.title, state: room.state,
    you: you.id, host: host?.id ?? null, size: ROOM_SIZE, uji: room.uji ? { projectId: room.uji.projectId } : null,
    members: room.members.map((m) => ({ id: m.id, name: m.name, online: !!m.socket })),
  };
}
function sendRoom(room: Room) { room.members.forEach((m) => send(m, roomMessage(room, m))); }

function playersMessage(room: Room) {
  return room.seats.map((s) => ({ id: s.id, name: s.name, bot: s.bot, floor: s.floor, lives: s.lives, correct: s.correct }));
}

function clearTimers(room: Room) {
  room.timers.forEach(clearTimeout); room.timers = [];
}
// Siapa saja yang sudah memilih pintu (tanpa huruf pintunya)
const pickedIds = (room: Room) => room.seats.filter((s) => s.bot ? s.pickedShown : s.answer !== undefined).map((s) => s.id);
function later(room: Room, ms: number, fn: () => void) { room.timers.push(setTimeout(fn, ms)); }

function closeRoom(room: Room) {
  clearTimers(room);
  rooms.delete(room.code);
}

// Ruang tanpa pemain yang tersambung ditutup; tuan rumah pindah ke anggota berikutnya
function tidyRoom(room: Room) {
  if (room.state === "lobby") room.members = room.members.filter((m) => m.socket);
  if (!room.members.some((m) => m.socket)) return closeRoom(room);
  if (!room.members.some((m) => m.userId === room.hostUserId && m.socket)) {
    room.hostUserId = room.members.find((m) => m.socket)!.userId!;
  }
  sendRoom(room);
}

async function startGame(room: Room) {
  if (room.uji) {
    // Uji main: soal draf terbaru dari editor, urutan editor, pilihan tidak diacak; satu sesi baru setiap mulai
    const hasil = await soalUji(room.uji.projectId);
    if ("error" in hasil) return broadcast(room, { t: "error", message: hasil.error });
    room.questions = hasil.soal.map((q) => ({ id: q.id, publicQuestion: soalPublik(q), correct: q.correctAnswer, explanation: q.explanation }));
    room.tower = room.questions.length;
    room.uji.sesiId = await buatSesi(room.uji.projectId, room.hostUserId, room.code, hasil.soal);
  } else {
  // Soal diambil ulang setiap permainan dimulai (acak), jadi main lagi di ruang yang sama memberi soal berbeda
  const hasil = await soalUntukPilihan(room.pilihan, MENARA_MAX_SOAL);
  if ("error" in hasil) return broadcast(room, { t: "error", message: hasil.error });
  room.questions = hasil.soal.map((q) => ({ id: q.id, publicQuestion: q.publicQuestion, correct: q.correct, explanation: q.explanation }));
  room.tower = Math.min(MAX_TOWER, room.questions.length);
  }
  room.qIndex = 0;
  room.state = "playing";
  const humans = room.members.filter((m) => m.socket);
  humans.forEach((m) => Object.assign(m, { floor: 0, lives: START_LIVES, correct: 0, answer: undefined }));
  const bots: Seat[] = BOT_NAMES.slice(0, room.uji ? 0 : Math.max(0, ROOM_SIZE - humans.length)).map((name, i) => ({
    id: "bot" + i, name: name + " (bot)", bot: true, userId: null, socket: null,
    floor: 0, lives: START_LIVES, correct: 0,
  }));
  room.members = humans;
  room.seats = [...humans, ...bots];
  broadcast(room, { t: "start", tower: room.tower, players: playersMessage(room) });
  sendRoom(room);
  later(room, COUNTDOWN_MS, () => nextRound(room));
}

function nextRound(room: Room) {
  const selesai = room.uji ? room.qIndex >= room.questions.length : gameOver(room.seats, room.tower, room.questions.length - room.qIndex);
  if (selesai) return finishGame(room);
  const q = room.questions[room.qIndex]!;
  room.roundOpen = true;
  room.roundStartedAt = Date.now();
  room.roundEndsAt = Date.now() + QUESTION_SECONDS * 1000;
  room.seats.forEach((s) => { s.answer = undefined; s.answerAt = undefined; s.pickedShown = false; });
  broadcast(room, { t: "round", index: room.qIndex, total: room.questions.length, question: q.publicQuestion, seconds: QUESTION_SECONDS, players: playersMessage(room), picked: [] });
  // Bot tampak "sudah memilih" pada detik acak (pintunya baru ditentukan saat waktu habis)
  room.seats.filter((s) => s.bot && s.lives > 0).forEach((b) => {
    later(room, (2 + Math.random() * (QUESTION_SECONDS - 4)) * 1000, () => {
      if (!room.roundOpen) return;
      b.pickedShown = true;
      broadcast(room, { t: "picked", id: b.id });
    });
  });
  later(room, QUESTION_SECONDS * 1000 + ANSWER_GRACE_MS, () => endRound(room));
}

function endRound(room: Room) {
  if (!room.roundOpen) return;
  room.roundOpen = false;
  room.timers.forEach(clearTimeout); room.timers = [];
  const q = room.questions[room.qIndex]!;
  // Pemain yang tidak memilih pintu sampai waktu habis dianggap salah (jatuh)
  room.seats.filter((s) => !s.bot).forEach((s) => { s.answer ??= ""; });
  const bots = room.seats.filter((s) => s.bot);
  const plans = planBots(q.correct);
  bots.forEach((b, i) => { b.answer = b.lives > 0 ? plans[i % plans.length] : ""; });
  const alive = new Set(room.seats.filter((s) => s.lives > 0).map((s) => s.id));
  if (room.uji) {
    // Uji main: jawaban tim dicatat untuk laporan (bukan statistik pemain, karena soalnya masih draf)
    const sesiId = room.uji.sesiId;
    if (sesiId) void catatJawabanUji(sesiId, room.seats.filter((s) => !s.bot && s.userId).map((s) => ({
      userId: s.userId!, soalId: q.id, pilihan: s.answer ?? "", benar: s.answer === q.correct,
      waktuMs: s.answer && s.answerAt ? Math.max(0, s.answerAt - room.roundStartedAt) : null,
    }))).catch((e) => console.error("Uji main: jawaban gagal dicatat:", e?.message ?? e));
  } else {
  // Catatan jawaban pemain (bukan bot) yang masih bermain di ronde ini
  void catatJawaban(room.seats.filter((s) => !s.bot && s.userId && alive.has(s.id))
    .map((s) => ({ userId: s.userId!, bentuk: "QUIZ" as const, soalId: q.id, gedung: "MENARA" as const, benar: s.answer === q.correct })));
  }
  scoreRound(room.seats, q.correct);
  if (room.uji) room.seats.forEach((s) => { s.lives = START_LIVES; }); // uji main: semua soal dimainkan semua orang
  broadcast(room, {
    t: "reveal", correct: q.correct, explanation: q.explanation,
    players: room.seats.map((s) => ({ id: s.id, floor: s.floor, lives: s.lives, correct: s.correct, answer: alive.has(s.id) ? s.answer ?? "" : null })),
  });
  room.qIndex++;
  later(room, REVEAL_MS, () => nextRound(room));
}

function finishGame(room: Room) {
  clearTimers(room);
  room.roundOpen = false;
  if (room.uji?.sesiId) void selesaiSesi(room.uji.sesiId).catch(() => {});
  broadcast(room, { t: "finish", tower: room.tower, players: playersMessage(room) });
  room.state = "lobby";
  room.seats = [];
  tidyRoom(room);
}

function leave(socketId: string) {
  const entry = socketRoom.get(socketId);
  if (!entry) return;
  socketRoom.delete(socketId);
  const { room, seat } = entry;
  if (seat.socket?.id === socketId) seat.socket = null;
  if (room.state === "playing" && !room.seats.some((s) => !s.bot && s.socket)) return closeRoom(room);
  tidyRoom(room);
}

function joinRoom(room: Room, socket: Socket, userId: number, name: string) {
  // Akun yang sama sudah ada di ruang ini (tab lain / sambung ulang): pakai kursi yang sama
  let seat = room.members.find((m) => m.userId === userId);
  if (seat) {
    if (seat.socket && seat.socket.id !== socket.id) {
      socketRoom.delete(seat.socket.id);
      seat.socket.send(JSON.stringify({ t: "moved-away" }));
      seat.socket.close(4000, "Dibuka di tab lain");
    }
    seat.socket = socket;
  } else {
    if (room.state === "playing") return send({ socket } as Seat, { t: "error", message: "Permainan di ruang ini sudah dimulai. Tunggu sampai selesai, lalu gabung lagi." });
    if (room.members.length >= ROOM_SIZE) return send({ socket } as Seat, { t: "error", message: "Ruang sudah penuh (10 pemain)." });
    seat = {
      id: "p" + Math.random().toString(36).slice(2, 9), name, bot: false, userId, socket,
      floor: 0, lives: START_LIVES, correct: 0,
    };
    room.members.push(seat);
  }
  socketRoom.set(socket.id, { room, seat });
  sendRoom(room);
  if (room.chat.length) send(seat, { t: "chat-hist", items: room.chat.map(publicChat) });
  if (room.state === "playing") {
    // Sambung ulang di tengah permainan: kirim keadaan sekarang
    send(seat, { t: "start", tower: room.tower, players: playersMessage(room), resume: true });
    if (room.roundOpen) {
      const q = room.questions[room.qIndex]!;
      send(seat, { t: "round", index: room.qIndex, total: room.questions.length, question: q.publicQuestion, seconds: Math.max(0, (room.roundEndsAt - Date.now()) / 1000), players: playersMessage(room), picked: pickedIds(room), mine: seat.answer ?? null });
    }
  }
}

async function createRoom(socket: Socket, userId: number, name: string, message: any) {
  const now = Date.now();
  if (now - (lastCreateAt.get(userId) ?? 0) < 3000) return socket.send(JSON.stringify({ t: "error", message: "Tunggu sebentar sebelum membuat ruang lagi." }));
  lastCreateAt.set(userId, now);
  if (rooms.size >= MAX_ROOMS) return socket.send(JSON.stringify({ t: "error", message: "Server sedang ramai. Coba beberapa saat lagi." }));
  const fail = (text: string) => socket.send(JSON.stringify({ t: "error", message: text }));
  let pilihan: PilihanQuiz, title: string, uji: Room["uji"] = null;
  const ujiPaketId = Number(message?.ujiPaketId ?? 0);
  if (ujiPaketId) {
    // Uji Main Bersama: hanya tim paket, hanya paket Quiz
    const akses = await aksesUji(ujiPaketId, userId);
    if (!akses) return fail("Ruang uji main hanya untuk tim paket ini.");
    if (akses.project.gameType !== "QUIZ") return fail("Uji main di Menara Pantau hanya untuk paket Quiz.");
    const cek = await soalUji(ujiPaketId);
    if ("error" in cek) return fail(cek.error);
    pilihan = { paketId: ujiPaketId }; title = "Uji Main · " + akses.project.title; uji = { projectId: ujiPaketId, sesiId: null };
  } else {
    const dibaca = readPilihan(message);
    if (!dibaca) return fail("Pilih tema atau tingkat soal dulu.");
    const cek = await soalUntukPilihan(dibaca, 1);
    if ("error" in cek) return fail(cek.error);
    pilihan = dibaca; title = cek.title;
  }
  let code = roomCode();
  while (rooms.has(code)) code = roomCode();
  const room: Room = {
    code, pilihan, title, hostUserId: userId, state: "lobby", members: [], seats: [],
    questions: [], qIndex: 0, tower: MAX_TOWER, roundOpen: false, roundEndsAt: 0,
    timers: [], createdAt: now, chat: [], uji, roundStartedAt: 0,
  };
  rooms.set(code, room);
  joinRoom(room, socket, userId, name);
  if (uji) void undangTimUji(uji.projectId, title.replace(/^Uji Main · /, ""), userId, name, code).catch(() => {});
}

// Ruang yang terlalu lama dibuka ditutup supaya memori tidak menumpuk
setInterval(() => {
  const now = Date.now();
  rooms.forEach((room) => {
    if (now - room.createdAt > ROOM_MAX_AGE_MS) {
      broadcast(room, { t: "error", message: "Ruang ditutup karena sudah terlalu lama dibuka." });
      room.members.forEach((m) => { if (m.socket) socketRoom.delete(m.socket.id); });
      closeRoom(room);
    }
  });
}, 60_000).unref?.();

// Larangan mengobrol diubah Ketua: pemain yang sedang di ruang langsung diberi tahu
onMuteChange((userId, muted) => {
  socketRoom.forEach(({ seat }) => { if (seat.userId === userId) send(seat, { t: "chat-muted", muted }); });
});

export const tanggaLiveRoutes = new Elysia()
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .ws("/ws/tangga", {
    beforeHandle({ request, set }) {
      if (!sameOrigin(request)) {
        set.status = 403;
        return "Ditolak";
      }
    },
    async open(ws) {
      const token = ws.data.cookie?.auth?.value;
      const payload = token ? await ws.data.jwt.verify(String(token)) : null;
      const [me] = payload ? await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, Number((payload as any).id))) : [];
      if (!me) {
        ws.send(JSON.stringify({ t: "error", message: "Masuk akun dulu untuk bermain bersama." }));
        ws.close(4001, "Belum login");
        return;
      }
      (ws.data as any).player = { userId: me.id, name: me.name };
      const muted = await getMute(me.id).catch(() => null);
      ws.send(JSON.stringify({ t: "ready", muted }));
    },
    async message(ws, message: any) {
      const player = (ws.data as any).player as { userId: number; name: string } | undefined;
      if (!player || typeof message !== "object" || message === null) return;
      const socket = ws as unknown as Socket;
      const entry = socketRoom.get(ws.id);

      if (message.t === "create" && !entry) return createRoom(socket, player.userId, player.name, message);
      if (message.t === "join" && !entry) {
        const code = String(message.code || "").toUpperCase();
        const room = isRoomCode(code) ? rooms.get(code) : undefined;
        if (!room) return ws.send(JSON.stringify({ t: "error", message: "Ruang dengan kode itu tidak ditemukan." }));
        if (room.uji && !(await aksesUji(room.uji.projectId, player.userId))) return ws.send(JSON.stringify({ t: "error", message: "Ruang uji main hanya untuk tim paket ini." }));
        return joinRoom(room, socket, player.userId, player.name);
      }
      if (!entry) return;
      const { room, seat } = entry;

      if (message.t === "leave") { leave(ws.id); return; }
      if (message.t === "chat") {
        // Obrolan ruang: boleh di ruang tunggu maupun saat bermain
        const text = cleanChat(message.text);
        if (!text) return;
        // Pemain yang dilarang mengobrol: pesan tidak diteruskan
        const muted = await getMute(player.userId).catch(() => null);
        if (muted) return send(seat, { t: "chat-muted", muted });
        seat.chatTimes ??= [];
        if (!chatAllowed(seat.chatTimes, Date.now())) return send(seat, { t: "chat-slow" });
        const item: RoomChat = { m: newMessageId(), id: seat.id, name: seat.name, u: chatUserKey(player.userId), text, userId: player.userId, reportedBy: [] };
        room.chat.push(item);
        if (room.chat.length > CHAT_HISTORY) room.chat.shift();
        broadcast(room, { t: "chat", ...publicChat(item) });
        return;
      }
      if (message.t === "report") {
        // Laporan pesan: isi dan pengirim diambil dari memori server
        const reply = (ok: boolean, text: string) => send(seat, { t: "report-result", ok, text });
        const item = room.chat.find((c) => c.m === message.m);
        if (!item) return reply(false, "Pesan ini sudah tidak tersimpan. Laporkan pesan yang masih baru.");
        if (item.userId === player.userId) return reply(false, "Kamu tidak bisa melaporkan pesanmu sendiri.");
        if (item.reportedBy.includes(player.userId)) return reply(true, "Pesan ini sudah kamu laporkan.");
        if (!canReport(player.userId)) return reply(false, "Terlalu banyak laporan. Coba lagi nanti.");
        item.reportedBy.push(player.userId);
        const at = room.chat.indexOf(item);
        try {
          await saveChatReport({
            reporterId: player.userId, reporterName: player.name, reportedUserId: item.userId, reportedName: item.name,
            place: "Menara Pantau · ruang " + room.code, message: item.text, reason: cleanReason(message.reason),
            context: room.chat.slice(Math.max(0, at - 5), at).map((c) => ({ name: c.name, text: c.text })),
          });
          return reply(true, "Terima kasih. Laporanmu dikirim ke Ketua Tim.");
        } catch {
          item.reportedBy = item.reportedBy.filter((id) => id !== player.userId);
          return reply(false, "Laporan gagal dikirim. Coba lagi.");
        }
      }
      if (message.t === "tandai") {
        // Uji main: catatan 🚩 pada soal yang sedang atau sudah dimainkan di sesi ini
        const reply = (ok: boolean, text: string) => send(seat, { t: "tandai-hasil", ok, text, index: message.index });
        if (!room.uji?.sesiId || room.state !== "playing") return reply(false, "Catatan hanya bisa dikirim saat uji main berjalan.");
        const index = Number(message.index);
        if (!Number.isInteger(index) || index < 0 || index > room.qIndex || index >= room.questions.length) return reply(false, "Soal tidak dikenal.");
        const catatan = bacaCatatan(message.catatan);
        if (!catatan) return reply(false, "Tulis catatan 3 sampai 300 huruf.");
        if (Date.now() - (seat.tandaiAt ?? 0) < 2000) return reply(false, "Tunggu sebentar sebelum mengirim catatan lagi.");
        seat.tandaiAt = Date.now();
        try {
          await simpanCatatanUji(room.uji.sesiId, player.userId, room.questions[index]!.id, catatan);
          return reply(true, "Catatan untuk soal " + (index + 1) + " tersimpan.");
        } catch { return reply(false, "Catatan gagal disimpan. Coba lagi."); }
      }
      if (message.t === "start") {
        if (room.state !== "lobby" || seat.userId !== room.hostUserId) return;
        room.state = "playing"; // cegah tekan dua kali saat soal dimuat
        try { await startGame(room); } catch { room.state = "lobby"; broadcast(room, { t: "error", message: "Gagal memulai permainan." }); }
        if (room.state === "playing" && !room.seats.length) room.state = "lobby";
        return;
      }
      if (room.state !== "playing") return;
      if (message.t === "pick") {
        // Pilih pintu: hanya pilihan pertama yang dicatat (tidak bisa diganti), dan hanya saat waktu masih berjalan
        if (!room.roundOpen || seat.lives <= 0 || seat.answer !== undefined || !isDoor(message.door)) return;
        seat.answer = message.door;
        seat.answerAt = Date.now();
        // Pemilih menerima huruf pintunya; pemain lain hanya tahu bahwa ia sudah memilih
        room.members.forEach((m) => send(m, m === seat ? { t: "picked", id: seat.id, door: seat.answer } : { t: "picked", id: seat.id }));
      }
    },
    close(ws) {
      leave(ws.id);
    },
  });
