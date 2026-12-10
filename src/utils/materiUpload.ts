import { mkdir, readdir, rm, unlink } from "node:fs/promises";

// Lampiran materi disimpan sebagai file di public/uploads/materi/<id proyek>/<nama acak>.<ext>,
// bukan sebagai teks base64 di database. Nama file dibuat ulang oleh server.
const UPLOAD_ROOT = "public/uploads/materi";
const MB = 1024 * 1024;

export type MateriFileType = "IMAGE" | "PDF" | "PPT" | "VIDEO";

type FileRule = { contentType: MateriFileType; maxBytes: number; matches: (head: Uint8Array) => boolean };

const startsWith = (head: Uint8Array, bytes: number[], offset = 0) => bytes.every((b, i) => head[offset + i] === b);
const ascii = (text: string) => [...text].map(c => c.charCodeAt(0));

// Jenis file yang boleh diunggah, menurut ekstensi. Isi awal file (magic bytes) juga dicek,
// jadi file HTML/skrip yang namanya diganti menjadi .pdf tetap ditolak.
const FILE_RULES: Record<string, FileRule> = {
  png: { contentType: "IMAGE", maxBytes: 5 * MB, matches: h => startsWith(h, [0x89, 0x50, 0x4e, 0x47]) },
  jpg: { contentType: "IMAGE", maxBytes: 5 * MB, matches: h => startsWith(h, [0xff, 0xd8, 0xff]) },
  webp: { contentType: "IMAGE", maxBytes: 5 * MB, matches: h => startsWith(h, ascii("RIFF")) && startsWith(h, ascii("WEBP"), 8) },
  gif: { contentType: "IMAGE", maxBytes: 5 * MB, matches: h => startsWith(h, ascii("GIF8")) },
  pdf: { contentType: "PDF", maxBytes: 20 * MB, matches: h => startsWith(h, ascii("%PDF")) },
  ppt: { contentType: "PPT", maxBytes: 30 * MB, matches: h => startsWith(h, [0xd0, 0xcf, 0x11, 0xe0]) },
  pptx: { contentType: "PPT", maxBytes: 30 * MB, matches: h => startsWith(h, [0x50, 0x4b, 0x03, 0x04]) },
  mp4: { contentType: "VIDEO", maxBytes: 100 * MB, matches: h => startsWith(h, ascii("ftyp"), 4) },
  webm: { contentType: "VIDEO", maxBytes: 100 * MB, matches: h => startsWith(h, [0x1a, 0x45, 0xdf, 0xa3]) },
};

const extensionOf = (fileName: string) => {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  return ext === "jpeg" ? "jpg" : ext;
};

const formatMb = (bytes: number) => `${Math.round(bytes / MB)} MB`;

// Jenis lampiran yang boleh dipakai tiap jenis materi
export function allowedFileTypes(materiType: string | null): MateriFileType[] {
  return materiType === "VIDEO" ? ["VIDEO"] : ["IMAGE", "PDF", "PPT"];
}

// Periksa dan simpan satu file unggahan. Mengembalikan data lampiran, atau pesan error.
export async function saveMateriFile(projectId: number, file: File, allowed: MateriFileType[]):
  Promise<{ error: string } | { contentType: MateriFileType; fileUrl: string; fileName: string; fileSize: number }> {
  const ext = extensionOf(file.name);
  const rule = FILE_RULES[ext];
  if (!rule || !allowed.includes(rule.contentType)) {
    const names = allowed.includes("VIDEO") ? "MP4 atau WebM" : "PDF, PPT/PPTX, PNG, JPG, WebP, atau GIF";
    return { error: `"${file.name}": jenis file tidak diizinkan. Gunakan ${names}.` };
  }
  if (file.size === 0) return { error: `"${file.name}": file kosong.` };
  if (file.size > rule.maxBytes) {
    return { error: `"${file.name}": ukuran ${formatMb(file.size)} melebihi batas ${formatMb(rule.maxBytes)}.` };
  }
  // Hanya 16 byte pertama yang dibaca untuk dicek
  // (tipe Blob bawaan proyek belum mencantumkan slice, padahal Bun mendukungnya)
  const head = new Uint8Array(await (file as any).slice(0, 16).arrayBuffer());
  if (!rule.matches(head)) return { error: `"${file.name}": isi file tidak sesuai dengan jenisnya (.${ext}).` };

  const storedName = `${crypto.randomUUID()}.${ext}`;
  await mkdir(`${UPLOAD_ROOT}/${projectId}`, { recursive: true });
  await Bun.write(`${UPLOAD_ROOT}/${projectId}/${storedName}`, file);
  return {
    contentType: rule.contentType,
    fileUrl: `/public/uploads/materi/${projectId}/${storedName}`,
    fileName: file.name.slice(0, 255),
    fileSize: file.size,
  };
}

// Alamat lampiran yang sah untuk proyek ini: dibuat oleh saveMateriFile, filenya ada, dan jenisnya cocok
export async function isValidMateriFileUrl(projectId: number, fileUrl: string, contentType: string): Promise<boolean> {
  const match = fileUrl.match(/^\/public\/uploads\/materi\/(\d+)\/([0-9a-f-]{36})\.([a-z0-9]+)$/);
  if (!match || Number(match[1]) !== projectId) return false;
  const rule = FILE_RULES[match[3]!];
  if (!rule || rule.contentType !== contentType) return false;
  return Bun.file(`${UPLOAD_ROOT}/${projectId}/${match[2]}.${match[3]}`).exists();
}

// Hapus file di folder proyek yang tidak lagi dipakai (dihapus dari daftar, atau unggahan yang tidak jadi disimpan)
export async function removeUnusedMateriFiles(projectId: number, usedUrls: string[]): Promise<void> {
  const folder = `${UPLOAD_ROOT}/${projectId}`;
  const used = new Set(usedUrls.map(url => url.split("/").pop()));
  let names: string[] = [];
  try { names = await readdir(folder); } catch { return; }
  await Promise.all(names.filter(name => !used.has(name)).map(name => unlink(`${folder}/${name}`).catch(() => {})));
}

// Hapus seluruh folder lampiran saat proyek dihapus
export async function removeMateriFolder(projectId: number): Promise<void> {
  await rm(`${UPLOAD_ROOT}/${Number(projectId)}`, { recursive: true, force: true });
}
