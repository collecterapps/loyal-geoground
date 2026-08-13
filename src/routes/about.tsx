import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/Logo";
import { useI18n, useT } from "@/lib/i18n";
import { Satellite, Radar, Thermometer, Waves, ShieldCheck, Database } from "lucide-react";

const ORG_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Loyal GeoGround",
  url: "https://loyal-geoground.lovable.app",
  logo: "https://loyal-geoground.lovable.app/icon-512.png",
  founder: { "@type": "Person", name: "Eng. Kanaan Al-Salehy" },
  description:
    "Satellite survey and subsurface exploration platform for groundwater, minerals, energy resources and buried archaeological sites.",
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "loyalyem@gmail.com",
      availableLanguage: ["ar", "en"],
    },
  ],
};

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "حول منصة Loyal GeoGround — المسح الفضائي واستكشاف الموارد" },
      {
        name: "description",
        content:
          "تعرّف على منصة Loyal GeoGround: تقنيات الاستشعار عن بعد، بيانات Sentinel و Landsat، نماذج الارتفاع الرقمية والتحليل الجيومكاني لاستكشاف المياه الجوفية والمعادن والطاقة والمواقع المدفونة.",
      },
      { property: "og:title", content: "About Loyal GeoGround" },
      { property: "og:description", content: "How the Loyal GeoGround satellite exploration platform works." },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(ORG_LD) }],
  }),
  component: AboutPage,
});

const pillars = [
  { icon: Satellite, ar: "بيانات Sentinel-2 و Landsat-8", en: "Sentinel-2 & Landsat-8 imagery", dAr: "مرئيات متعددة الأطياف مع تصحيح إشعاعي وهندسي ونسب طيفية (Band Ratios).", dEn: "Multispectral imagery with radiometric/geometric correction and band ratios." },
  { icon: Radar, ar: "SAR ونماذج الارتفاع الرقمية", en: "SAR & digital elevation models", dAr: "Copernicus DEM و SRTM و ASTER لاستخراج الميل والانحناء والخطوط البنيوية.", dEn: "Copernicus DEM, SRTM and ASTER for slope, curvature and lineaments." },
  { icon: Thermometer, ar: "التحليل الحراري والأشعة تحت الحمراء", en: "Thermal & infrared analysis", dAr: "رصد الشذوذ الحراري لكشف الفراغات والرطوبة والمباني المدفونة.", dEn: "Thermal anomaly detection for voids, moisture and buried structures." },
  { icon: Waves, ar: "الهيدرولوجيا والأنهار القديمة", en: "Hydrology & paleo-channels", dAr: "شبكات التصريف ومؤشر الرطوبة الطبوغرافي ومسارات الأنهار المطمورة.", dEn: "Drainage networks, topographic wetness index and buried river paths." },
  { icon: Database, ar: "حفظ واسترجاع النتائج", en: "Persistent results", dAr: "كل عملية استكشاف تُحفظ برقم تعريف مع طبقاتها ومؤشراتها في قاعدة PostgreSQL.", dEn: "Every exploration is stored with its ID, layers and indicators in PostgreSQL." },
  { icon: ShieldCheck, ar: "شفافية المصادر", en: "Source transparency", dAr: "سجل أحداث لكل خطوة مع بيان المصدر البديل المستخدم عند تعذّر المصدر الأساسي.", dEn: "A step-by-step event log naming any fallback source used." },
];

function AboutPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";

  return (
    <AppShell>
      <section className="rounded-3xl gradient-hero px-6 py-12 text-center shadow-soft sm:px-10">
        <LogoMark size={72} className="mx-auto rounded-2xl shadow-float" />
        <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{t("about")}</h1>
        <p className="mx-auto mt-3 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">{t("heroLead")}</p>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        {pillars.map((p) => (
          <Card key={p.en}>
            <CardContent className="flex gap-4 p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl gradient-sky text-primary-foreground">
                <p.icon className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-bold">{ar ? p.ar : p.en}</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{ar ? p.dAr : p.dEn}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="mt-8">
        <CardContent className="space-y-3 p-6 text-sm leading-7">
          <h2 className="text-lg font-bold">{ar ? "منهجية العمل" : "Methodology"}</h2>
          <ol className="list-inside list-decimal space-y-1.5 text-muted-foreground">
            <li>{ar ? "تحديد المنطقة بالبحث بالعنوان أو بالنقر على الخريطة التفاعلية." : "Define the area by address search or by clicking the interactive map."}</li>
            <li>{ar ? "جلب المرئيات الفضائية ونماذج الارتفاع والبيانات المناخية." : "Fetch satellite imagery, elevation models and climate data."}</li>
            <li>{ar ? "المعالجة الطيفية والحرارية واستخراج المؤشرات." : "Spectral and thermal processing with index extraction."}</li>
            <li>{ar ? "تقاطع الطبقات وترتيب النطاقات المرشحة وتقدير الأعماق." : "Overlay analysis, target ranking and depth estimation."}</li>
            <li>{ar ? "حفظ النتائج في قاعدة البيانات وتصديرها بصيغة DOCX أو XLSX." : "Save results to the database and export as DOCX or XLSX."}</li>
          </ol>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/explore/$tool" params={{ tool: "groundwater" }}>
              <Button className="rounded-full px-6">{t("startExploring")}</Button>
            </Link>
            <Link to="/contact">
              <Button variant="outline" className="rounded-full px-6">
                {t("contact")}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
