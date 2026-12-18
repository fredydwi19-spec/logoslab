// Gedung permainan di Logos World (dipakai halaman depan dan halaman "Gedung Permainan" pemain).
// Soalnya dari Bank Soal: Paket Soal terbit susunan tim, ditambah soal Bank lama yang belum dikelompokkan.
export type GedungKota = { name: string; bentuk: string; icon: string; tempat: string; desc: string };

export const GEDUNG_KOTA: GedungKota[] = [
  { name: "Penjaga Gerbang", bentuk: "Quiz", icon: "bi-shield-check", tempat: "Keempat gerbang kota",
    desc: "Jawab 5 soal di setiap gerbang untuk mendapat cap di surat jalan. Ada juga latihan per tema." },
  { name: "Menara Pantau", bentuk: "Quiz", icon: "bi-door-closed-fill", tempat: "Barat laut Pasar Kota",
    desc: "Daki menara dengan memilih pintu jawaban yang benar, melawan bot atau bersama teman." },
  { name: "Arena Duel", bentuk: "Quiz", icon: "bi-lightning-charge-fill", tempat: "Pasar Kota",
    desc: "Jawab 10 soal, lalu tantang temanmu menjawab soal yang sama. Pemenang mendapat XP." },
  { name: "Tembok Nehemia", bentuk: "Fill the Blank", icon: "bi-bricks", tempat: "Tembok barat kota",
    desc: "Lengkapi kata yang hilang dalam ayat untuk memasang batu dan membangun tembok bersama." },
  { name: "Lingkaran Ahli Taurat", bentuk: "Teka-Teki Silang", icon: "bi-people-fill", tempat: "Serambi Bait Allah",
    desc: "Berdiskusi dengan para ahli Taurat: jawab pertanyaan mereka dan tebak topik diskusi." },
  { name: "Gulungan Rusak", bentuk: "Word Search", icon: "bi-grid-3x3-gap-fill", tempat: "Rumah Penyalin",
    desc: "Berjalan di lantai huruf untuk menemukan kata-kata yang hilang dari gulungan." },
];
