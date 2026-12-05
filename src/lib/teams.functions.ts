import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sendEmail, FROM } from "@/lib/contact.functions";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const ALLOWED_ORIGIN = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.lovable\.app|https:\/\/[a-z0-9-]+\.lovableproject\.com|http:\/\/localhost(:\d+)?)$/i;
const DAILY_INVITE_EMAILS = 20;

/**
 * Emails an existing, unused team invite to the address stored on that invite.
 * The recipient, team name and link all come from the database, never from the request,
 * and each admin can send a limited number of invite emails per day.
 */
export const sendTeamInviteEmailFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ inviteId: z.string().uuid(), origin: z.string().max(200).regex(ALLOWED_ORIGIN) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: inv } = await context.supabase
      .from("team_invites")
      .select("id,team_id,token,email,created_by,used_at,expires_at")
      .eq("id", data.inviteId)
      .maybeSingle();
    if (!inv || !inv.email || inv.used_at || new Date(inv.expires_at).getTime() < Date.now()) throw new Error("Invite not available");
    if (inv.created_by !== context.userId) throw new Error("Only the invite creator can email it");
    const { data: ok } = await context.supabase.rpc("is_team_admin", { _team: inv.team_id, _user: context.userId });
    if (!ok) throw new Error("Team admins only");
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const { count } = await context.supabase
      .from("team_invites")
      .select("id", { count: "exact", head: true })
      .eq("created_by", context.userId)
      .not("email", "is", null)
      .gte("created_at", since);
    if ((count ?? 0) > DAILY_INVITE_EMAILS) throw new Error("Daily invite email limit reached");
    const { data: team } = await context.supabase.from("teams").select("name").eq("id", inv.team_id).maybeSingle();
    const teamName = (team?.name ?? "").slice(0, 120);
    const link = `${data.origin}/invite/${encodeURIComponent(inv.token)}`;
    const html = `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7">
      <h2 style="color:#0b4f6c">دعوة للانضمام إلى فريق «${esc(teamName)}»</h2>
      <p>تمت دعوتك للانضمام إلى فريق على منصة Loyal GeoGround للاستكشاف الجيولوجي بالأقمار الصناعية.</p>
      <p><a href="${esc(link)}" style="background:#0b4f6c;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">قبول الدعوة</a></p>
      <p style="color:#666;font-size:12px">You have been invited to join the team "${esc(teamName)}" on Loyal GeoGround. Link: ${esc(link)}</p>
    </div>`;
    const r = await sendEmail({ from: FROM, to: [inv.email], subject: `دعوة للانضمام إلى فريق ${teamName} — Loyal GeoGround`, html });
    return { id: r.id ?? null };
  });
