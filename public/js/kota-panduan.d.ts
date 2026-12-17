export type LangkahPanduan = { icon: string; judul: string; teks: string; target?: string };
export function langkahPanduan(opsi: { loggedIn: boolean; sentuh: boolean }): LangkahPanduan[];
export function createPanduan(opsi: { loggedIn: boolean; selesai: boolean; onAntar?: () => void }): {
  autoStart(opsi?: { lewati?: boolean }): void;
  isOpen(): boolean;
};
