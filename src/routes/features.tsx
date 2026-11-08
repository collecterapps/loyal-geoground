import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { FeatureCard } from "@/components/FeatureCard";
import { FEATURE_GROUPS } from "@/lib/features-catalog";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: "قائمة الميزات — Loyal GeoGround" },
      { name: "description", content: "ميزات Loyal GeoGround: أدوات استكشاف المياه والمعادن والطاقة والآثار، المشاكل التي تحلها وميزتها التنافسية." },
      { property: "og:title", content: "Features — Loyal GeoGround" },
      { property: "og:description", content: "Every tool, the problem it solves, how it solves it and its competitive edge." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FeaturesPage,
});

function FeaturesPage() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  return (
    <AppShell>
      <section className="rounded-3xl gradient-hero px-6 py-10 text-center shadow-soft">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{ar ? "قائمة الميزات" : "Features"}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground">
          {ar ? "كل أداة: المشكلة التي تعالجها، الحل الذي تقدمه، وما يميزها عن غيرها." : "Each tool: the problem it tackles, the solution, and what sets it apart."}
        </p>
        <nav className="mt-5 flex flex-wrap justify-center gap-2">
          {FEATURE_GROUPS.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="rounded-full border border-primary/30 px-3 py-1 text-xs font-semibold hover:bg-primary/10">
              {ar ? g.ar : g.en}
            </a>
          ))}
        </nav>
      </section>
      {FEATURE_GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="mt-10 scroll-mt-20">
          <h2 className="text-xl font-extrabold">{ar ? g.ar : g.en}</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((f) =>
              f.tool ? (
                <Link key={f.en} to="/explore/$tool" params={{ tool: f.tool }} className="block h-full">
                  <FeatureCard f={f} ar={ar} detailed />
                </Link>
              ) : (
                <FeatureCard key={f.en} f={f} ar={ar} detailed />
              ),
            )}
          </div>
        </section>
      ))}
    </AppShell>
  );
}
