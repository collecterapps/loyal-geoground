import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ResultView } from "@/components/ResultView";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { AnalysisResult } from "@/lib/geo/types";
import { buildExplorationDocx, buildExplorationXlsx, downloadBlob } from "@/lib/report";
import { useT } from "@/lib/i18n";
import { toast } from "sonner";
import { FileDown, FileSpreadsheet, Loader2 } from "lucide-react";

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

function ExplorationPage() {
  const { id } = Route.useParams();
  const t = useT();
  const [code, setCode] = useState<string>("");
  const [title, setTitle] = useState<string>("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    supabase
      .from("explorations")
      .select("code, title")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => {
        setCode(data?.code ?? "");
        setTitle(data?.title ?? "");
      });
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

  return (
    <AppShell>
      {result ? (
        <div className="space-y-4">
          <ResultView result={result} code={code} />
          <div className="grid gap-3 sm:grid-cols-2">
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
