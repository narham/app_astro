import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { accountSchema } from "./schemas";
import {
  acceptApplication,
  assertAdmin,
  ensureAccount,
  removeRole,
  setAccountStatus,
} from "./admin.server";

const roleEnum = z.enum(["admin", "pelatih", "orang_tua"]);

export const createAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => accountSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const res = await ensureAccount(data);
    return { email: res.email };
  });

export const updateAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        userId: z.string().uuid(),
        status: z.enum(["active", "rejected"]),
        role: roleEnum.nullable(),
      })
      .superRefine((value, ctx) => {
        if (value.status === "active" && value.role === null) {
          ctx.addIssue({
            code: "custom",
            path: ["role"],
            message: "Pilih peran sebelum menyetujui akun",
          });
        }
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId && data.status === "rejected") {
      throw new Error("Anda tidak dapat menolak akun sendiri");
    }
    await setAccountStatus(context.supabase, data.userId, data.status, data.role);
    return { ok: true };
  });

export const revokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), role: roleEnum }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId && data.role === "admin") {
      throw new Error("Anda tidak dapat mencabut peran admin dari akun sendiri");
    }
    await removeRole(data.userId, data.role);
    return { ok: true };
  });

export const acceptPpdb = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        applicationId: z.string().uuid(),
        ageGroupId: z.string().uuid(),
        adminNote: z.string().max(500).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    return acceptApplication(data.applicationId, data.ageGroupId, data.adminNote);
  });
