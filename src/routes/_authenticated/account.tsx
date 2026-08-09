import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "حسابي — Loyal GeoGround" },
      { name: "description", content: "بيانات الحساب والصلاحيات وتسجيل الخروج من منصة Loyal GeoGround." },
      { property: "og:title", content: "Account — Loyal GeoGround" },
      { property: "og:description", content: "Your Loyal GeoGround account details and roles." },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const t = useT();
  const { user, roles, isAdmin } = useAuth();
  const navigate = useNavigate();

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("account")}</h1>
      <Card className="mt-4">
        <CardContent className="space-y-4 p-5">
          <div>
            <p className="text-xs text-muted-foreground">{t("email")}</p>
            <p className="font-semibold">{user?.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <Badge key={r} variant={r === "admin" ? "default" : "secondary"}>
                {r}
              </Badge>
            ))}
          </div>
          {isAdmin ? (
            <Button variant="outline" onClick={() => navigate({ to: "/dashboard" })}>
              {t("dashboard")}
            </Button>
          ) : null}
          <Button
            variant="destructive"
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth", replace: true });
            }}
          >
            {t("signOut")}
          </Button>
        </CardContent>
      </Card>
    </AppShell>
  );
}
