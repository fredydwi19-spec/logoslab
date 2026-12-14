import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { eq } from "drizzle-orm";
import { db } from "../db/db";
import { users } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { cleanChat, chatAllowed, chatUserKey, cleanReason, newMessageId, CHAT_HISTORY } from "../utils/chat";
import { canReport, saveChatReport } from "../utils/chatReport";
import { getMute, onMuteChange } from "../utils/chatMute";

// Kota Logos bersama (Tahap C): pemain yang login terlihat oleh semua pengunjung kota.
// Posisi hanya disimpan di memori server (hilang saat restart). Tamu boleh melihat, tapi tidak ikut tampil.

const WORLD = 95;            // sama dengan batas dunia di public/js/kota-logos.js
const SNAPSHOT_MS = 150;     // kirim posisi semua pemain ~7 kali per detik
const MIN_MESSAGE_MS = 60;   // pesan posisi lebih rapat dari ini diabaikan
const MAX_CONNECTIONS = 300; // batas sambungan sekaligus supaya server tidak kewalahan

type Socket = { id: string; send: (data: string) => unknown; close: (code?: number, reason?: string) => unknown };
type Visitor = {
  socket: Socket;
  userId: number | null;
  name: string;
  x: number; z: number; y: number; h: number;
  lastMessageAt: number;
  moved: boolean;
  chatTimes: number[];
};

const visitors = new Map<string, Visitor>();
// Obrolan kota: pesan terakhir disimpan di memori supaya pengunjung yang baru datang ikut membaca
// m = id pesan, u = kode pemain untuk fitur sembunyikan; userId dan reportedBy hanya disimpan di server
type ChatItem = { m: string; i: string; n: string; u: string; text: string; at: number; userId: number; reportedBy: number[] };
const recentChat: ChatItem[] = [];
const publicChat = (c: ChatItem) => ({ m: c.m, i: c.i, n: c.n, u: c.u, text: c.text, at: c.at });
const CHAT_KEEP_MS = 30 * 60 * 1000;
let snapshotTimer: ReturnType<typeof setInterval> | null = null;

const clamp = (value: unknown, min: number, max: number) => {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.min(max, Math.max(min, n));
};
const round2 = (n: number) => Math.round(n * 100) / 100;

// Ubah pesan posisi dari pemain menjadi angka yang aman (di dalam batas dunia)
export function cleanPosition(message: any) {
  let x = clamp(message?.x, -WORLD, WORLD);
  let z = clamp(message?.z, -WORLD, WORLD);
  const dist = Math.hypot(x, z);
  if (dist > WORLD) { x = (x * WORLD) / dist; z = (z * WORLD) / dist; }
  return { x: round2(x), z: round2(z), y: round2(clamp(message?.y, 0, 5)), h: round2(clamp(message?.h, -10, 10)) };
}

function broadcastSnapshot() {
  if (visitors.size === 0) {
    if (snapshotTimer) { clearInterval(snapshotTimer); snapshotTimer = null; }
    return;
  }
  const shown = [...visitors.values()].filter((v) => v.userId !== null);
  if (!shown.some((v) => v.moved)) return;
  shown.forEach((v) => { v.moved = false; });
  const message = JSON.stringify({
    t: "snap",
    online: shown.length,
    players: shown.map((v) => ({ i: v.socket.id, n: v.name, x: v.x, z: v.z, y: v.y, h: v.h })),
  });
  visitors.forEach((v) => v.socket.send(message));
}

// Larangan mengobrol diubah Ketua: pemain yang sedang tersambung langsung diberi tahu
onMuteChange((userId, muted) => {
  const out = JSON.stringify({ t: "chat-muted", muted });
  visitors.forEach((v) => { if (v.userId === userId) v.socket.send(out); });
});

function markAllMoved() {
  visitors.forEach((v) => { v.moved = true; });
}

export const kotaLiveRoutes = new Elysia()
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .ws("/ws/kota", {
    // Hanya halaman dari situs ini yang boleh membuka sambungan (mencegah situs lain memakai cookie login pemain)
    beforeHandle({ request, set }) {
      if (!sameOrigin(request)) {
        set.status = 403;
        return "Ditolak";
      }
    },
    async open(ws) {
      if (visitors.size >= MAX_CONNECTIONS) {
        ws.send(JSON.stringify({ t: "full" }));
        ws.close(1013, "Kota penuh");
        return;
      }
      const token = ws.data.cookie?.auth?.value;
      const payload = token ? await ws.data.jwt.verify(String(token)) : null;
      let userId: number | null = null;
      let name = "Tamu";
      if (payload) {
        const [me] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, Number((payload as any).id)));
        if (me) { userId = me.id; name = me.name; }
      }
      // Satu akun = satu tokoh: sambungan lama (tab lain) ditutup
      if (userId !== null) {
        visitors.forEach((v) => {
          if (v.userId === userId) {
            visitors.delete(v.socket.id);
            v.socket.send(JSON.stringify({ t: "moved-away" }));
            v.socket.close(4000, "Dibuka di tab lain");
          }
        });
      }
      visitors.set(ws.id, { socket: ws as unknown as Socket, userId, name, x: 0, z: 15, y: 0, h: Math.PI, lastMessageAt: 0, moved: false, chatTimes: [] });
      const muted = userId !== null ? await getMute(userId).catch(() => null) : null;
      ws.send(JSON.stringify({ t: "hi", you: ws.id, shown: userId !== null, u: userId !== null ? chatUserKey(userId) : null, muted }));
      const fresh = recentChat.filter((c) => Date.now() - c.at < CHAT_KEEP_MS);
      if (fresh.length) ws.send(JSON.stringify({ t: "chat-hist", items: fresh.map(publicChat) }));
      markAllMoved();
      if (!snapshotTimer) snapshotTimer = setInterval(broadcastSnapshot, SNAPSHOT_MS);
    },
    async message(ws, message: any) {
      const visitor = visitors.get(ws.id);
      if (!visitor || visitor.userId === null) return; // tamu hanya melihat
      const now = Date.now();
      if (message?.t === "chat") {
        const text = cleanChat(message.text);
        if (!text) return;
        // Pemain yang dilarang mengobrol: pesan tidak diteruskan
        const muted = await getMute(visitor.userId).catch(() => null);
        if (muted) return ws.send(JSON.stringify({ t: "chat-muted", muted }));
        if (!chatAllowed(visitor.chatTimes, now)) return ws.send(JSON.stringify({ t: "chat-slow" }));
        const item: ChatItem = { m: newMessageId(), i: ws.id, n: visitor.name, u: chatUserKey(visitor.userId), text, at: now, userId: visitor.userId, reportedBy: [] };
        recentChat.push(item);
        if (recentChat.length > CHAT_HISTORY) recentChat.shift();
        const out = JSON.stringify({ t: "chat", ...publicChat(item) });
        visitors.forEach((v) => v.socket.send(out));
        return;
      }
      if (message?.t === "report") {
        // Laporan pesan: isi dan pengirim diambil dari memori server
        const userId = visitor.userId;
        const reply = (ok: boolean, text: string) => ws.send(JSON.stringify({ t: "report-result", ok, text }));
        const item = recentChat.find((c) => c.m === message.m);
        if (!item || now - item.at > CHAT_KEEP_MS) return reply(false, "Pesan ini sudah tidak tersimpan. Laporkan pesan yang masih baru.");
        if (item.userId === userId) return reply(false, "Kamu tidak bisa melaporkan pesanmu sendiri.");
        if (item.reportedBy.includes(userId)) return reply(true, "Pesan ini sudah kamu laporkan.");
        if (!canReport(userId, now)) return reply(false, "Terlalu banyak laporan. Coba lagi nanti.");
        item.reportedBy.push(userId);
        const at = recentChat.indexOf(item);
        try {
          await saveChatReport({
            reporterId: userId, reporterName: visitor.name, reportedUserId: item.userId, reportedName: item.n,
            place: "Kota Logos", message: item.text, reason: cleanReason(message.reason),
            context: recentChat.slice(Math.max(0, at - 5), at).map((c) => ({ name: c.n, text: c.text })),
          });
          return reply(true, "Terima kasih. Laporanmu dikirim ke Ketua Tim.");
        } catch {
          item.reportedBy = item.reportedBy.filter((id) => id !== userId);
          return reply(false, "Laporan gagal dikirim. Coba lagi.");
        }
      }
      if (now - visitor.lastMessageAt < MIN_MESSAGE_MS) return;
      visitor.lastMessageAt = now;
      if (message?.t !== "pos") return;
      Object.assign(visitor, cleanPosition(message), { moved: true });
    },
    close(ws) {
      if (visitors.delete(ws.id)) markAllMoved();
    },
  });
