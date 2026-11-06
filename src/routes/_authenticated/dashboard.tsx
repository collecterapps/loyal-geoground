import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { adminDirectoryFn } from "@/lib/admin.functions";
import { UserManager } from "@/components/admin/UserManager";
import { RecordsTab } from "@/components/admin/RecordsTab";
import { sentinelStatusFn, saveSentinelKeysFn, useProjectSentinelKeysFn } from "@/lib/settings.functions";
import { useServerFn } from "@tanstack/react-start";
import { useI18n, useT } from "@/lib/i18n";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, CheckCircle2, XCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "لوحة التحكم — Loyal GeoGround" },
      { name: "description", content: "إدارة المشرفين والصلاحيات ومفاتيح Sentinel Hub وروابط التواصل وإعدادات SEO." },
      { property: "og:title", content: "Dashboard — Loyal GeoGround" },
      { property: "og:description", content: "Admins, Sentinel keys, social links and SEO settings." },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

type Seo = { site_title: string; site_description: string; keywords: string; robots: string };
type SocialLink = { id: string; platform: string; label: string; url: string; sort_order: number; enabled: boolean };
type SentinelStatus = Awaited<ReturnType<typeof sentinelStatusFn>>;

function DashboardPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const { isAdmin, loading } = useAuth();
  const [users, setUsers] = useState<{ id: string; email: string | null; full_name: string | null }[]>([]);
  const [roles, setRoles] = useState<{ user_id: string; role: string }[]>([]);
  const [seo, setSeo] = useState<Seo>({ site_title: "", site_description: "", keywords: "", robots: "index, follow" });

  /* Sentinel Hub */
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [status, setStatus] = useState<SentinelStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const checkSentinel = useServerFn(sentinelStatusFn);
  const saveSentinel = useServerFn(saveSentinelKeysFn);
  const useProjectKeys = useServerFn(useProjectSentinelKeysFn);

  /* Social links */
  const [links, setLinks] = useState<SocialLink[]>([]);
  const [newLink, setNewLink] = useState({ platform: "", label: "", url: "", sort_order: 0 });

  const loadLinks = () =>
    supabase
      .from("social_links")
      .select("id,platform,label,url,sort_order,enabled")
      .order("sort_order")
      .then(({ data }) => setLinks((data ?? []) as SocialLink[]));

  const loadDirectory = () =>
    adminDirectoryFn()
      .then((d) => {
        setUsers(d.users);
        setRoles(d.roles);
      })
      .catch(() => undefined);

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
    void loadLinks();
  }, [isAdmin]);

  const saveSeo = async () => {
    const { error } = await supabase.from("seo_settings").update(seo).eq("id", true);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("saved"));
  };

  const testKeys = async () => {
    setChecking(true);
    try {
      const s = await checkSentinel();
      setStatus(s);
      s.valid ? toast.success(t("keysValid")) : toast.error(ar ? s.messageAr : s.message);
    } catch (e) {
      toast.error((e as Error).message.slice(0, 180));
    } finally {
      setChecking(false);
    }
  };

  const saveKeys = async () => {
    if (clientId.trim().length < 6 || clientSecret.trim().length < 6) {
      toast.error(ar ? "أدخل معرّف العميل والمفتاح السري بشكل صحيح." : "Enter a valid client ID and secret.");
      return;
    }
    setChecking(true);
    try {
      const s = await saveSentinel({ data: { clientId: clientId.trim(), clientSecret: clientSecret.trim() } });
      setStatus(s);
      setClientSecret("");
      toast.success(ar ? "تم حفظ المفاتيح وتحديثها." : "Credentials saved and updated.");
      if (!s.valid) toast.warning(ar ? s.messageAr : s.message);
    } catch (e) {
      toast.error((e as Error).message.slice(0, 180));
    } finally {
      setChecking(false);
    }
  };

  const addLink = async () => {
    if (!newLink.platform.trim() || !/^https?:\/\//i.test(newLink.url.trim())) {
      toast.error(ar ? "أدخل اسم المنصة ورابطاً صحيحاً يبدأ بـ https://" : "Enter a platform name and a valid https:// URL");
      return;
    }
    const { error } = await supabase.from("social_links").insert({
      platform: newLink.platform.trim(),
      label: newLink.label.trim() || newLink.platform.trim(),
      url: newLink.url.trim(),
      sort_order: Number(newLink.sort_order) || 0,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewLink({ platform: "", label: "", url: "", sort_order: 0 });
    await loadLinks();
    toast.success(t("saved"));
  };

  const updateLink = async (l: SocialLink, patch: Partial<SocialLink>) => {
    setLinks((prev) => prev.map((x) => (x.id === l.id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("social_links").update(patch).eq("id", l.id);
    if (error) toast.error(error.message);
  };

  const removeLink = async (l: SocialLink) => {
    const { error } = await supabase.from("social_links").delete().eq("id", l.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await loadLinks();
  };

  if (loading)
    return (
      <AppShell>
        <p className="py-20 text-center text-sm text-muted-foreground">...</p>
      </AppShell>
    );
  if (!isAdmin)
    return (
      <AppShell>
        <p className="py-20 text-center text-sm text-muted-foreground">{t("adminOnly")}</p>
      </AppShell>
    );

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("dashboard")}</h1>

      <Tabs defaultValue="users" className="mt-4">
        <div className="max-w-full overflow-x-auto pb-2">
          <TabsList aria-label={ar ? "أقسام لوحة التحكم" : "Dashboard sections"} className="h-11 w-max min-w-full justify-start gap-1 [&>button]:h-9 [&>button]:shrink-0 [&>button]:whitespace-nowrap [&>button]:px-3 [&>button]:text-xs [&>button]:leading-none">
            <TabsTrigger value="users">{t("admins")}</TabsTrigger>
            <TabsTrigger value="sentinel">{t("sentinelKeys")}</TabsTrigger>
            <TabsTrigger value="social">{t("socialLinks")}</TabsTrigger>
            <TabsTrigger value="seo">{t("seo")}</TabsTrigger>
            <TabsTrigger value="explorations">{ar ? "استكشافات المستخدمين" : "All explorations"}</TabsTrigger>
            <TabsTrigger value="activity">{ar ? "سجل العمليات" : "Activity log"}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="explorations"><RecordsTab kind="explorations" ar={ar} /></TabsContent>
        <TabsContent value="activity"><RecordsTab kind="activity" ar={ar} /></TabsContent>

        <TabsContent value="users">
          <UserManager users={users} roles={roles} ar={ar} reload={() => void loadDirectory()} />
        </TabsContent>

        <TabsContent value="sentinel">
          <Card>
            <CardContent className="space-y-4 p-5">
              <p className="text-sm text-muted-foreground">
                {ar
                  ? "أدخل مفاتيح Sentinel Hub / Copernicus لتفعيل معالجات مرئيات Sentinel-2. يمكنك اختبار صلاحية المفاتيح في أي وقت."
                  : "Enter your Sentinel Hub / Copernicus credentials to enable Sentinel-2 processing. You can test them at any time."}
              </p>
              <div className="space-y-2">
                <Label htmlFor="sentinel-id">{t("clientId")}</Label>
                <Input id="sentinel-id" dir="ltr" autoComplete="off" value={clientId} onChange={(e) => setClientId(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sentinel-secret">{t("clientSecret")}</Label>
                <Input id="sentinel-secret" dir="ltr" type="password" autoComplete="new-password" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={saveKeys} disabled={checking}>
                  {checking ? <Loader2 className="size-4 animate-spin" /> : null}
                  {t("save")}
                </Button>
                <Button variant="secondary" onClick={testKeys} disabled={checking}>
                  {checking ? <Loader2 className="size-4 animate-spin" /> : null}
                  {t("testKeys")}
                </Button>
                <Button variant="outline" disabled={checking} onClick={async () => {
                  setChecking(true);
                  try { const s = await useProjectKeys(); setStatus(s); s.valid ? toast.success(t("keysValid")) : toast.warning(ar ? s.messageAr : s.message); }
                  catch { toast.error(ar ? "تعذر تفعيل مفاتيح المشروع" : "Could not activate project credentials"); }
                  finally { setChecking(false); }
                }}>{ar ? "تفعيل مفاتيح المشروع الآمنة" : "Activate secure project credentials"}</Button>
              </div>

              {status ? (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
                    status.valid ? "border-primary/40 bg-primary/5" : "border-destructive/40 bg-destructive/5"
                  }`}
                >
                  {status.valid ? (
                    <CheckCircle2 className="mt-0.5 size-4 text-primary" />
                  ) : (
                    <XCircle className="mt-0.5 size-4 text-destructive" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold">{status.valid ? t("keysValid") : t("keysInvalid")}</p>
                    <p className="break-words text-xs text-muted-foreground">{ar ? status.messageAr : status.message}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {status.origin} · {new Date(status.checkedAt).toLocaleString(ar ? "ar" : "en")}
                      {status.httpStatus ? ` · HTTP ${status.httpStatus}` : ""}
                    </p>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="social">
          <Card>
            <CardContent className="space-y-4 p-5">
              <p className="text-sm text-muted-foreground">
                {ar
                  ? "الروابط المُفعّلة تظهر مباشرة في تذييل جميع شاشات المنصة."
                  : "Enabled links appear instantly in the footer across the whole platform."}
              </p>

              <div className="grid gap-2 sm:grid-cols-4">
                <Input
                  placeholder={t("platform")}
                  value={newLink.platform}
                  onChange={(e) => setNewLink({ ...newLink, platform: e.target.value })}
                />
                <Input
                  placeholder={t("label")}
                  value={newLink.label}
                  onChange={(e) => setNewLink({ ...newLink, label: e.target.value })}
                />
                <Input
                  dir="ltr"
                  placeholder="https://..."
                  value={newLink.url}
                  onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
                />
                <Button onClick={addLink}>
                  <Plus className="size-4" />
                  {t("addLink")}
                </Button>
              </div>

              {links.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">{t("noLinks")}</p>
              ) : (
                <div className="space-y-2">
                  {links.map((l) => (
                    <div key={l.id} className="grid items-center gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_2fr_auto_auto_auto]">
                      <Input value={l.platform} onChange={(e) => updateLink(l, { platform: e.target.value })} />
                      <Input dir="ltr" value={l.url} onChange={(e) => updateLink(l, { url: e.target.value })} />
                      <Input
                        type="number"
                        className="w-20"
                        value={l.sort_order}
                        onChange={(e) => updateLink(l, { sort_order: Number(e.target.value) })}
                      />
                      <div className="flex items-center gap-2">
                        <Switch checked={l.enabled} onCheckedChange={(v) => updateLink(l, { enabled: v })} />
                        <span className="text-xs text-muted-foreground">{t("enabled")}</span>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => removeLink(l)} aria-label={t("delete")}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="seo">
          <Card>
            <CardContent className="space-y-3 p-5">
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
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
