import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { db } from "../db/db";
import { users, verificationTokens } from "../db/schema";
import { sendVerificationEmail } from "../utils/mailer";
import { eq, or } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { clientIp, lockedSeconds, recordFailure, recordSuccess } from "../services/loginLimiter";
import { authCookieOptions } from "../utils/authCookie";
import { periksaPasswordDaftar } from "../utils/lupaPassword";
import { KirimVerifikasiPage } from "../views/pages/LupaPasswordPage";

// Hash bcrypt acak untuk menyamakan waktu cek password saat akun tidak ditemukan
const DUMMY_HASH = bcrypt.hashSync(crypto.randomUUID(), 10);

export const authRoutes = new Elysia({ prefix: "/api/auth" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .post(
    "/login",
    async ({ body, jwt, set, cookie, request, server }) => {
      const { username, password } = body;

      // Batas percobaan login (src/services/loginLimiter.ts)
      const ip = clientIp(request, server?.requestIP(request)?.address);
      const waitSeconds = lockedSeconds(username, ip);
      if (waitSeconds > 0) {
        set.status = 429;
        set.headers["Retry-After"] = String(waitSeconds);
        return { error: `Terlalu banyak percobaan login yang gagal. Coba lagi dalam ${Math.ceil(waitSeconds / 60)} menit.` };
      }

      // Find user by username or email
      const [user] = await db
        .select()
        .from(users)
        .where(or(eq(users.username, username), eq(users.email, username)));

      // Password tetap dicek walau akun tidak ada, agar waktu balasan sama (penyerang tidak bisa menebak akun mana yang ada)
      const isMatch = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
      if (!user || !user.password || !isMatch) {
        recordFailure(username, ip);
        set.status = 401;
        return { error: "Username/email atau password salah." };
      }
      recordSuccess(username, ip);

      // Check if verified
      if (!user.isVerified) {
        set.status = 403;
        // Kode ini membuat jendela Masuk menampilkan tombol "Kirim ulang email verifikasi" (tahap 19)
        return { error: "Akunmu belum aktif. Klik tautan di email verifikasi yang kami kirim saat kamu mendaftar.", code: "BELUM_VERIFIKASI" };
      }

      // Generate JWT
      const token = await jwt.sign({
        id: user.id,
        role: user.role,
        username: user.username,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        sv: user.sessionVersion, // versi sesi (tahap 16, src/services/sesiService.ts)
      });

      cookie.auth!.set(authCookieOptions(token));

      // Redirect logic based on role
      let redirectUrl = "/";
      switch (user.role) {
        case "KETUA_TIM":
          redirectUrl = "/dashboard/ketua";
          break;
        case "PEMBUAT_GAME":
          redirectUrl = "/dashboard/pembuat";
          break;
        case "PEMBUAT_MATERI":
          redirectUrl = "/dashboard/pembuat";
          break;
        case "PAKAR":
          redirectUrl = "/dashboard/pakar";
          break;
        case "USER":
          redirectUrl = "/";
          break;
        default:
          redirectUrl = "/";
      }

      return {
        message: "Login successful",
        redirect: redirectUrl,
      };
    },
    {
      body: t.Object({
        username: t.String(),
        password: t.String(),
      }),
    }
  )
  .get("/google", () => {
    const clientId = Bun.env.GOOGLE_CLIENT_ID;
    const redirectUri = Bun.env.GOOGLE_REDIRECT_URI;
    
    if (!clientId) {
      console.error("Missing GOOGLE_CLIENT_ID in Bun.env");
      return "Error: GOOGLE_CLIENT_ID is not set in .env. Please restart your server.";
    }

    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri!)}&response_type=code&scope=openid%20profile%20email`;
    
    console.log("--- Google OAuth Debug ---");
    console.log("Client ID:", clientId);
    console.log("Redirect URI:", redirectUri);
    console.log("Final URL:", url);
    console.log("--------------------------");

    return Response.redirect(url);
  })
  .get("/google/callback", async ({ query, jwt, cookie, set }) => {
    const { code } = query;
    if (!code) {
      set.redirect = "/";
      return;
    }

    try {
      // 1. Tukar code dengan access token
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code: code as string,
          client_id: Bun.env.GOOGLE_CLIENT_ID!,
          client_secret: Bun.env.GOOGLE_CLIENT_SECRET!,
          redirect_uri: Bun.env.GOOGLE_REDIRECT_URI!,
          grant_type: "authorization_code",
        }),
      });

      const tokenData: any = await tokenResponse.json();
      if (tokenData.error) throw new Error(tokenData.error_description);

      // 2. Ambil profil user dari Google
      const userResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const googleUser: any = await userResponse.json();

      // 3. Cari atau buat user di database
      let [user] = await db.select().from(users).where(eq(users.email, googleUser.email));
      
      if (!user) {
        // Buat user baru dengan role default "USER"
        const result = await db.insert(users).values({
          name: googleUser.name,
          email: googleUser.email,
          username: googleUser.email.split('@')[0] + Math.floor(Math.random() * 1000),
          role: "USER", // Default role sesuai permintaan
          googleId: googleUser.id,
          profilePicture: googleUser.picture,
          privacyAcceptedAt: new Date(), // tombol Google di formulir daftar disertai catatan persetujuan Kebijakan Privasi
        });
        
        const insertedId = (result[0] as any).insertId;
        [user] = await db.select().from(users).where(eq(users.id, insertedId));
      }

      if (!user) {
        throw new Error("Failed to create or retrieve user");
      }

      // 4. Generate JWT
      const token = await jwt.sign({
        id: user.id,
        role: user.role,
        username: user.username,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        sv: user.sessionVersion,
      });

      cookie.auth!.set(authCookieOptions(token));

      // 5. Redirect ke landing page (/)
      console.log(`✅ User ${user.email} logged in successfully as ${user.role}`);
      return Response.redirect("/");
      
    } catch (error) {
      console.error("❌ Google Auth Error:", error);
      return Response.redirect("/?error=google_auth_failed");
    }
  })
  .all("/logout", ({ cookie }) => {
    cookie.auth!.remove();
    return Response.redirect("/", 302);
  })
  .post(
    "/signup",
    async ({ body, set }) => {
      const { name, email, password, setujuPrivasi } = body;
      // Persetujuan Kebijakan Privasi wajib (UU No. 27/2022); waktunya dicatat
      if (setujuPrivasi !== true) {
        set.status = 400;
        return { error: "Centang persetujuan Kebijakan Privasi untuk mendaftar." };
      }
      // Password minimal 8 karakter, sama dengan Lupa password dan Ganti password (tahap 18)
      const cekPassword = periksaPasswordDaftar(password);
      if (!cekPassword.ok) {
        set.status = 400;
        return { error: cekPassword.error };
      }
      
      const existingUser = await db.select().from(users).where(eq(users.email, email));
      if (existingUser.length > 0) {
        set.status = 400;
        return { error: "Email ini sudah terdaftar. Silakan masuk, atau pakai Lupa password." };
      }
      
      const hashedPassword = await bcrypt.hash(password, 10);
      const username = (email?.split('@')[0] || 'user') + Math.floor(Math.random() * 1000);
      
      const result = await db.insert(users).values({
        name,
        email,
        username,
        password: hashedPassword,
        role: "USER",
        isVerified: false,
        privacyAcceptedAt: new Date(),
      });
      
      const userId = (result[0] as any).insertId;
      const token = crypto.randomUUID();
      
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24); // 24 hours expiry
      
      await db.insert(verificationTokens).values({
        userId,
        token,
        expiresAt
      });
      
      try {
        await sendVerificationEmail(email, token);
      } catch(err) {
        console.error("Email error, but user created:", err);
      }
      
      return { message: "Pendaftaran berhasil! Cek email kamu (juga folder spam) dan klik tautan verifikasi untuk mengaktifkan akun." };
    },
    {
      body: t.Object({
        name: t.String(),
        email: t.String(),
        password: t.String(),
        setujuPrivasi: t.Optional(t.Boolean()),
      }),
    }
  )
  // Tautan di email verifikasi. Berhasil: buka jendela Masuk dengan pesan "akun aktif".
  // Tidak berlaku: halaman ramah untuk meminta email verifikasi baru (tahap 19).
  .get("/verify", async ({ query }) => {
    const tidakBerlaku = () => new Response(KirimVerifikasiPage({ tautanTidakBerlaku: true }), {
      status: 400,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
    const token = typeof query.token === "string" ? query.token : "";
    if (!token || token.length > 255) return tidakBerlaku();

    const [verifToken] = await db.select().from(verificationTokens).where(eq(verificationTokens.token, token));
    if (!verifToken || new Date() > new Date(verifToken.expiresAt)) return tidakBerlaku();

    await db.update(users).set({ isVerified: true }).where(eq(users.id, verifToken.userId));
    await db.delete(verificationTokens).where(eq(verificationTokens.userId, verifToken.userId));

    return Response.redirect("/?auth=masuk&verified=1", 302);
  })
  .get("/me", async ({ jwt, cookie, set }) => {
    const auth = cookie.auth;
    if (!auth?.value) {
      set.status = 401;
      return { error: "Unauthorized" };
    }
    const payload = await jwt.verify(auth.value as string);
    if (!payload) {
      set.status = 401;
      return { error: "Unauthorized" };
    }
    const [user] = await db.select().from(users).where(eq(users.id, payload.id as number));
    if (!user) {
      set.status = 401;
      return { error: "User not found" };
    }
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl || user.profilePicture
    };
  });
