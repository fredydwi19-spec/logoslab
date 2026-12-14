import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { eq } from "drizzle-orm";
import { db } from "../db/db";
import { users, projects, questionBank } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { cleanChat, chatAllowed, chatUserKey, cleanReason, newMessageId, CHAT_HISTORY } from "../utils/chat";
import { canReport, saveChatReport } from "../utils/chatReport";
import { getMute, onMuteChange } from "../utils/chatMute";
import { shuffled, randomOptionOrder, arrangeOptions, publicQuizQuestion, toShownLetter } from "../utils/level";
import {
  BOT_NAMES, planBots, roomCode, isRoomCode, scoreRound, gameOver, isDoor,
  QUESTION_SECONDS, MAX_TOWER, ROOM_SIZE, START_LIVES,
} from "../utils/tangga";
import { buildProgress, loadLevelContent } from "./levels";

// Menara Pantau bersama: ruang main lewat WebSocket /ws/tangga (alamat lama dipertahankan supaya tautan tetap jalan).
// Server menjadi wasit: mengirim soal, mencatat pintu pilihan tiap pemain (pilihan pertama dikunci, tidak bisa diganti),
// lalu saat waktu habis menentukan siapa yang naik dan siapa yang jatuh. Kunci jawaban dan pintu pilihan pemain lain
// tidak pernah dikirim sebelum ronde selesai.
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
  pickedShown?: boolean;     // bot: tanda "sudah memilih" sudah dikirim
  chatTimes?: number[];
};
type RoomQuestion = { id: number; publicQuestion: Record<string, unknown>; correct: string; explanation: string };
type RoomChat = { m: string; id: string; name: string; u: string; text: string; userId: number; reportedBy: number[] };
const publicChat = (c: RoomChat) => ({ m: c.m, id: c.id, name: c.name, u: c.u, text: c.text });
type Room = {
  code: string; projectId: number; title: string; level: number; hostUserId: number;
  state: "lobby" | "playing";
  members: Seat[];           // manusia di ruang
  seats: Seat[];             // pemain saat permainan berjalan (manusia + bot)
  questions: RoomQuestion[]; qIndex: number; tower: number;
  roundOpen: boolean; roundEndsAt: number;
  timers: ReturnType<typeof setTimeout>[];
  createdAt: number;
  // obrolan ruang (pesan terakhir); m = id pesan, u = kode pemain untuk fitur sembunyikan; userId & reportedBy hanya di server
  chat: RoomChat[];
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
    t: "room", code: room.code, projectId: room.projectId, title: room.title, level: room.level, state: room.state,
    you: you.id, host: host?.id ?? null, size: ROOM_SIZE,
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
  const [project] = await db.select().from(projects).where(eq(projects.id, room.projectId));
  if (!project || project.status !== "PUBLISHED" || project.gameType !== "QUIZ") {
    return broadcast(room, { t: "error", message: "Quiz ini sudah tidak tersedia." });
  }
  const content = await loadLevelContent(project, room.level);
  const rows = "questions" in content ? (content.questions as (typeof questionBank.$inferSelect)[]) : [];
  if (!rows.length) return broadcast(room, { t: "error", message: "Level ini belum punya soal." });
  room.questions = shuffled(rows).map((q) => {
    const order = randomOptionOrder();
    return {
      id: q.id,
      publicQuestion: publicQuizQuestion(arrangeOptions(q, order)) as Record<string, unknown>,
      correct: toShownLetter(q.correctAnswer, order),
      explanation: q.explanation ?? "",
    };
  });
  room.tower = Math.min(MAX_TOWER, room.questions.length);
  room.qIndex = 0;
  room.state = "playing";
  const humans = room.members.filter((m) => m.socket);
  humans.forEach((m) => Object.assign(m, { floor: 0, lives: START_LIVES, correct: 0, answer: undefined }));
  const bots: Seat[] = BOT_NAMES.slice(0, Math.max(0, ROOM_SIZE - humans.length)).map((name, i) => ({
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
  if (gameOver(room.seats, room.tower, room.questions.length - room.qIndex)) return finishGame(room);
  const q = room.questions[room.qIndex]!;
  room.roundOpen = true;
  room.roundEndsAt = Date.now() + QUESTION_SECONDS * 1000;
  room.seats.forEach((s) => { s.answer = undefined; s.pickedShown = false; });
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
  scoreRound(room.seats, q.correct);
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
  const projectId = Number(message?.projectId), level = Number(message?.level);
  const [project] = Number.isInteger(projectId) ? await db.select().from(projects).where(eq(projects.id, projectId)) : [];
  if (!project || project.type !== "GAME" || project.gameType !== "QUIZ" || project.status !== "PUBLISHED") {
    return socket.send(JSON.stringify({ t: "error", message: "Quiz tidak ditemukan." }));
  }
  // Tuan rumah hanya boleh memilih level yang sudah terbuka untuknya
  const progress = await buildProgress(project, userId);
  if (!progress.levels.some((l) => l.level === level && l.unlocked)) {
    return socket.send(JSON.stringify({ t: "error", message: "Level ini belum terbuka untukmu." }));
  }
  let code = roomCode();
  while (rooms.has(code)) code = roomCode();
  const room: Room = {
    code, projectId, title: project.title, level, hostUserId: userId, state: "lobby", members: [], seats: [],
    questions: [], qIndex: 0, tower: MAX_TOWER, roundOpen: false, roundEndsAt: 0,
    timers: [], createdAt: now, chat: [],
  };
  rooms.set(code, room);
  joinRoom(room, socket, userId, name);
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
        // Pemilih menerima huruf pintunya; pemain lain hanya tahu bahwa ia sudah memilih
        room.members.forEach((m) => send(m, m === seat ? { t: "picked", id: seat.id, door: seat.answer } : { t: "picked", id: seat.id }));
      }
    },
    close(ws) {
      leave(ws.id);
    },
  });
