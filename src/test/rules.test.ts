import { describe, expect, it } from "vitest";
import {
  attendanceQrPlayerId,
  attendanceSummary,
  canEnterWorkspace,
  initialPaymentStatus,
  suggestAgeGroup,
} from "@/lib/rules";
import { accountSchema, ppdbSchema } from "@/lib/schemas";

const groups = ["U-8", "U-10", "U-12", "U-14", "U-16"];
const today = new Date("2026-12-22T00:00:00Z");

describe("kelompok umur", () => {
  it("menempatkan pemain di kelompok terkecil yang memuat usianya", () => {
    expect(suggestAgeGroup("2017-05-01", today, groups)).toBe("U-10");
    expect(suggestAgeGroup("2018-01-01", today, groups)).toBe("U-8");
    expect(suggestAgeGroup("2014-08-17", today, groups)).toBe("U-12");
  });
  it("tidak memberi kelompok bila usia melewati kelompok tertua", () => {
    expect(suggestAgeGroup("2005-01-01", today, groups)).toBeNull();
  });
});

describe("absensi", () => {
  it("menerima QR pemain dengan format yang ditetapkan", () => {
    expect(attendanceQrPlayerId("astro-player:AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA")).toBe(
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    );
    expect(attendanceQrPlayerId("bukan-qr")).toBeNull();
    expect(attendanceQrPlayerId("astro-player:123")).toBeNull();
  });

  it("menghitung rekap hadir, izin, sakit, alpa", () => {
    const s = attendanceSummary(["hadir", "hadir", "izin", "alpa"]);
    expect(s).toMatchObject({ hadir: 2, izin: 1, sakit: 0, alpa: 1, total: 4, persenHadir: 50 });
  });

  it("memasukkan pemain yang belum scan ke denominator tanpa memberi status alpa", () => {
    const s = attendanceSummary(["hadir", "belum_scan", "izin"]);
    expect(s).toMatchObject({ hadir: 1, izin: 1, alpa: 0, total: 3, persenHadir: 33 });
  });
});

describe("pembayaran PPDB", () => {
  it("bukti transfer menunggu pemeriksaan admin", () => {
    expect(initialPaymentStatus("transfer", "ppdb/x/bukti.jpg")).toBe("menunggu_verifikasi");
  });
  it("tanpa bukti atau bayar langsung di SSB tetap belum dibayar", () => {
    expect(initialPaymentStatus("transfer", null)).toBe("belum");
    expect(initialPaymentStatus("langsung", "ppdb/x/bukti.jpg")).toBe("belum");
  });
});

describe("akses ruang internal", () => {
  it("akun yang belum disetujui tidak bisa masuk", () => {
    expect(canEnterWorkspace("pending", [])).toBe(false);
    expect(canEnterWorkspace("pending", ["orang_tua"])).toBe(false);
    expect(canEnterWorkspace("rejected", ["orang_tua"])).toBe(false);
  });
  it("akun aktif dengan peran bisa masuk", () => {
    expect(canEnterWorkspace("active", ["orang_tua"])).toBe(true);
  });
});

describe("formulir PPDB", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const base = {
    id,
    child_name: "Andi Pratama",
    birth_date: "2016-03-12",
    birth_place: "Makassar",
    gender: "L",
    position: "Gelandang",
    school: "SD Contoh",
    nickname: "Andi",
    school_address: "Jl. Sekolah No. 2",
    school_grade: "Kelas 4",
    height_cm: 130,
    weight_kg: 30,
    blood_type: "O",
    medical_history: "Tidak ada",
    address: "Jl. Contoh No. 1, Makassar",
    parent_name: "Budi Pratama",
    parent_occupation: "Wiraswasta",
    parent_email: "budi@example.com",
    parent_phone: "081234567890",
    payment_method: "transfer",
    photo_path: null,
    document_path: null,
    payment_proof_path: `ppdb/${id}/bukti-1.jpg`,
  };
  it("menerima data yang lengkap", () => {
    expect(ppdbSchema.safeParse(base).success).toBe(true);
  });
  it("menolak berkas yang bukan milik pendaftaran itu", () => {
    expect(
      ppdbSchema.safeParse({ ...base, payment_proof_path: "ppdb/orang-lain/bukti.jpg" }).success,
    ).toBe(false);
  });
  it("menolak email dan nomor telepon yang tidak valid", () => {
    expect(ppdbSchema.safeParse({ ...base, parent_email: "bukan-email" }).success).toBe(false);
    expect(ppdbSchema.safeParse({ ...base, parent_phone: "abc" }).success).toBe(false);
  });
});

describe("pembuatan akun admin", () => {
  const base = {
    full_name: "Pelatih Astro",
    email: "pelatih@example.com",
    phone: "081234567890",
    role: "pelatih",
    password: "sandi-kuat-123",
  };

  it("menerima password minimal delapan karakter", () => {
    expect(accountSchema.safeParse(base).success).toBe(true);
  });

  it("menolak password yang terlalu pendek", () => {
    expect(accountSchema.safeParse({ ...base, password: "pendek" }).success).toBe(false);
  });
});
