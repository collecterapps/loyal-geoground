import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Admin-only directory of users and their roles (verified server-side). */
export const adminDirectoryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Admins only");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: users }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id,email,full_name"),
      supabaseAdmin.from("user_roles").select("user_id,role"),
    ]);

    return {
      users: (users ?? []) as { id: string; email: string | null; full_name: string | null }[],
      roles: (roles ?? []) as { user_id: string; role: string }[],
    };
  });
