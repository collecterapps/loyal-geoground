import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "التقارير — Loyal GeoGround" },
      { name: "description", content: "جميع عمليات الاستكشاف المحفوظة ونتائجها في منصة Loyal GeoGround." },
      { property: "og:title", content: "Reports — Loyal GeoGround" },
      { property: "og:description", content: "All saved explorations and their results." },
    ],
  }),
  component: ReportsPage,
});

type Row = { id: string; code: string; title: string; tool: string; created_at: string; latitude: number; longitude: number };

function ReportsPage() {
  const t = useT();
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    supabase
      .from("explorations")
      .select("id,code,title,tool,created_at,latitude,longitude")
      .order("created_at", { ascending: false })
      .then(({ data }) => setRows((data ?? []) as Row[]));
  }, []);

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("reports")}</h1>
      <div className="mt-4 space-y-3">
        {rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("noResults")}</p>
        ) : (
          rows.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-xs">
                      {r.code}
                    </Badge>
                    <Badge>{t(r.tool as "groundwater")}</Badge>
                  </div>
                  <p className="mt-1.5 font-semibold">{r.title}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)} · {new Date(r.created_at).toLocaleString()}
                  </p>
                </div>
                <Link to="/exploration/$id" params={{ id: r.id }}>
                  <Button size="sm" variant="outline">
                    {t("view")}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}
