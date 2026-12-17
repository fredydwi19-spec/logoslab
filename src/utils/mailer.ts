import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Alamat website dari SITE_URL (contoh https://logoslab.com); kosong = server lokal
const alamatSitus = () => (process.env.SITE_URL ?? "").trim().replace(/\/+$/, "") || `http://localhost:${Number(process.env.PORT) || 8000}`;
// Pengirim harus alamat yang boleh dipakai akun SMTP; kalau tidak, email ditolak atau masuk spam.
// Pakai MAIL_FROM jika sudah punya alamat di domain sendiri, selain itu alamat akun SMTP.
const pengirim = () => `"Logos LAB" <${process.env.MAIL_FROM || process.env.SMTP_USER}>`;

export const sendVerificationEmail = async (to: string, token: string) => {
  const siteUrl = alamatSitus();
  const verificationUrl = `${siteUrl}/api/auth/verify?token=${encodeURIComponent(token)}`;

  const mailOptions = {
    from: pengirim(),
    to,
    subject: 'Verifikasi Akun Logos LAB Anda',
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Selamat datang di Logos LAB!</h2>
        <p>Silakan klik tombol di bawah ini untuk memverifikasi alamat email Anda dan mengaktifkan akun Anda:</p>
        <a href="${verificationUrl}" style="display: inline-block; padding: 10px 20px; color: white; background-color: #2563eb; text-decoration: none; border-radius: 5px; margin-top: 15px;">Verifikasi Email</a>
        <p style="margin-top: 20px; font-size: 12px; color: #666;">Atau salin tautan ini ke browser Anda: <br> ${verificationUrl}</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Verification email sent to ${to}`);
  } catch (error) {
    console.error('Error sending email:', error);
    throw new Error('Failed to send verification email');
  }
};

// Email "Lupa password" (tahap 14). Isinya teks tetap; hanya tautan (token base64url) yang berubah.
export const sendResetPasswordEmail = async (to: string, token: string) => {
  const url = `${alamatSitus()}/reset-password?token=${encodeURIComponent(token)}`;
  await transporter.sendMail({
    from: pengirim(),
    to,
    subject: "Buat password baru Logos LAB",
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b;">
        <h2 style="color: #1A237E;">Buat password baru</h2>
        <p>Ada permintaan untuk membuat password baru bagi akun Logos LAB dengan email ini. Klik tombol di bawah. Tautan berlaku 1 jam dan hanya bisa dipakai sekali.</p>
        <a href="${url}" style="display: inline-block; padding: 10px 20px; color: white; background-color: #FF5722; text-decoration: none; border-radius: 8px; margin-top: 10px; font-weight: bold;">Buat Password Baru</a>
        <p style="margin-top: 20px; font-size: 12px; color: #64748B;">Atau salin tautan ini ke browser: <br> ${url}</p>
        <p style="font-size: 12px; color: #64748B;">Kalau kamu tidak meminta ini, abaikan email ini. Password lamamu tetap berlaku.</p>
      </div>
    `,
  });
};

// Akun yang dibuat dengan Google tidak punya password Logos LAB: beri tahu cara masuknya.
export const sendInfoAkunGoogleEmail = async (to: string) => {
  await transporter.sendMail({
    from: pengirim(),
    to,
    subject: "Cara masuk ke Logos LAB",
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b;">
        <h2 style="color: #1A237E;">Akunmu memakai Google</h2>
        <p>Ada permintaan untuk membuat password baru bagi email ini. Akun Logos LAB-mu dibuat dengan akun Google, jadi tidak punya password sendiri.</p>
        <p>Untuk masuk, buka <a href="${alamatSitus()}/" style="color: #1A237E;">Logos LAB</a>, klik <b>Masuk</b>, lalu klik ikon <b>Google</b>.</p>
        <p style="font-size: 12px; color: #64748B;">Kalau kamu tidak meminta ini, abaikan email ini.</p>
      </div>
    `,
  });
};
