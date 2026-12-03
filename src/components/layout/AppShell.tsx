import { useEffect, useState } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Menu,
  Share2,
  Bell,
  Languages,
  UserRound,
  Home,
  FileBarChart,
  BarChart3,
  Droplets,
  Gem,
  Flame,
  Landmark,
  LayoutDashboard,
  LogOut,
  LogIn,
  UserPlus,
  Info,
  LifeBuoy,
  Mail,
  Mountain,
  Waves,
  Users,
  ShieldCheck,
  FileText,
  Satellite,

} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useI18n, useT } from "@/lib/i18n";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { supabase } from "@/integrations/supabase/client";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import { useSocialLinks } from "@/hooks/useSocialLinks";

import { LogoMark } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";
import { Credit } from "@/components/Credit";

const toolLinks = [
  { tool: "groundwater", key: "groundwater", icon: Droplets },
  { tool: "minerals", key: "minerals", icon: Gem },
  { tool: "energy", key: "energy", icon: Flame },
  { tool: "archaeology", key: "archaeology", icon: Landmark },
  { tool: "caves", key: "caves", icon: Mountain },
  { tool: "leaks", key: "leaks", icon: Waves },
] as const;


export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const { lang, toggle } = useI18n();
  const { user, isAdmin } = useAuth();
  const socialLinks = useSocialLinks();
  const { avatarUrl, profile } = useProfile();
  const navigate = useNavigate();
  useEffect(() => {
    const tok = user ? localStorage.getItem("pendingInvite") : null;
    if (tok && !window.location.pathname.startsWith("/invite/")) navigate({ to: "/invite/$token", params: { token: tok } });
  }, [user, navigate]);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const ar = lang === "ar";
  const infoLinks = [
    { to: "/features", label: ar ? "قائمة الميزات" : "Features", icon: Satellite },
    { to: "/about", label: t("about"), icon: Info },
    { to: "/privacy", label: t("privacy"), icon: ShieldCheck },
    { to: "/terms", label: t("terms"), icon: FileText },
    { to: "/contact", label: t("contact"), icon: Mail },
    { to: "/support", label: t("support"), icon: LifeBuoy },
  ] as const;
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");



  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Loyal GeoGround", url });
        return;
      } catch {
        /* user cancelled */
      }
    }
    await navigator.clipboard.writeText(url);
    toast.success(lang === "ar" ? "تم نسخ الرابط" : "Link copied");
  };

  const bottomItems = [
    { to: "/", label: t("home"), icon: Home },
    { to: "/reports", label: t("reports"), icon: FileBarChart },
    { to: "/stats", label: t("stats"), icon: BarChart3 },
    { to: "/account", label: t("account"), icon: UserRound },
  ];

  return (
    <div className="flex min-h-dvh min-w-0 flex-col surface-sky">
      {/* Fixed top bar */}
      <header className="bar-gradient fixed inset-x-0 top-0 z-40 border-b border-border/70 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-2 sm:gap-2 sm:px-5">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t("menu")}>
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side={lang === "ar" ? "right" : "left"} dir={ar ? "rtl" : "ltr"} aria-describedby={undefined} className="flex h-dvh w-80 max-w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-0">
              <SheetHeader className="shrink-0 border-b py-5 ps-5 pe-16">
                <SheetTitle className="flex min-w-0 items-center gap-2 text-start text-base">
                  <span className="shrink-0"><LogoMark size={36} /></span>
                  {t("appName")}
                </SheetTitle>
              </SheetHeader>
              <nav aria-label={t("menu")} className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain p-3">
                <Link to="/" onClick={() => setMenuOpen(false)} activeOptions={{ exact: true }} activeProps={{ className: "bg-accent text-primary" }} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-accent"><Home className="size-4 text-primary" />{t("home")}</Link>
                <p className="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{t("tools")}</p>
                {toolLinks.map((l) => (
                  <Link
                    key={l.tool}
                    to="/explore/$tool"
                    params={{ tool: l.tool }}
                    activeProps={{ className: "bg-accent text-primary" }}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                  >
                    <l.icon className="size-4 text-primary" />
                    {t(l.key)}
                  </Link>
                ))}
                <p className="px-3 pt-4 pb-1 text-xs font-semibold text-muted-foreground">{t("account")}</p>
                {[
                  { to: "/reports", label: t("reports"), icon: FileBarChart },
                  { to: "/stats", label: t("stats"), icon: BarChart3 },
                  { to: "/teams", label: lang === "ar" ? "الفرق الميدانية" : "Field teams", icon: Users },
                  { to: "/account", label: t("account"), icon: UserRound },
                  ...(isAdmin ? [{ to: "/dashboard", label: t("dashboard"), icon: LayoutDashboard }] : []),
                ].map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                  >
                    <l.icon className="size-4 text-primary" />
                    {l.label}
                  </Link>
                ))}
                <p className="px-3 pt-4 pb-1 text-xs font-semibold text-muted-foreground">{t("about")}</p>
                {infoLinks.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setMenuOpen(false)}
                    activeProps={{ className: "bg-accent border-primary/50 text-primary" }}
                    className="mb-1 flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-sm font-medium hover:border-primary/50 hover:bg-accent"
                  >
                    <l.icon className="size-4 text-primary" />
                    {l.label}
                  </Link>
                ))}
              </nav>
              <div data-account-footer className="bar-gradient shrink-0 space-y-3 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {user ? <>
                  <Link to="/account" onClick={() => setMenuOpen(false)} className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
                    {avatarUrl ? <img src={avatarUrl} alt={profile?.full_name || t("account")} className="size-11 shrink-0 rounded-full object-cover ring-2 ring-primary/30" /> : <UserRound className="size-10 shrink-0 rounded-full border p-2 text-primary" />}
                    <span className="min-w-0"><span className="block truncate text-sm font-bold">{profile?.full_name || profile?.username || t("account")}</span><span dir="ltr" className="block truncate text-xs text-muted-foreground">{user.email}</span><span className="text-[11px] text-primary">{isAdmin ? (ar ? "مشرف المنصة" : "Administrator") : t("account")}</span></span>
                  </Link>
                  <Button variant="outline" className="w-full text-destructive" onClick={signOut}><LogOut className="size-4" />{t("signOut")}</Button>
                </> : <div className="grid grid-cols-2 gap-2">
                  <Button asChild><Link to="/auth" onClick={() => setMenuOpen(false)}><LogIn className="size-4" />{t("signIn")}</Link></Button>
                  <Button variant="outline" asChild><Link to="/auth" onClick={() => setMenuOpen(false)}><UserPlus className="size-4" />{t("signUp")}</Link></Button>
                </div>}
              </div>
            </SheetContent>

          </Sheet>

          <Link to="/" className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
            <LogoMark size={36} />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-extrabold sm:text-base">{t("appName")}</span>
              <span className="hidden truncate text-[10px] font-medium text-muted-foreground sm:block">
                {ar ? "المسح الفضائي واستكشاف الموارد" : "Satellite survey & resource exploration"}
              </span>
            </span>
          </Link>


          <div className="mx-auto hidden max-w-md flex-1 items-center md:flex">
            <div className="relative w-full">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && query.trim())
                    navigate({ to: "/explore/$tool", params: { tool: "groundwater" }, search: { q: query.trim() } });
                }}
                placeholder={t("searchPlaceholder")}
              />
            </div>
          </div>

          <div className="ms-auto flex shrink-0 items-center gap-0.5">
            <Button variant="ghost" size="icon" aria-label={t("share")} onClick={share} className="hidden min-[400px]:inline-flex">
              <Share2 className="size-5" />
            </Button>

            <NotificationsBell />
            <Button variant="ghost" size="icon" aria-label={t("language")} onClick={toggle} className="gap-1">
              <Languages className="size-5" />
              <span className="text-[10px] font-bold">{lang === "ar" ? "EN" : "ع"}</span>
            </Button>
            <Link to={user ? "/account" : "/auth"} aria-label={t("account")}>
              <Button variant="ghost" size="icon" aria-label={t("account")} className="rounded-full">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile?.full_name ?? t("account")}
                    className="size-8 rounded-full object-cover ring-2 ring-primary/60"
                  />
                ) : (
                  <UserRound className="size-5" />
                )}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto min-w-0 w-full max-w-7xl flex-1 px-3 pt-[calc(5rem+env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-5 md:pb-16">{children}</main>

      <PwaInstallButton />

      {/* Fixed bottom bar */}
      <nav className="bar-gradient fixed inset-x-0 bottom-0 z-40 border-t border-border/70 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_-4px_var(--color-border)] backdrop-blur-xl md:hidden">
        <div className="mx-auto grid max-w-7xl grid-cols-4">
          {bottomItems.map((it) => {
            const active = pathname === it.to;
            return (
              <Link
                key={it.to}
                to={it.to}
                className={cn(
                  "relative flex min-w-0 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-primary after:absolute after:top-0 after:h-0.5 after:w-8 after:rounded-full after:bg-primary" : "text-muted-foreground",
                )}
              >
                <it.icon className={cn("size-5", active && "drop-shadow-sm")} />
                {it.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <footer className="border-t border-border/70 bg-background/70 px-4 pt-5 pb-24 text-center text-xs text-muted-foreground md:pb-5">
        <nav className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {infoLinks.map((l) => (
            <Link key={l.to} to={l.to} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 font-medium transition-colors hover:border-primary/50 hover:bg-accent hover:text-primary">
              <l.icon className="size-3.5 text-primary" />{l.label}
            </Link>
          ))}
        </nav>
        {socialLinks.length ? (
          <div className="mx-auto mt-4 flex max-w-3xl flex-wrap items-center justify-center gap-2">
            <span className="text-[11px] font-semibold text-foreground">{t("followUs")}:</span>
            {socialLinks.map((s) => (
              <a
                key={s.id}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium transition-colors hover:border-primary hover:text-primary"
              >
                {s.label || s.platform}
              </a>
            ))}
          </div>
        ) : null}

        <Credit className="mt-3 text-center" />
      </footer>

    </div>
  );
}

function NotificationsBell() {
  const t = useT();
  const { user } = useAuth();
  const [items, setItems] = useState<{ id: string; title: string; body: string | null; read: boolean }[]>([]);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("id,title,body,read")
      .order("created_at", { ascending: false })
      .limit(10);
    setItems(data ?? []);
  };

  return (
    <Popover onOpenChange={(o) => o && load()}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("notifications")} className="relative">
          <Bell className="size-5" />
          {items.some((i) => !i.read) ? (
            <span className="absolute top-1.5 end-1.5 size-2 rounded-full bg-destructive" />
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-1rem)] p-0">
        <p className="border-b px-4 py-3 text-sm font-semibold">{t("notifications")}</p>
        <div className="max-h-72 overflow-auto">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("noNotifications")}</p>
          ) : (
            items.map((n) => (
              <div key={n.id} className="border-b px-4 py-3 last:border-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{n.title}</p>
                  {!n.read ? <Badge variant="secondary">•</Badge> : null}
                </div>
                {n.body ? <p className="mt-1 text-xs text-muted-foreground">{n.body}</p> : null}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
