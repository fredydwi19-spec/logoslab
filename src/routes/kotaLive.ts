import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { eq } from "drizzle-orm";
import { db } from "../db/db";
import { users } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { cleanChat, chatAllowed, CHAT_HISTORY } from "../utils/chat";

// Kota Logos bersama (Tahap C): pemain yang login terlihat oleh semua pengunjung kota.
// Posisi hanya disimpan di memori server (hilang saat restart). Tamu boleh melihat, tapi tidak ikut tampil.

const WORLD = 70;            // sama dengan batas dunia di public/js/kota-logos.js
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
type ChatItem = { i: string; n: string; text: string; at: number };
const recentChat: ChatItem[] = [];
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
      ws.send(JSON.stringify({ t: "hi", you: ws.id, shown: userId !== null }));
      const fresh = recentChat.filter((c) => Date.now() - c.at < CHAT_KEEP_MS);
      if (fresh.length) ws.send(JSON.stringify({ t: "chat-hist", items: fresh }));
      markAllMoved();
      if (!snapshotTimer) snapshotTimer = setInterval(broadcastSnapshot, SNAPSHOT_MS);
    },
    message(ws, message: any) {
      const visitor = visitors.get(ws.id);
      if (!visitor || visitor.userId === null) return; // tamu hanya melihat
      const now = Date.now();
      if (message?.t === "chat") {
        const text = cleanChat(message.text);
        if (!text) return;
        if (!chatAllowed(visitor.chatTimes, now)) return ws.send(JSON.stringify({ t: "chat-slow" }));
        const item: ChatItem = { i: ws.id, n: visitor.name, text, at: now };
        recentChat.push(item);
        if (recentChat.length > CHAT_HISTORY) recentChat.shift();
        const out = JSON.stringify({ t: "chat", ...item });
        visitors.forEach((v) => v.socket.send(out));
        return;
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
