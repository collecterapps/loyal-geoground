import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const roleEnum = z.enum(["admin", "moderator", "user"]);

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admins only");
}

/** Admin creates a confirmed account with email + password and assigns roles. */
export const adminCreateUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        email: z.string().trim().email().max(160),
        password: z.string().min(8).max(72),
        fullName: z.string().trim().max(100).optional(),
        roles: z.array(roleEnum).min(1),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName ?? null },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not create user");
    const uid = created.user.id;
    const rows = Array.from(new Set(["user", ...data.roles])).map((role) => ({ user_id: uid, role: role as "admin" | "moderator" | "user" }));
    const { error: rErr } = await supabaseAdmin.from("user_roles").upsert(rows, { onConflict: "user_id,role" });
    if (rErr) throw new Error(rErr.message);
    return { id: uid };
  });

/** Admin replaces a user's roles. */
export const adminSetRolesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid(), roles: z.array(roleEnum) }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId && !data.roles.includes("admin")) throw new Error("You cannot remove your own admin role");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const roles = Array.from(new Set(["user", ...data.roles]));
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId).not("role", "in", `(${roles.join(",")})`);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .upsert(roles.map((role) => ({ user_id: data.userId, role: role as "admin" | "moderator" | "user" })), { onConflict: "user_id,role" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin sets a new password for any account. */
export const adminSetPasswordFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid(), password: z.string().min(8).max(72) }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: data.password });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
