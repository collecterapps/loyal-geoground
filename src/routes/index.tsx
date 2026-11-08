import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Droplets,
  Gem,
  Flame,
  Landmark,
  Satellite,
  Radar,
  Thermometer,
  Waves,
  Map,
  Mountain,
  LayoutList,
  FileDown,
  Database,
  RefreshCw,
  Brain,
  Languages,
  Smartphone,
  ShieldCheck,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { FeatureCard } from "@/components/FeatureCard";
import { FEATURE_GROUPS } from "@/lib/features-catalog";
import { useI18n, useT, dict } from "@/lib/i18n";

const SITE_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://loyal-geoground.lovable.app/#website",
      name: "Loyal GeoGround",
      url: "https://loyal-geoground.lovable.app",
      inLanguage: ["ar", "en"],
      publisher: { "@id": "https://loyal-geoground.lovable.app/#org" },
    },
    {
      "@type": "Organization",
      "@id": "https://loyal-geoground.lovable.app/#org",
      name: "Loyal GeoGround",
      url: "https://loyal-geoground.lovable.app",
      logo: "https://loyal-geoground.lovable.app/icon-512.png",
      founder: { "@type": "Person", name: "Eng. Kanaan Al-Salehy" },
      contactPoint: [
        { "@type": "ContactPoint", contactType: "customer support", email: "loyalyem@gmail.com", availableLanguage: ["ar", "en"] },
      ],
    },
    {
      "@type": "SoftwareApplication",
      name: "Loyal GeoGround",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Android, iOS, Windows",
      url: "https://loyal-geoground.lovable.app",
      description:
        "منصة المسح عبر الأقمار الصناعية واستكشاف المياه الجوفية والمعادن ومصادر الطاقة والمدن المدفونة باستخدام Sentinel و Landsat والتحليل الجيومكاني.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: [
        "Groundwater exploration",
        "Mineral exploration",
        "Energy resources exploration",
        "Buried cities & structures detection",
        "DOCX / XLSX reporting",
      ],
    },
  ],
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Loyal GeoGround — منصة المسح الفضائي واستكشاف الموارد تحت السطحية" },
      {
        name: "description",
        content:
          "منصة احترافية للمسح عبر الأقمار الصناعية واستكشاف المياه الجوفية والمعادن ومصادر الطاقة والمدن المدفونة باستخدام بيانات Sentinel و Landsat والتحليل الجيومكاني.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:title", content: "Loyal GeoGround — Satellite subsurface exploration" },
      {
        property: "og:description",
        content: "Groundwater, minerals, energy and buried-city exploration from satellite and geospatial data.",
      },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(SITE_LD) }],
  }),
  component: Index,
});


const tools = [
  { tool: "groundwater", icon: Droplets },
  { tool: "minerals", icon: Gem },
  { tool: "energy", icon: Flame },
  { tool: "archaeology", icon: Landmark },
  { tool: "caves", icon: Mountain },
  { tool: "leaks", icon: Radar },
] as const;

const capabilities = [
  { icon: Satellite, ar: "بيانات Sentinel-2 و Landsat-8", en: "Sentinel-2 & Landsat-8 data" },
  { icon: Radar, ar: "مسح راداري SAR ونماذج DEM", en: "SAR radar & DEM models" },
  { icon: Thermometer, ar: "تحليل حراري وأشعة تحت حمراء", en: "Thermal & infrared analysis" },
  { icon: Waves, ar: "الصدوع ومسارات الأنهار القديمة", en: "Faults & paleo-river channels" },
];

const welcomeFeatures = FEATURE_GROUPS.flatMap((g) => g.items).slice(0, 10);


function Index() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";

  return (
    <AppShell>
      <section className="relative overflow-hidden rounded-3xl gradient-hero px-6 py-14 text-center shadow-soft sm:px-10 sm:py-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{t("appName")}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-base font-semibold text-primary sm:text-lg">{t("tagline")}</p>
        <p className="mx-auto mt-4 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">{t("heroLead")}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/explore/$tool" params={{ tool: "groundwater" }}>
            <Button size="lg" className="rounded-full px-7">
              {t("startExploring")}
            </Button>
          </Link>
          <Link to="/about">
            <Button size="lg" variant="outline" className="rounded-full px-7">
              {t("learnMore")}
            </Button>
          </Link>

        </div>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        {tools.map((it) => (
          <Link key={it.tool} to="/explore/$tool" params={{ tool: it.tool }}>
            <Card className="group h-full transition-all hover:-translate-y-0.5 hover:shadow-float">
              <CardContent className="flex gap-4 p-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl gradient-sky text-primary-foreground">
                  <it.icon className="size-6" />
                </span>
                <div>
                  <h2 className="text-base font-bold">{t(it.tool)}</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {dict[`${it.tool}Desc`]?.[lang]}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </section>

      <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {capabilities.map((c) => (
          <div key={c.en} className="glass rounded-2xl p-4 text-center">
            <c.icon className="mx-auto size-6 text-primary" />
            <p className="mt-2 text-sm font-medium">{ar ? c.ar : c.en}</p>
          </div>
        ))}
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">{ar ? "الميزات والوظائف" : "Features & capabilities"}</h2>
          <p className="text-xs text-muted-foreground">
            {ar ? "كل ما تحتاجه لعملية مسح واستكشاف متكاملة" : "Everything you need for a complete survey workflow"}
          </p>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {welcomeFeatures.map((f) => (
            <FeatureCard key={f.en} f={f} ar={ar} />
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link to="/features">
            <Button size="lg" className="rounded-full px-8 shadow-float">
              {ar ? "استعرض قائمة الميزات كاملة" : "Explore all features"}
            </Button>
          </Link>
        </div>
      </section>

    </AppShell>
  );
}
