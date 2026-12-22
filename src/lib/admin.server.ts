import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { AppRole } from "./rules";

export async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Hanya admin yang dapat melakukan tindakan ini");
}

function makePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length] ?? "x";
  return out;
}

/** Mengaktifkan akun yang sudah ada untuk email itu, atau membuat akun baru dengan kata sandi sementara. */
export async function ensureAccount(input: { email: string; full_name: string; phone: string; role: AppRole }) {
  const email = input.email.trim().toLowerCase();
  const { data: existing, error: findError } = await supabaseAdmin
    .from("profiles")
    .select("id,full_name,phone")
    .ilike("email", email.replace(/[%_\\]/g, "\\$&"))
    .maybeSingle();
  if (findError) throw new Error("Gagal memeriksa akun");

  let userId = existing?.id ?? null;
  let tempPassword: string | null = null;
  if (!userId) {
    tempPassword = makePassword();
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { full_name: input.full_name, phone: input.phone },
    });
    if (error || !data.user) {
      console.error("createUser", error?.message);
      throw new Error("Akun tidak dapat dibuat. Periksa kembali alamat email.");
    }
    userId = data.user.id;
  }

  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({
      status: "active",
      full_name: existing?.full_name ? existing.full_name : input.full_name,
      phone: existing?.phone ? existing.phone : input.phone,
    })
    .eq("id", userId);
  if (profileError) throw new Error("Gagal mengaktifkan akun");
  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: userId, role: input.role }, { onConflict: "user_id,role", ignoreDuplicates: true });
  if (roleError) throw new Error("Gagal memberi peran");
  return { userId, tempPassword, email };
}

export async function setAccountStatus(userId: string, status: "active" | "rejected", role: AppRole | null) {
  const { error } = await supabaseAdmin.from("profiles").update({ status }).eq("id", userId);
  if (error) throw new Error("Gagal memperbarui akun");
  if (status === "rejected") {
    await supabaseAdmin.from("user_roles").delete().eq("user_id", userId);
    return;
  }
  if (role) {
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (roleError) throw new Error("Gagal memberi peran");
  }
}

export async function removeRole(userId: string, role: AppRole) {
  const { error } = await supabaseAdmin.from("user_roles").delete().eq("user_id", userId).eq("role", role);
  if (error) throw new Error("Gagal mencabut peran");
}

export async function acceptApplication(applicationId: string, ageGroupId: string) {
  const { data: app, error } = await supabaseAdmin
    .from("ppdb_applications")
    .select("*")
    .eq("id", applicationId)
    .maybeSingle();
  if (error || !app) throw new Error("Pendaftaran tidak ditemukan");
  if (app.status !== "baru") throw new Error("Pendaftaran ini sudah diproses");

  const { data: player, error: playerError } = await supabaseAdmin
    .from("players")
    .insert({
      full_name: app.child_name,
      birth_date: app.birth_date,
      birth_place: app.birth_place,
      gender: app.gender,
      position: app.position,
      school: app.school,
      address: app.address,
      age_group_id: ageGroupId,
    })
    .select("id")
    .single();
  if (playerError || !player) throw new Error("Gagal membuat data pemain");

  if (app.photo_path) {
    const ext = app.photo_path.split(".").pop() ?? "jpg";
    const target = `players/${player.id}/foto.${ext}`;
    const copy = await supabaseAdmin.storage.from("private-files").copy(app.photo_path, target);
    if (!copy.error) await supabaseAdmin.from("players").update({ photo_path: target }).eq("id", player.id);
  }

  const account = await ensureAccount({
    email: app.parent_email,
    full_name: app.parent_name,
    phone: app.parent_phone,
    role: "orang_tua",
  });
  await supabaseAdmin
    .from("parent_players")
    .upsert(
      { parent_id: account.userId, player_id: player.id },
      { onConflict: "parent_id,player_id", ignoreDuplicates: true },
    );
  const { error: updateError } = await supabaseAdmin
    .from("ppdb_applications")
    .update({ status: "diterima", player_id: player.id })
    .eq("id", applicationId);
  if (updateError) throw new Error("Pemain dibuat, tetapi status pendaftaran gagal diperbarui");
  return { playerId: player.id, email: account.email, tempPassword: account.tempPassword };
}
