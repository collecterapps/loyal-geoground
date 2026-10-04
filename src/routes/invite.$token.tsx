import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Users } from "lucide-react";

export const Route = createFileRoute("/invite/$token")({
  head: () => ({
    meta: [
      { title: "دعوة للانضمام إلى فريق — Loyal GeoGround" },
      { name: "description", content: "انضم إلى فريق استكشاف أو مسح ميداني على منصة Loyal GeoGround." },
      { property: "og:title", content: "Team invitation — Loyal GeoGround" },
      { property: "og:description", content: "Join an exploration or field survey team on Loyal GeoGround." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InvitePage,
});

function InvitePage() {
  const { token } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    localStorage.setItem("pendingInvite", token);
  }, [token]);

  const accept = async () => {
    setBusy(true);
    setErr("");
    const { data, error } = await supabase.rpc("accept_team_invite", { _token: token });
    setBusy(false);
    if (error || !data) return setErr(error?.message ?? "error");
    localStorage.removeItem("pendingInvite");
    navigate({ to: "/teams/$id", params: { id: data } });
  };

  return (
    <div className="flex min-h-dvh items-center justify-center surface-sky p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-6 text-center">
          <Users className="mx-auto size-10 text-primary" />
          <h1 className="text-xl font-extrabold">دعوة للانضمام إلى فريق</h1>
          <p className="text-sm text-muted-foreground">You have been invited to join a team on Loyal GeoGround.</p>
          {loading ? (
            <Loader2 className="mx-auto size-5 animate-spin" />
          ) : user ? (
            <Button className="w-full" onClick={accept} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              قبول الدعوة · Accept
            </Button>
          ) : (
            <Link to="/auth">
              <Button className="w-full">تسجيل الدخول للانضمام · Sign in to join</Button>
            </Link>
          )}
          {err ? <p className="text-sm text-destructive">{err}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
