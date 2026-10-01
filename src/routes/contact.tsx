import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, useT } from "@/lib/i18n";
import { toast } from "sonner";
import { sendContactEmail } from "@/lib/contact.functions";
import { Loader2, Mail, MapPin, MessageSquare, Info, CheckCircle2, AlertTriangle } from "lucide-react";

const CONTACT_LD = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "تواصل معنا — Loyal GeoGround",
  url: "https://loyal-geoground.lovable.app/contact",
  mainEntity: {
    "@type": "Organization",
    name: "Loyal GeoGround",
    url: "https://loyal-geoground.lovable.app",
    logo: "https://loyal-geoground.lovable.app/icon-512.png",
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "loyalyem@gmail.com",
        areaServed: "YE",
        availableLanguage: ["ar", "en"],
      },
    ],
  },
};

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "تواصل معنا — Loyal GeoGround" },
      {
        name: "description",
        content: "راسل فريق Loyal GeoGround لطلب دراسة استكشاف، دعم فني، أو شراكة في مشاريع المسح الفضائي والجيولوجي.",
      },
      { property: "og:title", content: "Contact Loyal GeoGround" },
      { property: "og:description", content: "Reach the Loyal GeoGround team for surveys, support or partnerships." },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(CONTACT_LD) }],
  }),
  component: ContactPage,
});

function ContactPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setState({ ok: false, text: ar ? "البريد الإلكتروني غير صالح." : "Invalid email address." });
      return;
    }
    if (form.message.trim().length < 10) {
      setState({ ok: false, text: ar ? "الرسالة قصيرة جداً (10 أحرف على الأقل)." : "Message is too short (min 10 characters)." });
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("contact_messages").insert({
      name: form.name.trim(),
      email: form.email.trim(),
      subject: form.subject.trim() || null,
      message: form.message.trim(),
    });
    if (!error) {
      try {
        const r = await sendContactEmail({ data: { name: form.name, email: form.email, subject: form.subject, message: form.message } });
        if (!r.delivered) console.warn("contact email:", r.errors);
      } catch (e) {
        console.warn("contact email failed", e);
      }
    }
    setBusy(false);
    if (error) {
      setState({ ok: false, text: `${t("messageFailed")} — ${error.message}` });
      toast.error(t("messageFailed"));
      return;
    }
    setState({ ok: true, text: t("messageSent") });
    toast.success(t("messageSent"));
    setForm({ name: "", email: "", subject: "", message: "" });
  };

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("contact")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {ar
          ? "أرسل استفسارك أو طلب دراسة استكشاف وسيصلك الرد على بريدك الإلكتروني."
          : "Send your enquiry or exploration request and we'll reply by email."}
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <Alert className="mb-4">
              <Info className="size-4" />
              <AlertDescription>{t("beforeSendNote")}</AlertDescription>
            </Alert>

            <form onSubmit={submit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="c-name">{t("name")}</Label>
                  <Input id="c-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="c-email">{t("email")}</Label>
                  <Input
                    id="c-email"
                    type="email"
                    dir="ltr"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-subject">{t("subject")}</Label>
                <Input id="c-subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-msg">{t("message")}</Label>
                <Textarea id="c-msg" required rows={6} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              </div>

              {state ? (
                <Alert variant={state.ok ? "default" : "destructive"}>
                  {state.ok ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
                  <AlertDescription>{state.text}</AlertDescription>
                </Alert>
              ) : null}

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <MessageSquare className="size-4" />}
                {busy ? t("sending") : t("sendMessage")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 size-4 text-primary" />
              <div>
                <p className="font-semibold">{t("email")}</p>
                <a href="mailto:loyalyem@gmail.com" className="text-muted-foreground" dir="ltr">
                  loyalyem@gmail.com
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-4 text-primary" />
              <div>
                <p className="font-semibold">{ar ? "نطاق العمل" : "Coverage"}</p>
                <p className="text-muted-foreground">
                  {ar ? "اليمن والمنطقة العربية — تغطية عالمية للبيانات الفضائية" : "Yemen & the Arab region — global satellite data coverage"}
                </p>
              </div>
            </div>
            <p className="border-t pt-4 text-xs text-muted-foreground">© 2026 {t("developer")}</p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
