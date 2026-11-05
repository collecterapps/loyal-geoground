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

/** Admin-only records (all explorations or the activity log) filtered by date range and user email. */
export const adminRecordsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: "explorations" | "activity"; from?: string; to?: string; email?: string }) => {
    if (d.kind !== "explorations" && d.kind !== "activity") throw new Error("bad kind");
    return d;
  })
  .handler(async ({ context, data }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Admins only");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profiles } = await supabaseAdmin.from("profiles").select("id,email,full_name");
    const people = new Map((profiles ?? []).map((p) => [p.id, p]));
    let userId: string | null = null;
    if (data.email?.trim()) {
      const hit = (profiles ?? []).find((p) => (p.email ?? "").toLowerCase() === data.email!.trim().toLowerCase());
      if (!hit) return { rows: [] as Record<string, string | number | null>[] };
      userId = hit.id;
    }
    const table = data.kind === "explorations" ? "explorations" : "activity_log";
    let q = supabaseAdmin.from(table).select("*").order("created_at", { ascending: false }).limit(5000);
    if (data.from) q = q.gte("created_at", `${data.from}T00:00:00Z`);
    if (data.to) q = q.lte("created_at", `${data.to}T23:59:59Z`);
    if (userId) q = q.eq("user_id", userId);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return {
      rows: (rows ?? []).map((row) => { // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const r = row as any;
        const p = people.get(r.user_id as string);
        return {
          name: p?.full_name ?? null,
          email: p?.email ?? null,
          action: (data.kind === "explorations" ? r.tool : r.action) as string,
          title: (data.kind === "explorations" ? r.title : r.entity) as string | null,
          site: (r.site ?? r.region ?? null) as string | null,
          latitude: (r.latitude ?? null) as number | null,
          longitude: (r.longitude ?? null) as number | null,
          created_at: r.created_at as string,
          notes: (data.kind === "explorations" ? r.notes : r.details) as string | null,
          status: (r.status ?? null) as string | null,
        };
      }),
    };
  });
