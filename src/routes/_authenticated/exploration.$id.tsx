import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ResultView } from "@/components/ResultView";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { AnalysisResult } from "@/lib/geo/types";
import { runSurveyFn } from "@/lib/geo.functions";
import { buildExplorationDocx, buildExplorationXlsx, downloadBlob } from "@/lib/report";
import { useI18n, useT } from "@/lib/i18n";
import { toast } from "sonner";
import { FileDown, FileSpreadsheet, Loader2, RefreshCw, Map as MapIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/exploration/$id")({
  head: () => ({
    meta: [
      { title: "تفاصيل عملية الاستكشاف — Loyal GeoGround" },
      { name: "description", content: "عرض نتائج عملية الاستكشاف المحفوظة والمؤشرات والنطاقات المرشحة." },
      { property: "og:title", content: "Exploration details — Loyal GeoGround" },
      { property: "og:description", content: "Saved exploration results, indicators and candidate targets." },
    ],
  }),
  component: ExplorationPage,
});

type ExplorationRow = {
  code: string;
  title: string;
  tool: "groundwater" | "minerals" | "energy" | "archaeology";
  latitude: number;
  longitude: number;
  radius_km: number;
};

function ExplorationPage() {
  const { id } = Route.useParams();
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [row, setRow] = useState<ExplorationRow | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const code = row?.code ?? "";
  const title = row?.title ?? "";

  useEffect(() => {
    supabase
      .from("explorations")
      .select("code, title, tool, latitude, longitude, radius_km")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => setRow((data ?? null) as ExplorationRow | null));
    supabase
      .from("exploration_results")
      .select("data")
      .eq("exploration_id", id)
      .neq("kind", "layers")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setResult((data?.data ?? null) as AnalysisResult | null));
  }, [id]);

  const exportFile = async (kind: "docx" | "xlsx") => {
    if (!result) return;
    setExporting(true);
    try {
      const blob =
        kind === "docx"
          ? await buildExplorationDocx({ result, code, title })
          : await buildExplorationXlsx({ result, code, title });
      downloadBlob(blob, `${code || "loyal-geoground"}.${kind}`);
      toast.success(t("downloadReport"));
    } catch (e) {
      toast.error((e as Error).message.slice(0, 160));
    } finally {
      setExporting(false);
    }
  };

  /** Re-run the full processing chain for this saved exploration and store the new results. */
  const refresh = async () => {
    if (!row) return;
    setRefreshing(true);
    try {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes.user?.id;
      if (!uid) throw new Error(ar ? "الجلسة منتهية" : "Session expired");

      const fresh = (await runSurveyFn({
        data: { tool: row.tool, latitude: row.latitude, longitude: row.longitude, radiusKm: row.radius_km },
      })) as AnalysisResult;

      const { error } = await supabase.from("exploration_results").insert([
        {
          exploration_id: id,
          user_id: uid,
          kind: row.tool,
          confidence: fresh.confidence,
          summary: ar ? fresh.summaryAr : fresh.summaryEn,
          data: JSON.parse(JSON.stringify(fresh)),
        },
        {
          exploration_id: id,
          user_id: uid,
          kind: "layers",
          confidence: fresh.potential,
          summary: fresh.overlay.map((o) => `${ar ? o.nameAr : o.nameEn}: ${o.value}`).join(" | "),
          data: JSON.parse(
            JSON.stringify({ overlay: fresh.overlay, indicators: fresh.indicators, targets: fresh.targets, raw: fresh.raw }),
          ),
        },
      ]);
      if (error) throw new Error(error.message);

      await supabase.from("explorations").update({ status: "completed" }).eq("id", id);
      setResult(fresh);
      toast.success(ar ? "تم تحديث المسح والتحليل" : "Survey refreshed");
    } catch (e) {
      toast.error((e as Error).message.slice(0, 200));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AppShell>
      {result ? (
        <div className="space-y-4">
          <ResultView result={result} code={code} />

          <div className="grid gap-3 sm:grid-cols-2">
            <Button size="lg" onClick={refresh} disabled={refreshing || !row}>
              {refreshing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {ar ? "تحديث المسح والتحليل" : "Refresh survey & analysis"}
            </Button>
            <Link to="/map/$id" params={{ id }}>
              <Button size="lg" variant="outline" className="w-full">
                <MapIcon className="size-4" />
                {ar ? "عرض الخريطة التفاعلية" : "Open interactive map"}
              </Button>
            </Link>
            <Button size="lg" variant="secondary" onClick={() => exportFile("docx")} disabled={exporting}>
              {exporting ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
              DOCX
            </Button>
            <Button size="lg" variant="secondary" onClick={() => exportFile("xlsx")} disabled={exporting}>
              {exporting ? <Loader2 className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}
              XLSX
            </Button>
          </div>
        </div>
      ) : (
        <p className="py-20 text-center">...</p>
      )}
    </AppShell>
  );
}
