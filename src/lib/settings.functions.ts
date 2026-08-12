import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Sentinel Hub key status (admin only). */
export const sentinelStatusFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Admins only");
    const { verifySentinelKeys } = await import("./geo/settings.server");
    const status = await verifySentinelKeys();
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("app_settings")
        .update({ sentinel_status: status.valid ? "valid" : status.message.slice(0, 200), sentinel_checked_at: status.checkedAt })
        .eq("id", true);
    } catch {
      /* status persistence is best-effort */
    }
    return status;
  });

/** Save new Sentinel Hub credentials and immediately validate them (admin only). */
export const saveSentinelKeysFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        clientId: z.string().trim().min(6).max(200),
        clientSecret: z.string().trim().min(6).max(400),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Admins only");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert({ id: true, sentinel_client_id: data.clientId, sentinel_client_secret: data.clientSecret, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);

    const { verifySentinelKeys } = await import("./geo/settings.server");
    const status = await verifySentinelKeys();
    await supabaseAdmin
      .from("app_settings")
      .update({ sentinel_status: status.valid ? "valid" : status.message.slice(0, 200), sentinel_checked_at: status.checkedAt })
      .eq("id", true);
    return status;
  });
