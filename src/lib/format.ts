import { format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";

export function rupiah(amount: number): string {
  return "Rp " + new Intl.NumberFormat("id-ID").format(amount);
}

export function tanggal(value: string | null | undefined, pattern = "d MMMM yyyy"): string {
  if (!value) return "-";
  try {
    return format(parseISO(value), pattern, { locale: localeId });
  } catch {
    return value;
  }
}

export function bulan(value: string): string {
  return tanggal(value, "MMMM yyyy");
}

export function jam(value: string): string {
  return value.slice(0, 5);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

export const ATTENDANCE_LABEL: Record<"hadir" | "izin" | "sakit" | "alpa", string> = {
  hadir: "Hadir",
  izin: "Izin",
  sakit: "Sakit",
  alpa: "Alpa",
};

export const FEE_STATUS_LABEL: Record<string, string> = {
  belum_bayar: "Belum bayar",
  menunggu_verifikasi: "Menunggu verifikasi",
  lunas: "Lunas",
};

export const PPDB_STATUS_LABEL: Record<string, string> = {
  baru: "Sedang diperiksa",
  diterima: "Diterima",
  ditolak: "Ditolak",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  belum: "Belum dibayar",
  menunggu_verifikasi: "Menunggu verifikasi",
  lunas: "Lunas",
};

export const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  pelatih: "Pelatih",
  orang_tua: "Orang tua",
};

export const ACCOUNT_STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu persetujuan",
  active: "Aktif",
  rejected: "Ditolak",
};
