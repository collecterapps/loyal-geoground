import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/stats")({
  head: () => ({
    meta: [
      { title: "الإحصائيات — Loyal GeoGround" },
      { name: "description", content: "إحصائيات عمليات الاستكشاف والنتائج المحفوظة حسب الأداة." },
      { property: "og:title", content: "Statistics — Loyal GeoGround" },
      { property: "og:description", content: "Exploration statistics by tool and saved results." },
    ],
  }),
  component: StatsPage,
});

function StatsPage() {
  const t = useT();
  const [tools, setTools] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [results, setResults] = useState(0);
  const [avg, setAvg] = useState(0);

  useEffect(() => {
    supabase
      .from("explorations")
      .select("tool")
      .then(({ data }) => {
        const rows = data ?? [];
        setTotal(rows.length);
        const m: Record<string, number> = {};
        for (const r of rows) m[r.tool] = (m[r.tool] ?? 0) + 1;
        setTools(m);
      });
    supabase
      .from("exploration_results")
      .select("confidence")
      .then(({ data }) => {
        const rows = data ?? [];
        setResults(rows.length);
        const vals = rows.map((r) => Number(r.confidence ?? 0));
        setAvg(vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0);
      });
  }, []);

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("stats")}</h1>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Stat label={t("totalExplorations")} value={total} />
        <Stat label={t("savedResults")} value={results} />
        <Stat label={t("avgPotential")} value={`${avg}%`} />
      </div>
      <Card className="mt-4">
        <CardContent className="space-y-2 p-5">
          <p className="text-sm font-semibold">{t("byTool")}</p>
          {Object.entries(tools).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border-b pb-2 text-sm last:border-0">
              <span className="text-muted-foreground">{t(k as "groundwater")}</span>
              <span className="font-bold">{v}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-3xl font-extrabold text-primary">{value}</p>
      </CardContent>
    </Card>
  );
}
