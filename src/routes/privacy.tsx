import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n, useT } from "@/lib/i18n";

const LD = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "سياسة الخصوصية — Loyal GeoGround",
  url: "https://loyal-geoground.lovable.app/privacy",
  isPartOf: { "@type": "WebSite", name: "Loyal GeoGround", url: "https://loyal-geoground.lovable.app" },
};

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "سياسة الخصوصية — Loyal GeoGround" },
      {
        name: "description",
        content: "كيف تجمع منصة Loyal GeoGround بياناتك وتخزّنها وتحميها: بيانات الحساب، مواقع الاستكشاف، ونتائج التحليل.",
      },
      { property: "og:title", content: "Privacy policy — Loyal GeoGround" },
      { property: "og:description", content: "How Loyal GeoGround collects, stores and protects your data." },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(LD) }],
  }),
  component: PrivacyPage,
});

const sections = [
  {
    ar: "البيانات التي نجمعها",
    en: "Data we collect",
    bodyAr:
      "نجمع بيانات الحساب (الاسم الكامل والبريد الإلكتروني)، وبيانات عمليات الاستكشاف (الإحداثيات، نطاق المسح، اسم المنطقة)، ونتائج التحليل والمؤشرات المستخرجة. لا نجمع أي بيانات دفع.",
    bodyEn:
      "We collect account data (full name and email), exploration data (coordinates, survey radius, area name), and analysis results with extracted indicators. No payment data is collected.",
  },
  {
    ar: "كيف نستخدم البيانات",
    en: "How we use data",
    bodyAr:
      "تُستخدم البيانات حصراً لتشغيل عمليات المسح والتحليل، وحفظ النتائج حسب رقم تعريف عملية الاستكشاف، وإنشاء التقارير القابلة للتنزيل، وتحسين دقة النماذج التحليلية.",
    bodyEn:
      "Data is used only to run surveys, store results per exploration ID, generate downloadable reports, and improve the accuracy of the analytical models.",
  },
  {
    ar: "التخزين والحماية",
    en: "Storage & protection",
    bodyAr:
      "تُخزَّن البيانات في قاعدة بيانات PostgreSQL مُدارة مع تفعيل أمان مستوى الصف (RLS)، بحيث لا يستطيع أي مستخدم الوصول إلى بيانات مستخدم آخر. كلمات المرور مُشفّرة ولا يمكن لأحد الاطلاع عليها.",
    bodyEn:
      "Data is stored in a managed PostgreSQL database with row-level security enabled, so no user can access another user's data. Passwords are hashed and never readable.",
  },
  {
    ar: "مصادر الطرف الثالث",
    en: "Third-party sources",
    bodyAr:
      "تعتمد المنصة على مصادر بيانات فضائية عامة مثل Copernicus/Sentinel و NASA و Landsat و OpenTopoData. تُرسل الإحداثيات فقط إلى هذه الخدمات لجلب البيانات الجغرافية، دون أي بيانات شخصية.",
    bodyEn:
      "The platform relies on public satellite data sources such as Copernicus/Sentinel, NASA, Landsat and OpenTopoData. Only coordinates are sent to these services — never personal data.",
  },
  {
    ar: "حقوقك",
    en: "Your rights",
    bodyAr:
      "يمكنك في أي وقت تعديل بيانات حسابك، أو حذف أي عملية استكشاف ونتائجها، أو طلب حذف حسابك بالكامل عبر صفحة «تواصل معنا».",
    bodyEn:
      "You may edit your account data, delete any exploration and its results, or request full account deletion at any time via the Contact page.",
  },
];

function PrivacyPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("privacy")}</h1>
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
