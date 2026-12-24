import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const privatePathSchema = z.string().min(5).max(300);

export const cleanupPpdbUpload = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ id: z.string().uuid(), path: privatePathSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const prefix = `ppdb/${data.id}/`;
    const fileName = data.path.slice(prefix.length);
    if (
      !data.path.startsWith(prefix) ||
      !/^(pasfoto|dokumen|bukti-transfer)-\d+\.[a-z0-9]{1,5}$/.test(fileName)
    ) {
      return { ok: false as const };
    }

    const { data: application, error } = await supabaseAdmin
      .from("ppdb_applications")
      .select("photo_path,document_path,payment_proof_path")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error("Berkas gagal dibersihkan");
    if (
      application &&
      [application.photo_path, application.document_path, application.payment_proof_path].includes(
        data.path,
      )
    ) {
      return { ok: false as const };
    }

    const { error: removeError } = await supabaseAdmin.storage
      .from("private-files")
      .remove([data.path]);
    return { ok: !removeError };
  });

export const cleanupFeeProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ invoiceId: z.string().uuid(), path: privatePathSchema }).parse(data),
  )
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`fees/${data.invoiceId}/`)) return { ok: false as const };
    const { data: invoice, error } = await context.supabase
      .from("fee_invoices")
      .select("proof_path")
      .eq("id", data.invoiceId)
      .maybeSingle();
    if (error || !invoice || invoice.proof_path === data.path) return { ok: false as const };

    const { error: removeError } = await supabaseAdmin.storage
      .from("private-files")
      .remove([data.path]);
    return { ok: !removeError };
  });
