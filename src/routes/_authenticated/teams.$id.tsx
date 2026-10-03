import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/teams/$id")({
  head: () => ({
    meta: [
      { title: "تفاصيل الفريق — Loyal GeoGround" },
      { name: "description", content: "أعضاء الفريق الميداني وإعداداته." },
      { property: "og:title", content: "Team details — Loyal GeoGround" },
      { property: "og:description", content: "Field team members and settings." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TeamPage,
});

type Member = { user_id: string; role: string; full_name: string | null; email: string | null };

function TeamPage() {
  const { id } = Route.useParams();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [name, setName] = useState("");
  const [members, setMembers] = useState<Member[]>([]);

  useEffect(() => {
    supabase.from("teams").select("name").eq("id", id).maybeSingle().then(({ data }) => setName(data?.name ?? ""));
    supabase.rpc("team_member_profiles", { _team: id }).then(({ data }) => setMembers((data ?? []) as Member[]));
  }, [id]);

  return (
    <AppShell>
      <Link to="/teams" className="text-sm text-primary">{ar ? "← الفرق" : "← Teams"}</Link>
      <h1 className="mt-2 text-2xl font-extrabold">{name}</h1>
      <Card className="mt-4">
        <CardContent className="space-y-2 p-5">
          <p className="font-semibold">{ar ? "الأعضاء" : "Members"}</p>
          {members.map((m) => (
            <div key={m.user_id} className="flex justify-between rounded-lg border p-2 text-sm">
              <span>{m.full_name || m.email}</span>
              <span className="text-muted-foreground">{m.role}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </AppShell>
  );
}
