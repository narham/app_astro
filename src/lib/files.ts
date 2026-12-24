import { supabase } from "@/integrations/supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;

function extOf(file: File): string {
  const raw = file.name.split(".").pop() ?? "";
  const ext = raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 5);
  return ext || "bin";
}

export function checkFile(file: File, allowPdf: boolean): string | null {
  if (file.size > MAX_BYTES) return "Ukuran berkas maksimal 5 MB";
  const ok = file.type.startsWith("image/") || (allowPdf && file.type === "application/pdf");
  return ok
    ? null
    : allowPdf
      ? "Berkas harus berupa gambar atau PDF"
      : "Berkas harus berupa gambar";
}

/** Mengunggah ke penyimpanan privat dan mengembalikan jalur berkasnya. */
export async function uploadPrivate(folder: string, prefix: string, file: File): Promise<string> {
  const path = `${folder}/${prefix}-${Date.now()}.${extOf(file)}`;
  const { error } = await supabase.storage
    .from("private-files")
    .upload(path, file, { contentType: file.type });
  if (error) throw new Error("Berkas gagal diunggah");
  return path;
}

/** Mengunggah gambar publik (galeri, sampul berita) dan mengembalikan alamat serta jalurnya. */
export async function uploadPublic(
  folder: string,
  file: File,
): Promise<{ url: string; path: string }> {
  const path = `${folder}/${Date.now()}-${Math.round(Math.random() * 1e6)}.${extOf(file)}`;
  const { error } = await supabase.storage
    .from("public-media")
    .upload(path, file, { contentType: file.type });
  if (error) throw new Error("Gambar gagal diunggah");
  return { url: `/api/public/media/${path}`, path };
}

export async function signedUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from("private-files").createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}
