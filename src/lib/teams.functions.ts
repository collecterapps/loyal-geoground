import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sendEmail, FROM } from "@/lib/contact.functions";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Emails a team invite link (team admins only). */
export const sendTeamInviteEmailFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        teamId: z.string().uuid(),
        email: z.string().trim().email().max(160),
        link: z.string().url().max(500),
        teamName: z.string().max(120),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("is_team_admin", { _team: data.teamId, _user: context.userId });
    if (!ok) throw new Error("Team admins only");
    if (!data.link.startsWith("https://") && !data.link.startsWith("http://localhost")) throw new Error("Invalid link");
    const html = `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7">
      <h2 style="color:#0b4f6c">دعوة للانضمام إلى فريق «${esc(data.teamName)}»</h2>
      <p>تمت دعوتك للانضمام إلى فريق على منصة Loyal GeoGround للاستكشاف الجيولوجي بالأقمار الصناعية.</p>
      <p><a href="${esc(data.link)}" style="background:#0b4f6c;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">قبول الدعوة</a></p>
      <p style="color:#666;font-size:12px">You have been invited to join the team "${esc(data.teamName)}" on Loyal GeoGround. Link: ${esc(data.link)}</p>
    </div>`;
    const r = await sendEmail({ from: FROM, to: [data.email], subject: `دعوة للانضمام إلى فريق ${data.teamName} — Loyal GeoGround`, html });
    return { id: r.id ?? null };
  });
