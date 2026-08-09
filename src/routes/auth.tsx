import { useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Satellite } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useI18n, useT } from "@/lib/i18n";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — Loyal GeoGround" },
      { name: "description", content: "سجّل الدخول إلى منصة Loyal GeoGround للمسح الفضائي واستكشاف الموارد." },
      { property: "og:title", content: "Sign in — Loyal GeoGround" },
      { property: "og:description", content: "Access the Loyal GeoGround satellite exploration platform." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [resetMode, setResetMode] = useState(false);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) { toast.error(ar ? "فشل تسجيل الدخول: بيانات غير صحيحة" : `Sign in failed: ${error.message}`); return; }
    toast.success(ar ? "تم تسجيل الدخول بنجاح" : "Signed in successfully");
    navigate({ to: "/", replace: true });
  };

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: fullName } },
    });
    setLoading(false);
    if (error) { toast.error(ar ? `تعذر إنشاء الحساب: ${error.message}` : `Sign up failed: ${error.message}`); return; }
    if (data.session) {
      toast.success(ar ? "تم إنشاء الحساب" : "Account created");
      navigate({ to: "/", replace: true });
    } else {
      toast.success(ar ? "تم الإرسال: تحقق من بريدك لتأكيد الحساب" : "Check your email to confirm your account");
    }
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) { toast.error(ar ? `تعذر إرسال الرابط: ${error.message}` : `Failed: ${error.message}`); return; }
    toast.success(ar ? "تم إرسال رابط إعادة التعيين إلى بريدك" : "Reset link sent to your email");
    setResetMode(false);
  };

  const google = async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) { toast.error(ar ? "تعذر تسجيل الدخول عبر Google" : "Google sign-in failed"); return; }
    if (result.redirected) return;
    navigate({ to: "/", replace: true });
  };

  return (
    <div className="flex min-h-dvh items-center justify-center surface-sky px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl gradient-sky text-primary-foreground shadow-float">
            <Satellite className="size-7" />
          </span>
          <h1 className="mt-3 text-2xl font-extrabold">{t("appName")}</h1>
          <p className="text-sm text-muted-foreground">{t("tagline")}</p>
        </div>

        <Card>
          <CardContent className="p-5">
            {resetMode ? (
              <form onSubmit={sendReset} className="space-y-4">
                <h2 className="text-lg font-bold">{t("resetPassword")}</h2>
                <div className="space-y-2">
                  <Label htmlFor="r-email">{t("email")}</Label>
                  <Input id="r-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {t("sendResetLink")}
                </Button>
                <button type="button" onClick={() => setResetMode(false)} className="w-full text-sm text-primary">
                  {t("backToSignIn")}
                </button>
              </form>
            ) : (
              <Tabs defaultValue="in">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="in">{t("signIn")}</TabsTrigger>
                  <TabsTrigger value="up">{t("signUp")}</TabsTrigger>
                </TabsList>

                <TabsContent value="in">
                  <form onSubmit={signIn} className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">{t("email")}</Label>
                      <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pw">{t("password")}</Label>
                      <Input
                        id="pw"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {t("signIn")}
                    </Button>
                    <button type="button" onClick={() => setResetMode(true)} className="w-full text-sm text-primary">
                      {t("forgotPassword")}
                    </button>
                  </form>
                </TabsContent>

                <TabsContent value="up">
                  <form onSubmit={signUp} className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">{t("fullName")}</Label>
                      <Input id="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email2">{t("email")}</Label>
                      <Input
                        id="email2"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pw2">{t("password")}</Label>
                      <Input
                        id="pw2"
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {t("signUp")}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            )}

            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">or</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button variant="outline" className="w-full" onClick={google}>
              {t("continueWithGoogle")}
            </Button>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link to="/" className="text-primary">
            {t("home")}
          </Link>{" "}
          · © 2026 {t("developer")}
        </p>
      </div>
    </div>
  );
}
