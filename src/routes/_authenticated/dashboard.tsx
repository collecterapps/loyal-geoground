import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { adminDirectoryFn } from "@/lib/admin.functions";
import { useT } from "@/lib/i18n";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "لوحة التحكم — Loyal GeoGround" },
      { name: "description", content: "إدارة المشرفين والصلاحيات وإعدادات SEO لمنصة Loyal GeoGround." },
      { property: "og:title", content: "Dashboard — Loyal GeoGround" },
      { property: "og:description", content: "Admins, permissions and SEO settings." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

type Seo = { site_title: string; site_description: string; keywords: string; robots: string };

function DashboardPage() {
  const t = useT();
  const { isAdmin, loading } = useAuth();
  const [users, setUsers] = useState<{ id: string; email: string | null; full_name: string | null }[]>([]);
  const [roles, setRoles] = useState<{ user_id: string; role: string }[]>([]);
  const [seo, setSeo] = useState<Seo>({ site_title: "", site_description: "", keywords: "", robots: "index, follow" });

  useEffect(() => {
    if (!isAdmin) return;
    adminDirectoryFn()
      .then((d) => {
        setUsers(d.users);
        setRoles(d.roles);
      })
      .catch(() => {
        setUsers([]);
        setRoles([]);
      });
    supabase
      .from("seo_settings")
      .select("site_title,site_description,keywords,robots")
      .maybeSingle()
      .then(({ data }) => data && setSeo(data));
  }, [isAdmin]);

  const saveSeo = async () => {
    const { error } = await supabase.from("seo_settings").update(seo).eq("id", true);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("saved"));
  };

  if (loading) return <AppShell>...</AppShell>;
  if (!isAdmin)
    return (
      <AppShell>
        <p className="py-20 text-center text-sm text-muted-foreground">{t("adminOnly")}</p>
      </AppShell>
    );

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("dashboard")}</h1>

      <Card className="mt-4">
        <CardContent className="space-y-3 p-5">
          <p className="font-semibold">{t("admins")}</p>
          {users.map((u) => (
            <div key={u.id} className="flex items-center justify-between border-b pb-2 text-sm last:border-0">
              <div>
                <p className="font-medium">{u.full_name ?? u.email}</p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </div>
              <div className="flex gap-1">
                {roles
                  .filter((r) => r.user_id === u.id)
                  .map((r) => (
                    <Badge key={r.role} variant={r.role === "admin" ? "default" : "secondary"}>
                      {r.role}
                    </Badge>
                  ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardContent className="space-y-3 p-5">
          <p className="font-semibold">{t("seo")}</p>
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={seo.site_title} onChange={(e) => setSeo({ ...seo, site_title: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              value={seo.site_description}
              onChange={(e) => setSeo({ ...seo, site_description: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Keywords</Label>
            <Input value={seo.keywords} onChange={(e) => setSeo({ ...seo, keywords: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Robots</Label>
            <Input value={seo.robots} onChange={(e) => setSeo({ ...seo, robots: e.target.value })} />
          </div>
          <Button onClick={saveSeo}>{t("save")}</Button>
        </CardContent>
      </Card>
    </AppShell>
  );
}
