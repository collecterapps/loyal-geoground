import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ResultView } from "@/components/ResultView";
import { supabase } from "@/integrations/supabase/client";
import type { AnalysisResult } from "@/lib/geo/types";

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
  const [code, setCode] = useState<string>("");
  const [result, setResult] = useState<AnalysisResult | null>(null);

  useEffect(() => {
    supabase
      .from("explorations")
      .select("code")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => setCode(data?.code ?? ""));
    supabase
      .from("exploration_results")
      .select("data")
      .eq("exploration_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setResult((data?.data ?? null) as AnalysisResult | null));
  }, [id]);

  return (
    <AppShell>{result ? <ResultView result={result} code={code} /> : <p className="py-20 text-center">...</p>}</AppShell>
  );
}
