import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, eq } from "drizzle-orm";
import { db } from "../db/db";
import { projects } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { askAllowed, buildIbadatPrompt, cleanAnswer, cleanQuestion, getHistory, pruneAskData, resetHistory, saveTurn, type AskTurn } from "../utils/ibadatAi";

// ── Helper: Build system-aware prompt ──────────────────────────────────────
function buildSystemPrompt(context: string): string {
  return `Kamu adalah Logos AI Assistant, asisten cerdas untuk platform Logos LAB — platform pembelajaran Alkitab interaktif berbasis game edukatif.
Platform ini digunakan oleh tim kolaborasi yang terdiri dari Ketua Tim, Pembuat Game, dan Pakar Teologi.
Saat ini user berada di halaman: ${context}.
Berikan jawaban yang singkat, jelas, dan relevan dengan konteks platform Logos LAB.
Jika pertanyaan di luar konteks platform, tetap bantu dengan sopan namun arahkan kembali ke topik Logos LAB.
Balas selalu dalam Bahasa Indonesia.
Gunakan format Markdown yang rapi. Selalu gunakan baris baru (newline/double enter) untuk setiap poin penomoran (numbered list) atau bullet points agar mudah dibaca.`;
}

// ── Helper: Sanitize user input ────────────────────────────────────────────
function sanitizeMessage(text: string): string {
  // Strip HTML tags to prevent injection
  return text.replace(/<[^>]*>/g, "").trim();
}

// ── Helper: Call Gemini API ────────────────────────────────────────────
// options.history: giliran percakapan sebelumnya (dari memori server); maxTokens/temperature: batas jawaban
export async function callGemini(systemPrompt: string, userMessage: string, options: { history?: AskTurn[]; maxTokens?: number; temperature?: number; thinkingLevel?: "minimal" | "low" | "high"; timeoutMs?: number } = {}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`;

  const payload = {
    systemInstruction: {
      parts: [{ text: systemPrompt }]
    },
    contents: [
      ...(options.history ?? []).map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      {
        role: "user",
        parts: [{ text: userMessage }]
      }
    ],
    // Batas token jawaban juga terpakai untuk "berpikir" model; thinkingLevel "minimal" membuat jawaban singkat cepat dan tidak terpotong
    ...(options.maxTokens || options.temperature !== undefined || options.thinkingLevel
      ? { generationConfig: {
          ...(options.maxTokens ? { maxOutputTokens: options.maxTokens } : {}),
          ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
          ...(options.thinkingLevel ? { thinkingConfig: { thinkingLevel: options.thinkingLevel } } : {}),
        } }
      : {})
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    // timeoutMs: hentikan permintaan yang terlalu lama supaya pemain tidak menunggu tanpa akhir
    ...(options.timeoutMs ? { signal: AbortSignal.timeout(options.timeoutMs) } : {}),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error: ${res.status} — ${errText}`);
  }

  const data = await res.json() as any;

  // Jawaban bisa terbagi menjadi beberapa bagian: gabungkan semua bagian teks (kecuali catatan "berpikir" model)
  const parts = data.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts) ? parts.filter((p: any) => !p.thought && typeof p.text === "string").map((p: any) => p.text).join("").trim() : "";
  if (text) return text;

  throw new Error("Unexpected response structure from Gemini API");
}

// ── Route Definition ───────────────────────────────────────────────────────
export const aiRoutes = new Elysia({ prefix: "/api/ai" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .post("/chat", async ({ body, jwt, cookie }) => {
    // Hanya pengguna yang login, agar kuota kunci Gemini tidak dipakai orang luar.
    const token = cookie.auth?.value;
    const user = token ? await jwt.verify(token as string) : null;
    if (!user) {
      return new Response(JSON.stringify({ success: false, error: "Silakan login terlebih dahulu." }), { status: 401 });
    }

    const { message, context } = body as { message: string; context: string };

    // ── Input Validation ──────────────────────────────────────────────────
    if (!message || typeof message !== "string") {
      return new Response(JSON.stringify({ success: false, error: "Pesan tidak boleh kosong." }), { status: 400 });
    }

    const cleanMessage = sanitizeMessage(message);

    if (cleanMessage.length === 0) {
      return new Response(JSON.stringify({ success: false, error: "Pesan tidak boleh kosong." }), { status: 400 });
    }

    if (cleanMessage.length > 1000) {
      return new Response(JSON.stringify({ success: false, error: "Pesan terlalu panjang (maks 1000 karakter)." }), { status: 400 });
    }

    const safeContext = typeof context === "string" && context.trim().length > 0
      ? sanitizeMessage(context)
      : "Dashboard Logos LAB";

    // ── Call AI ───────────────────────────────────────────────────────────
    try {
      const systemPrompt = buildSystemPrompt(safeContext);
      const reply = await callGemini(systemPrompt, cleanMessage);
      return { success: true, reply };
    } catch (err: any) {
      console.error("[AI Route Error]", err);
      return new Response(
        JSON.stringify({ success: false, error: "AI tidak dapat merespons saat ini. Coba lagi nanti." }),
        { status: 503 }
      );
    }
  })
  // Asaf, pejabat Rumah Ibadat di Kota Logos: hanya menjawab soal rumah ibadat, gulungan kitab, dan isi Alkitab
  .post("/rumah-ibadat", async ({ body, jwt, cookie, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return { success: false, error: "Permintaan ditolak." }; }
    const token = cookie.auth?.value;
    const payload = token ? await jwt.verify(token as string) : null;
    const userId = payload ? Number((payload as any).id) : NaN;
    if (!Number.isInteger(userId) || userId <= 0) {
      set.status = 401;
      return { success: false, error: "Masuk akun dulu untuk bertanya kepada Asaf." };
    }
    const data = (body ?? {}) as { question?: unknown; fresh?: unknown };
    const question = cleanQuestion(data.question);
    if (!question) { set.status = 400; return { success: false, error: "Tulis pertanyaanmu dulu." }; }
    const wait = askAllowed(userId);
    if (wait) { set.status = 429; return { success: false, error: wait }; }
    if (data.fresh === true) resetHistory(userId);

    try {
      const scrolls = await db.select({ title: projects.title, description: projects.description }).from(projects)
        .where(and(eq(projects.status, "PUBLISHED"), eq(projects.type, "MATERI"))).orderBy(projects.id).limit(40);
      const raw = await callGemini(buildIbadatPrompt(scrolls), question, { history: getHistory(userId), maxTokens: 800, temperature: 0.4, thinkingLevel: "minimal", timeoutMs: 30_000 });
      const answer = cleanAnswer(raw);
      if (!answer) throw new Error("Jawaban kosong");
      saveTurn(userId, question, answer);
      return { success: true, answer };
    } catch (err) {
      const message = (err as Error).message;
      console.error("[Rumah Ibadat AI]", message.slice(0, 300));
      set.status = 503;
      // 429 = kuota kunci Gemini habis (PerDay = jatah harian); TimeoutError = Gemini terlalu lama menjawab
      const daily = message.includes(": 429") && message.includes("PerDay");
      const busy = message.includes(": 429") || (err as Error).name === "TimeoutError";
      const error = daily ? "Asaf sudah menjawab banyak pertanyaan hari ini. Coba lagi besok."
        : busy ? "Banyak pengunjung sedang bertanya kepada Asaf. Tunggu sekitar satu menit, lalu coba lagi."
        : "Asaf sedang tidak bisa menjawab. Coba lagi sebentar lagi.";
      return { success: false, error };
    }
  });

// Data pembatas dan riwayat percakapan Asaf yang sudah lama dibersihkan setiap 10 menit
setInterval(() => pruneAskData(), 10 * 60_000);
