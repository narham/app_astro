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

/** Membuat akun baru atau menggunakan kembali akun orang tua dari PPDB. */
export async function ensureAccount(input: {
  email: string;
  full_name: string;
  phone: string;
  role: AppRole;
  password?: string;
  reuseExisting?: boolean;
}) {
  const email = input.email.trim().toLowerCase();
  const { data: existing, error: findError } = await supabaseAdmin
    .from("profiles")
    .select("id,full_name,phone")
    .ilike("email", email.replace(/[%_\\]/g, "\\$&"))
    .maybeSingle();
  if (findError) throw new Error("Gagal memeriksa akun");
  if (existing && !input.reuseExisting) {
    throw new Error("Email sudah terdaftar. Pilih akun tersebut untuk menyetujui pendaftarannya.");
  }

  let userId = existing?.id ?? null;
  let tempPassword: string | null = null;
  let createdUser = false;
  if (!userId) {
    const password = input.password ?? makePassword();
    if (!input.password) tempPassword = password;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: input.full_name, phone: input.phone },
    });
    if (error || !data.user) {
      console.error("createUser", error?.message);
      throw new Error("Akun tidak dapat dibuat. Periksa kembali alamat email.");
    }
    userId = data.user.id;
    createdUser = true;
  }

  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({
      status: "active",
      full_name: existing?.full_name ? existing.full_name : input.full_name,
      phone: existing?.phone ? existing.phone : input.phone,
    })
    .eq("id", userId);
  if (profileError) {
    if (createdUser) await supabaseAdmin.auth.admin.deleteUser(userId);
    throw new Error("Gagal mengaktifkan akun");
  }
  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: userId, role: input.role }, { onConflict: "user_id,role", ignoreDuplicates: true });
  if (roleError) {
    if (createdUser) await supabaseAdmin.auth.admin.deleteUser(userId);
    throw new Error("Gagal memberi peran");
  }
  return { userId, tempPassword, email };
}

export async function setAccountStatus(userId: string, status: "active" | "rejected", role: AppRole | null) {
  const { data: profile, error: profileLookupError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (profileLookupError || !profile) throw new Error("Akun tidak ditemukan");

  if (status === "rejected") {
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({ status })
      .eq("id", userId)
      .select("id")
      .maybeSingle();
    if (updateError || !updated) throw new Error("Status akun gagal diperbarui");

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);
    if (roleError) throw new Error("Akun ditolak, tetapi role gagal dibersihkan");
    return;
  }
  if (!role) throw new Error("Pilih peran sebelum menyetujui akun");

  const { data: existingRoles, error: rolesError } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (rolesError) throw new Error("Gagal memeriksa peran akun");
  const alreadyHadRole = existingRoles?.some((item) => item.role === role) ?? false;

  const { error: roleError } = await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: userId, role }, { onConflict: "user_id,role", ignoreDuplicates: true });
  if (roleError) throw new Error("Gagal memberi peran akun");

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ status: "active" })
    .eq("id", userId)
    .select("id")
    .maybeSingle();
  if (updateError || !updated) {
    if (!alreadyHadRole) {
      const { error: rollbackError } = await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .eq("role", role);
      if (rollbackError) console.error("rollback account role", rollbackError.message);
    }
    throw new Error("Akun mendapat role, tetapi status gagal diaktifkan. Coba lagi.");
  }
}

export async function removeRole(userId: string, role: AppRole) {
  const { error } = await supabaseAdmin.from("user_roles").delete().eq("user_id", userId).eq("role", role);
  if (error) throw new Error("Gagal mencabut peran");
}

export async function acceptApplication(
  applicationId: string,
  ageGroupId: string,
  adminNote: string,
) {
  const { data: app, error } = await supabaseAdmin
    .from("ppdb_applications")
    .select("*")
    .eq("id", applicationId)
    .maybeSingle();
  if (error || !app) throw new Error("Pendaftaran tidak ditemukan");
  if (app.status !== "baru") throw new Error("Pendaftaran ini sudah diproses");

  let playerId: string | null = null;
  let copiedPhotoPath: string | null = null;
  let createdParentId: string | null = null;
  try {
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
    playerId = player.id;

    if (app.photo_path) {
      const ext = app.photo_path.split(".").pop() ?? "jpg";
      const target = `players/${player.id}/foto.${ext}`;
      const copy = await supabaseAdmin.storage.from("private-files").copy(app.photo_path, target);
      if (!copy.error) {
        copiedPhotoPath = target;
        const { error: photoError } = await supabaseAdmin
          .from("players")
          .update({ photo_path: target })
          .eq("id", player.id);
        if (photoError) throw new Error("Gagal menyimpan foto pemain");
      }
    }

    const account = await ensureAccount({
      email: app.parent_email,
      full_name: app.parent_name,
      phone: app.parent_phone,
      role: "orang_tua",
      reuseExisting: true,
    });
    if (account.tempPassword) createdParentId = account.userId;

    const { error: relationError } = await supabaseAdmin
      .from("parent_players")
      .upsert(
        { parent_id: account.userId, player_id: player.id },
        { onConflict: "parent_id,player_id", ignoreDuplicates: true },
      );
    if (relationError) throw new Error("Gagal menautkan akun orang tua dengan pemain");

    const { data: updatedApplication, error: updateError } = await supabaseAdmin
      .from("ppdb_applications")
      .update({ status: "diterima", player_id: player.id, admin_note: adminNote })
      .eq("id", applicationId)
      .eq("status", "baru")
      .select("id")
      .maybeSingle();
    if (updateError || !updatedApplication) {
      throw new Error("Pendaftaran berubah atau gagal diperbarui; proses penerimaan dibatalkan");
    }
    return { playerId: player.id, email: account.email, tempPassword: account.tempPassword };
  } catch (error) {
    if (playerId) {
      const { error: deletePlayerError } = await supabaseAdmin.from("players").delete().eq("id", playerId);
      if (deletePlayerError) console.error("rollback player", deletePlayerError.message);
    }
    if (copiedPhotoPath) {
      const { error: deletePhotoError } = await supabaseAdmin.storage
        .from("private-files")
        .remove([copiedPhotoPath]);
      if (deletePhotoError) console.error("rollback player photo", deletePhotoError.message);
    }
    if (createdParentId) {
      const { error: deleteParentError } = await supabaseAdmin.auth.admin.deleteUser(createdParentId);
      if (deleteParentError) console.error("rollback parent account", deleteParentError.message);
    }
    throw error;
  }
}
