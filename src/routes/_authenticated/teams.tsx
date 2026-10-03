import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, useMatchRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";
import { Loader2, Plus, Users } from "lucide-react";

export const Route = createFileRoute("/_authenticated/teams")({
  head: () => ({
    meta: [
      { title: "الفرق الميدانية — Loyal GeoGround" },
      { name: "description", content: "فرق الاستكشاف والبحث والمسوحات الميدانية: دعوات، رسائل وملفات في الوقت الفعلي." },
      { property: "og:title", content: "Field teams — Loyal GeoGround" },
      { property: "og:description", content: "Exploration, research and survey teams with real-time messaging and file sharing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TeamsPage,
});

const KINDS = [
  { v: "exploration", ar: "فريق استكشاف", en: "Exploration team" },
  { v: "research", ar: "فريق بحثي", en: "Research team" },
  { v: "survey", ar: "فريق مسوحات", en: "Survey team" },
  { v: "field_project", ar: "مشروع ميداني", en: "Field project" },
];
export function kindLabel(k: string, ar: boolean) {
  const x = KINDS.find((i) => i.v === k);
  return x ? (ar ? x.ar : x.en) : k;
}

type Team = { id: string; name: string; description: string | null; kind: string; created_at: string };

function TeamsPage() {
  const matchRoute = useMatchRoute();
  if (matchRoute({ to: "/teams/$id", fuzzy: true })) return <Outlet />;
  return <TeamsList />;
}

function TeamsList() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const { user, roles } = useAuth();
  const canCreate = roles.includes("admin") || roles.includes("moderator");
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [form, setForm] = useState({ name: "", description: "", kind: "exploration" });
  const [busy, setBusy] = useState(false);

  const load = () =>
    supabase
      .from("teams")
      .select("id,name,description,kind,created_at")
      .order("created_at", { ascending: false })
      .then(({ data }) => setTeams((data ?? []) as Team[]));
  useEffect(() => {
    void load();
  }, []);

  const create = async () => {
    if (!user || form.name.trim().length < 2) {
      toast.error(ar ? "أدخل اسم الفريق" : "Enter a team name");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("teams").insert({
      name: form.name.trim().slice(0, 120),
      description: form.description.trim().slice(0, 1000) || null,
      kind: form.kind,
      created_by: user.id,
    });
    setBusy(false);
    if (error) return void toast.error(error.message);
    setForm({ name: "", description: "", kind: "exploration" });
    toast.success(ar ? "تم إنشاء الفريق" : "Team created");
    void load();
  };

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold">
        <Users className="size-6 text-primary" />
        {ar ? "الفرق الميدانية" : "Field teams"}
      </h1>

      {canCreate ? (
        <Card className="mt-4">
          <CardContent className="space-y-3 p-5">
            <p className="font-semibold">{ar ? "إنشاء فريق جديد" : "Create a new team"}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input placeholder={ar ? "اسم الفريق" : "Team name"} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <select
                className="h-9 rounded-md border bg-background px-3 text-sm"
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value })}
              >
                {KINDS.map((k) => (
                  <option key={k.v} value={k.v}>
                    {ar ? k.ar : k.en}
                  </option>
                ))}
              </select>
            </div>
            <Textarea
              placeholder={ar ? "وصف المشروع أو المهمة الميدانية" : "Project / field mission description"}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <Button onClick={create} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {ar ? "إنشاء الفريق" : "Create team"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          {ar
            ? "إنشاء الفرق متاح للمشرفين والمطورين. يمكنك الانضمام إلى فريق عبر رابط دعوة."
            : "Team creation is available to admins and developers. You can join a team via an invite link."}
        </p>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {teams === null ? (
          <Loader2 className="mx-auto size-5 animate-spin" />
        ) : teams.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground sm:col-span-2">{ar ? "لا توجد فرق بعد." : "No teams yet."}</p>
        ) : (
          teams.map((tm) => (
            <Link key={tm.id} to="/teams/$id" params={{ id: tm.id }}>
              <Card className="h-full transition hover:border-primary/50 hover:shadow-md">
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-bold">{tm.name}</p>
                    <Badge variant="secondary">{kindLabel(tm.kind, ar)}</Badge>
                  </div>
                  {tm.description ? <p className="line-clamp-2 text-sm text-muted-foreground">{tm.description}</p> : null}
                  <p className="text-xs text-muted-foreground">{new Date(tm.created_at).toLocaleDateString(ar ? "ar" : "en")}</p>
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
    </AppShell>
  );
}
