// Tes bank tanya-jawab Asaf di Rumah Ibadat Logos World (public/js/kota-asaf.js): tanpa server, database, maupun AI.
import { describe, it, expect } from "bun:test";
import { ASAF_QA, ASAF_TOPICS, findAsafAnswer, relatedAsaf, scrollListAnswer, normalizeAsk } from "../../public/js/kota-asaf.js";

describe("bank tanya-jawab Asaf", () => {
  it("setiap entri lengkap, id unik, dan topiknya terdaftar", () => {
    const ids = new Set<string>();
    const topics = new Set(ASAF_TOPICS.map((t) => t.key));
    for (const e of ASAF_QA) {
      expect(ids.has(e.id)).toBe(false);
      ids.add(e.id);
      expect(e.q.length).toBeGreaterThan(3);
      expect(e.k.length).toBeGreaterThan(0);
      if (!e.dyn) expect((e.a ?? "").length).toBeGreaterThan(20);
      if (e.t) expect(topics.has(e.t)).toBe(true);
    }
    for (const t of ASAF_TOPICS) expect(ASAF_QA.filter((e) => e.t === t.key).length).toBeGreaterThanOrEqual(8);
  });
  it("setiap pertanyaan menu menemukan jawabannya sendiri", () => {
    for (const e of ASAF_QA) expect(findAsafAnswer(e.q)?.id).toBe(e.id);
  });
  it("mengenali ketikan pemain, termasuk singkatan dan salah ketik ringan", () => {
    const cases: [string, string][] = [
      ["siapa yairus", "yairus"], ["12 murid yesus siapa aja", "dua-belas-murid"], ["halo asaf", "salam"],
      ["gulungan apa aja yg ada", "daftar-gulungan"], ["yesus lahir dimana", "lahir"], ["paulus dipenjara", "penjara-filipi"],
      ["cara naik ke lantai 2", "lantai-2"], ["apa itu sinagog", "apa-rumah-ibadat"], ["ceritain zakeus", "zakheus"],
      ["dimana lemari gulungan", "cara-baca"], ["kapan yesus naik ke surga", "naik-sorga"], ["Apa bedanya rumah ibadah dan Bait Allah?", "beda-bait-allah"],
    ];
    for (const [q, id] of cases) expect(findAsafAnswer(q)?.id).toBe(id);
  });
  it("tidak menjawab pertanyaan di luar topik", () => {
    for (const q of ["resep nasi goreng dong", "siapa presiden indonesia", "kerjain pr matematika", "roti", "   "]) expect(findAsafAnswer(q)).toBeNull();
  });
  it("menyarankan pertanyaan lain dari topik yang sama, tanpa yang sudah ditanyakan", () => {
    const petrus = ASAF_QA.find((e) => e.id === "petrus")!;
    const related = relatedAsaf(petrus, new Set(["paulus"]));
    expect(related.length).toBe(3);
    for (const e of related) { expect(e.t).toBe("tokoh"); expect(["petrus", "paulus"]).not.toContain(e.id); }
    expect(relatedAsaf(null).length).toBe(3);
  });
  it("menyusun daftar gulungan dari materi yang terbit", () => {
    expect(scrollListAnswer([])).toContain("masih kosong");
    const text = scrollListAnswer([{ title: "Perjalanan Paulus" }, { title: "Perumpamaan Yesus" }]);
    expect(text).toContain("ada 2 gulungan");
    expect(text).toContain("• Perjalanan Paulus");
  });
  it("merapikan teks ketikan", () => {
    expect(normalizeAsk("  Siapa YANG menulis Injilnya?? ")).toBe("siapa yang menulis injil");
  });
});
