import { z } from "zod";

const text = (max: number) => z.string().trim().max(max, `Maksimal ${max} karakter`);
const filePath = z.string().max(300).nullable();

export const ppdbSchema = z
  .object({
    id: z.string().uuid(),
    child_name: z.string().trim().min(2, "Nama calon pemain wajib diisi").max(100),
    birth_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib diisi")
      .refine((d) => new Date(d).getTime() < Date.now(), "Tanggal lahir tidak valid"),
    birth_place: z.string().trim().min(2, "Tempat lahir wajib diisi").max(100),
    gender: z.enum(["L", "P"]),
    position: text(50),
    nickname: text(100).optional().default(""),
    school: text(100),
    school_address: text(300).optional().default(""),
    school_grade: text(50).optional().default(""),
    height_cm: z.number().positive().max(300).nullable().optional().default(null),
    weight_kg: z.number().positive().max(300).nullable().optional().default(null),
    blood_type: text(10).optional().default(""),
    medical_history: text(500).optional().default(""),
    address: z.string().trim().min(5, "Alamat wajib diisi").max(300),
    parent_name: z.string().trim().min(2, "Nama orang tua wajib diisi").max(100),
    parent_occupation: text(100).optional().default(""),
    parent_email: z.string().trim().toLowerCase().email("Email tidak valid").max(255),
    parent_phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{8,20}$/, "Nomor telepon tidak valid"),
    payment_method: z.enum(["transfer", "langsung"]),
    photo_path: filePath,
    document_path: filePath,
    payment_proof_path: filePath,
  })
  .superRefine((v, ctx) => {
    for (const key of ["photo_path", "document_path", "payment_proof_path"] as const) {
      const p = v[key];
      if (p && (!p.startsWith(`ppdb/${v.id}/`) || p.includes(".."))) {
        ctx.addIssue({ code: "custom", path: [key], message: "Berkas tidak valid" });
      }
    }
  });

export type PpdbInput = z.infer<typeof ppdbSchema>;

export const statusLookupSchema = z.object({
  code: z.string().trim().min(6, "Kode pendaftaran wajib diisi").max(30),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib diisi"),
});

export const accountSchema = z.object({
  full_name: z.string().trim().min(2, "Nama wajib diisi").max(100),
  email: z.string().trim().toLowerCase().email("Email tidak valid").max(255),
  phone: z.string().trim().max(20),
  role: z.enum(["admin", "pelatih", "orang_tua"]),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(128),
});
