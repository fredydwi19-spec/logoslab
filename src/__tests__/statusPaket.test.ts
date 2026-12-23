import { describe, expect, test } from "bun:test";
import { LABEL_STATUS, labelRiwayat, labelStatus, skripLabelStatus } from "../utils/statusPaket";
import { BUKU_PANDUAN } from "../utils/panduanTim";

describe("label status paket", () => {
  test("semua status di database punya nama Indonesia", () => {
    for (const kode of ["DRAFT", "REVIEW_PAKAR", "REVISI_PAKAR", "ACCEPTED_PAKAR", "REVIEW_KETUA", "REVISI_KETUA", "PUBLISHED", "UNPUBLISHED"]) {
      expect(labelStatus(kode)).not.toBe(kode.replace(/_/g, " "));
    }
    expect(labelStatus("REVIEW_PAKAR")).toBe("Ditinjau Pakar");
    expect(labelRiwayat("ACCEPT")).toBe("Disetujui");
  });

  test("kode tak dikenal dan kosong tetap aman", () => {
    expect(labelStatus("BARU_SEKALI")).toBe("BARU SEKALI");
    expect(labelStatus("toString")).toBe("toString");
    expect(labelStatus(null)).toBe("");
    expect(labelRiwayat(undefined)).toBe("");
  });

  test("skrip browser memberi hasil yang sama dengan server", () => {
    const isi = skripLabelStatus().replace(/^<script>|<\/script>$/g, "");
    const w: any = {};
    new Function("window", isi)(w);
    for (const kode of [...Object.keys(LABEL_STATUS), "BARU_SEKALI", "toString", ""]) expect(w.labelStatus(kode)).toBe(labelStatus(kode));
    expect(w.labelRiwayat("REVISI")).toBe(labelRiwayat("REVISI"));
  });

  test("Kamus istilah di Buku Panduan memakai nama status yang sama", () => {
    const tabel = BUKU_PANDUAN.find((b) => b.id === "istilah")!.blok.find((b) => b.jenis === "tabel" && b.judul === "Status paket dan materi");
    const nama = tabel && tabel.jenis === "tabel" ? tabel.baris.map((r) => r[0]) : [];
    expect(nama.sort()).toEqual(Object.values(LABEL_STATUS).sort());
  });
});
