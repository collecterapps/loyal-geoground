import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { useI18n, useT } from "@/lib/i18n";
import { LogoMark } from "@/components/brand/Logo";


export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "إعادة تعيين كلمة المرور — Loyal GeoGround" },
      { name: "description", content: "تعيين كلمة مرور جديدة لحسابك في منصة Loyal GeoGround." },
      { property: "og:title", content: "Reset password — Loyal GeoGround" },
      { property: "og:description", content: "Set a new password for your Loyal GeoGround account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) {
      toast.error(ar ? "كلمتا المرور غير متطابقتين" : "Passwords do not match");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setLoading(false);
    if (error) {
      toast.error(ar ? `تعذر التحديث: ${error.message}` : `Update failed: ${error.message}`);
      return;
    }
    toast.success(ar ? "تم تحديث كلمة المرور بنجاح" : "Password updated successfully");
    navigate({ to: "/", replace: true });
  };

  return (
    <div className="flex min-h-dvh items-center justify-center surface-sky px-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-6 text-start">
          <LogoMark size={56} className="mx-auto rounded-2xl shadow-float" />
          <h1 className="text-center text-xl font-bold">{t("resetPassword")}</h1>
          {!ready ? (

            <p className="text-sm text-muted-foreground">
              {ar
                ? "افتح رابط الاستعادة المُرسل إلى بريدك الإلكتروني لمتابعة تعيين كلمة مرور جديدة."
                : "Open the recovery link sent to your email to set a new password."}
            </p>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="np">{t("newPassword")}</Label>
                <Input id="np" type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="np2">{t("confirmPassword")}</Label>
                <Input id="np2" type="password" required minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {t("save")}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
