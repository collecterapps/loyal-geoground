import { useRef, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useI18n, useT } from "@/lib/i18n";
import { LogoMark } from "@/components/brand/Logo";
import { AuthProgress, idleProgress, type AuthProgressState } from "@/components/auth/AuthProgress";
import { ArrowLeft, ArrowRight } from "lucide-react";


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
  const { lang, dir } = useI18n();
  const ar = lang === "ar";
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [resetMode, setResetMode] = useState(false);
  const [progress, setProgress] = useState<AuthProgressState>(idleProgress);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const startProgress = (steps: { at: number; label: string }[]) => {
    clearTimers();
    setProgress({ active: true, value: 6, label: steps[0]?.label ?? "", status: "running" });
    steps.forEach((s, i) => {
      timers.current.push(
        setTimeout(() => {
          setProgress((p) =>
            p.status === "running" ? { ...p, value: Math.min(92, 20 + i * 24), label: s.label } : p,
          );
        }, s.at),
      );
    });
  };

  const finishProgress = (ok: boolean, label: string) => {
    clearTimers();
    setProgress({ active: true, value: 100, label, status: ok ? "success" : "error" });
    if (!ok) timers.current.push(setTimeout(() => setProgress(idleProgress), 6000));
  };

  const failureReason = (message: string) => {
    const m = message.toLowerCase();
    if (m.includes("invalid login")) return ar ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : "Incorrect email or password.";
    if (m.includes("email not confirmed")) return ar ? "لم يتم تأكيد البريد الإلكتروني بعد." : "Email address not confirmed yet.";
    if (m.includes("already registered") || m.includes("already been registered"))
      return ar ? "هذا البريد مسجّل مسبقاً، جرّب تسجيل الدخول." : "This email is already registered — try signing in.";
    if (m.includes("password")) return ar ? "كلمة المرور ضعيفة أو قصيرة (8 أحرف على الأقل)." : "Password too weak or short (min 8 characters).";
    if (m.includes("rate") || m.includes("limit")) return ar ? "محاولات كثيرة، انتظر قليلاً ثم أعد المحاولة." : "Too many attempts, please wait and retry.";
    if (m.includes("network") || m.includes("fetch")) return ar ? "تعذّر الاتصال بالخادم، تحقق من الإنترنت." : "Network error — check your connection.";
    return message;
  };

  const displayName = (name?: string | null, mail?: string | null) =>
    (name && name.trim()) || (mail ? mail.split("@")[0] : "") || (ar ? "مستخدم" : "user");

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    startProgress([
      { at: 0, label: t("verifying") },
      { at: 500, label: t("authenticating") },
      { at: 1400, label: t("loadingProfile") },
    ]);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      const reason = failureReason(error.message);
      finishProgress(false, `${ar ? "فشل تسجيل الدخول" : "Sign in failed"}: ${reason}`);
      toast.error(`${ar ? "فشل تسجيل الدخول" : "Sign in failed"} — ${reason}`);
      return;
    }
    const name = displayName(
      (data.user?.user_metadata as { full_name?: string } | undefined)?.full_name,
      data.user?.email,
    );
    finishProgress(true, ar ? `أهلاً بعودتك ${name}` : `Welcome back, ${name}`);
    toast.success(ar ? `أهلاً بعودتك ${name}` : `Welcome back, ${name}`);
    setTimeout(() => navigate({ to: "/", replace: true }), 700);
  };

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    startProgress([
      { at: 0, label: t("verifying") },
      { at: 500, label: t("authenticating") },
      { at: 1400, label: t("loadingProfile") },
    ]);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: fullName } },
    });
    setLoading(false);
    if (error) {
      const reason = failureReason(error.message);
      finishProgress(false, `${ar ? "تعذّر إنشاء الحساب" : "Sign up failed"}: ${reason}`);
      toast.error(`${ar ? "تعذّر إنشاء الحساب" : "Sign up failed"} — ${reason}`);
      return;
    }
    const name = displayName(fullName, data.user?.email);
    if (data.session) {
      finishProgress(true, ar ? `تم إنشاء حسابك بنجاح، أهلاً بك ${name}` : `Account created successfully — welcome, ${name}`);
      toast.success(ar ? `تم إنشاء حسابك بنجاح، أهلاً بك ${name}` : `Account created — welcome, ${name}`);
      setTimeout(() => navigate({ to: "/", replace: true }), 800);
    } else {
      finishProgress(
        true,
        ar ? `تم إنشاء حسابك ${name}، تحقق من بريدك لتأكيد الحساب` : `Account created, ${name}. Check your email to confirm.`,
      );
      toast.success(ar ? "تحقق من بريدك لتأكيد الحساب" : "Check your email to confirm your account");
    }
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    startProgress([
      { at: 0, label: t("verifying") },
      { at: 500, label: t("sendingLink") },
    ]);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      const reason = failureReason(error.message);
      finishProgress(false, `${ar ? "تعذّر إرسال الرابط" : "Could not send the link"}: ${reason}`);
      toast.error(`${ar ? "تعذّر إرسال الرابط" : "Failed"} — ${reason}`);
      return;
    }
    finishProgress(true, ar ? "تم إرسال رابط إعادة التعيين إلى بريدك" : "Reset link sent to your email");
    toast.success(ar ? "تم إرسال رابط إعادة التعيين إلى بريدك" : "Reset link sent to your email");
  };

  const google = async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) {
      toast.error(ar ? "تعذر تسجيل الدخول عبر Google" : "Google sign-in failed");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/", replace: true });
  };

  const fieldAlign = ar ? "text-right" : "text-left";

  return (
    <div className="min-h-dvh surface-sky px-4 pb-10 pt-4" dir={dir}>
      <div className="mx-auto w-full max-w-md">
        <div className="mb-4 flex">
          <Link to="/">
            <Button variant="outline" size="sm" className="rounded-full">
              {ar ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
              {t("backToHome")}
            </Button>
          </Link>
        </div>

        <div className="mb-6 text-center">
          <LogoMark size={64} className="mx-auto rounded-2xl shadow-float" />
          <h1 className="mt-3 text-2xl font-extrabold">{t("appName")}</h1>
          <p className="text-sm text-muted-foreground">{t("tagline")}</p>
        </div>

        <Card>
          <CardContent className="p-5 text-start" dir={dir}>
            {resetMode ? (
              <form onSubmit={sendReset} className="space-y-4 text-start">
                <h2 className="text-lg font-bold text-start">{t("resetPassword")}</h2>
                <div className="space-y-2">
                  <Label htmlFor="r-email" className="block text-start">{t("email")}</Label>
                  <Input
                    id="r-email"
                    type="email"
                    required
                    dir="ltr"
                    className={fieldAlign}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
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
                  <form onSubmit={signIn} className="space-y-4 pt-4 text-start">
                    <div className="space-y-2">
                      <Label htmlFor="email" className="block text-start">{t("email")}</Label>
                      <Input
                        id="email"
                        type="email"
                        required
                        dir="ltr"
                        className={fieldAlign}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pw" className="block text-start">{t("password")}</Label>
                      <Input
                        id="pw"
                        type="password"
                        required
                        dir="ltr"
                        className={fieldAlign}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-start">
                      <button type="button" onClick={() => setResetMode(true)} className="text-sm font-medium text-primary">
                        {t("forgotPassword")}
                      </button>
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {t("signIn")}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="up">
                  <form onSubmit={signUp} className="space-y-4 pt-4 text-start">
                    <div className="space-y-2">
                      <Label htmlFor="name" className="block text-start">{t("fullName")}</Label>
                      <Input
                        id="name"
                        required
                        className="text-start"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email2" className="block text-start">{t("email")}</Label>
                      <Input
                        id="email2"
                        type="email"
                        required
                        dir="ltr"
                        className={fieldAlign}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pw2" className="block text-start">{t("password")}</Label>
                      <Input
                        id="pw2"
                        type="password"
                        required
                        minLength={8}
                        dir="ltr"
                        className={fieldAlign}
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

            <AuthProgress state={progress} />

            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">{ar ? "أو" : "or"}</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button variant="outline" className="w-full justify-center gap-2.5 rounded-xl border-border py-6" onClick={google}>
              <GoogleBadge />
              <span className="font-semibold">{t("continueWithGoogle")}</span>
            </Button>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">© 2026 {t("developer")}</p>
      </div>
    </div>
  );
}


function GoogleBadge() {
  return (
    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white shadow-sm ring-1 ring-border">
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.2-2.2H12v4.1h6.6c-.1 1.1-.9 2.8-2.5 3.9l-.02.15 3.6 2.8.25.02c2.3-2.1 3.6-5.2 3.6-8.8Z" />
        <path fill="#34A853" d="M12 24c3.3 0 6-1.1 8-2.9l-3.8-3c-1 .7-2.4 1.2-4.2 1.2a7.3 7.3 0 0 1-6.9-5l-.14.01-3.7 2.9-.05.14C3.2 21.3 7.3 24 12 24Z" />
        <path fill="#FBBC05" d="M5.1 14.3a7.2 7.2 0 0 1 0-4.6l-.01-.15L1.3 6.6l-.12.06a12 12 0 0 0 0 10.7l3.9-3.05Z" />
        <path fill="#EA4335" d="M12 4.7c2.4 0 4 1 4.9 1.9l3.6-3.5C18 1.1 15.3 0 12 0 7.3 0 3.2 2.7 1.2 6.7l3.9 3a7.3 7.3 0 0 1 6.9-5Z" />
      </svg>
    </span>
  );
}
