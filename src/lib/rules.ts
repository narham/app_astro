// Aturan bisnis SSB yang diuji di src/test/rules.test.ts.

export type AttendanceStatus = "hadir" | "izin" | "sakit" | "alpa";

export function attendanceQrPlayerId(value: string): string | null {
  const playerId = /^astro-player:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.exec(
    value.trim(),
  )?.[1];
  return playerId?.toLowerCase() ?? null;
}

/** Usia menurut tahun kelahiran, seperti kelompok umur sepak bola (U-10 = lahir 10 tahun lalu atau kurang). */
export function ageByYear(birthDate: string, today: Date): number {
  const year = Number(birthDate.slice(0, 4));
  return today.getFullYear() - year;
}

/** Memilih kelompok umur terkecil yang masih memuat usia pemain, mis. usia 9 -> U-10. */
export function suggestAgeGroup(
  birthDate: string,
  today: Date,
  groupNames: string[],
): string | null {
  const age = ageByYear(birthDate, today);
  const limits = groupNames
    .map((name) => ({ name, limit: Number(name.replace(/[^0-9]/g, "")) }))
    .filter((g) => Number.isFinite(g.limit) && g.limit > 0)
    .sort((a, b) => a.limit - b.limit);
  const match = limits.find((g) => age <= g.limit);
  return match ? match.name : null;
}

export function attendanceSummary(statuses: string[]) {
  const count = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
  for (const s of statuses) {
    if (s === "hadir" || s === "izin" || s === "sakit" || s === "alpa") count[s] += 1;
  }
  const total = statuses.length;
  const persenHadir = total === 0 ? 0 : Math.round((count.hadir / total) * 100);
  return { ...count, total, persenHadir };
}

export function assessmentAverage(a: {
  teknik: number;
  fisik: number;
  taktik: number;
  sikap: number;
}): number {
  return Math.round((a.teknik + a.fisik + a.taktik + a.sikap) / 4);
}

/** Bukti transfer yang diunggah menunggu pemeriksaan admin; selain itu pembayaran belum tercatat. */
export function initialPaymentStatus(
  method: "transfer" | "langsung",
  proofPath: string | null | undefined,
): "belum" | "menunggu_verifikasi" {
  return method === "transfer" && proofPath ? "menunggu_verifikasi" : "belum";
}

export type AppRole = "admin" | "pelatih" | "orang_tua";

/** Akun baru tidak punya akses sampai admin menyetujui dan memberi peran. */
export function canEnterWorkspace(status: string, roles: AppRole[]): boolean {
  return status === "active" && roles.length > 0;
}
