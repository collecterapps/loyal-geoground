import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n, useT } from "@/lib/i18n";

const LD = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "الشروط والأحكام — Loyal GeoGround",
  url: "https://loyal-geoground.lovable.app/terms",
  isPartOf: { "@type": "WebSite", name: "Loyal GeoGround", url: "https://loyal-geoground.lovable.app" },
};

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "الشروط والأحكام — Loyal GeoGround" },
      {
        name: "description",
        content: "شروط استخدام منصة Loyal GeoGround: نطاق الخدمة، دقة نتائج الاستكشاف، الملكية الفكرية ومسؤولية المستخدم.",
      },
      { property: "og:title", content: "Terms & conditions — Loyal GeoGround" },
      { property: "og:description", content: "Terms of use for the Loyal GeoGround exploration platform." },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(LD) }],
  }),
  component: TermsPage,
});

const sections = [
  {
    ar: "قبول الشروط",
    en: "Acceptance of terms",
    bodyAr: "باستخدامك منصة Loyal GeoGround فإنك توافق على هذه الشروط. إذا لم توافق عليها، يرجى عدم استخدام المنصة.",
    bodyEn: "By using Loyal GeoGround you agree to these terms. If you do not agree, please do not use the platform.",
  },
  {
    ar: "طبيعة النتائج ودقتها",
    en: "Nature and accuracy of results",
    bodyAr:
      "نتائج المسح والتحليل مؤشرات احتمالية مبنية على الاستشعار عن بعد والنمذجة الجيومكانية، وهي ليست بديلاً عن المسح الأرضي الجيوفيزيائي أو الحفر الاستكشافي. أي قرار حفر أو تنقيب يبقى مسؤولية المستخدم.",
    bodyEn:
      "Survey results are probabilistic indicators derived from remote sensing and geospatial modelling. They do not replace ground geophysical surveys or exploratory drilling. Any drilling decision remains the user's responsibility.",
  },
  {
    ar: "الاستخدام المسموح",
    en: "Permitted use",
    bodyAr:
      "يُمنع استخدام المنصة في أي نشاط مخالف للقوانين المحلية أو الدولية، أو محاولة إساءة استخدام واجهات البيانات أو تجاوز حدود الاستخدام العادل لمصادر الأقمار الصناعية.",
    bodyEn:
      "The platform must not be used for activity violating local or international law, nor to abuse the data APIs or exceed fair-use limits of the satellite data providers.",
  },
  {
    ar: "الحسابات والصلاحيات",
    en: "Accounts & permissions",
    bodyAr: "أنت مسؤول عن سرية بيانات دخولك. صلاحيات الإشراف تُمنح من إدارة المنصة فقط ويمكن سحبها في أي وقت.",
    bodyEn: "You are responsible for your credentials. Admin permissions are granted by the platform administration only and may be revoked at any time.",
  },
  {
    ar: "الملكية الفكرية",
    en: "Intellectual property",
    bodyAr:
      "الشعار والاسم والواجهات ونماذج التحليل ملكية لفريق Loyal (Loyal Team © 2026)، وتطوير المهندس كنعان الصالحي. بيانات الأقمار الصناعية تخضع لتراخيص مزوّديها (Copernicus, NASA, USGS).",
    bodyEn:
      "The logo, name, interfaces and analytical models belong to Loyal Team (© 2026), developed by Eng. Kanaan Al-Salehy. Satellite data remains subject to its providers' licences (Copernicus, NASA, USGS).",
  },
];

function TermsPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("terms")}</h1>
      <p className="mt-1 text-xs text-muted-foreground">{ar ? "آخر تحديث: 2026" : "Last updated: 2026"}</p>
      <div className="mt-4 space-y-3">
        {sections.map((s) => (
          <Card key={s.en}>
            <CardContent className="p-5">
              <h2 className="text-base font-bold">{ar ? s.ar : s.en}</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{ar ? s.bodyAr : s.bodyEn}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
