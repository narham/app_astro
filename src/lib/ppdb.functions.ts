import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { publicClient } from "./public-client.server";
import { ppdbSchema, statusLookupSchema } from "./schemas";
import { initialPaymentStatus } from "./rules";

function makeRegCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length] ?? "X";
  return `PPDB-${new Date().getFullYear()}-${out}`;
}

export const submitPpdb = createServerFn({ method: "POST" })
  .inputValidator((d) => ppdbSchema.parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: settings, error: settingsError } = await sb
      .from("site_settings")
      .select("ppdb_open,registration_fee")
      .eq("id", true)
      .maybeSingle();
    if (settingsError || !settings) {
      return { ok: false as const, error: "Pendaftaran sementara tidak dapat diproses." };
    }
    if (!settings.ppdb_open) {
      return { ok: false as const, error: "Pendaftaran sedang ditutup." };
    }
    const reg_code = makeRegCode();
    const { error } = await sb.from("ppdb_applications").insert({
      ...data,
      reg_code,
      registration_fee: settings.registration_fee,
      payment_status: initialPaymentStatus(data.payment_method, data.payment_proof_path),
    });
    if (error) {
      console.error("submitPpdb", error.message);
      return { ok: false as const, error: "Pendaftaran gagal disimpan. Silakan coba lagi." };
    }
    return {
      ok: true as const,
      reg_code,
      registration_fee: settings.registration_fee,
      created_at: new Date().toISOString(),
    };
  });

export const checkPpdbStatus = createServerFn({ method: "POST" })
  .inputValidator((d) => statusLookupSchema.parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const args = { _code: data.code, _birth_date: data.birth_date };
    const [status, appId] = await Promise.all([
      sb.rpc("ppdb_status", args),
      sb.rpc("ppdb_app_id", args),
    ]);
    const row = status.data?.[0];
    if (status.error || !row || !appId.data) return { found: false as const };
    return { found: true as const, id: appId.data, ...row };
  });

export const attachPpdbProof = createServerFn({ method: "POST" })
  .inputValidator((d) => statusLookupSchema.extend({ path: z.string().min(5).max(300) }).parse(d))
  .handler(async ({ data }) => {
    const { data: ok, error } = await publicClient().rpc("ppdb_attach_proof", {
      _code: data.code,
      _birth_date: data.birth_date,
      _path: data.path,
    });
    return { ok: !error && ok === true };
  });
