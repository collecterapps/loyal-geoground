import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ResultView } from "@/components/ResultView";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { AnalysisResult } from "@/lib/geo/types";
import { parseAnalysisResult } from "@/lib/geo/result-schema";
import { runSurveyFn } from "@/lib/geo.functions";
import { buildExplorationDocx, buildExplorationXlsx, downloadBlob } from "@/lib/report";
import { useI18n, useT } from "@/lib/i18n";
import { toast } from "sonner";
import { FileDown, FileSpreadsheet, Loader2, RefreshCw, Map as MapIcon, Sparkles, Save, Crosshair, Link2, NotebookPen } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { summarizeFieldNotesFn } from "@/lib/ai-notes.functions";
import { exportRowsXlsx } from "@/lib/xlsx-export";
import { earthWebUrl } from "@/lib/earth";
import { FallbackAdvisor } from "@/components/FallbackAdvisor";
import { Mountain } from "lucide-react";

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
  tool: "groundwater" | "minerals" | "energy" | "archaeology" | "caves" | "leaks";
  notes: string | null;
  parent_id: string | null;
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
  const [notes, setNotes] = useState("");
  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);

  const code = row?.code ?? "";
  const title = row?.title ?? "";

  useEffect(() => {
    supabase
      .from("explorations")
      .select("code, title, tool, latitude, longitude, radius_km, notes, parent_id")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => {
        setRow((data ?? null) as ExplorationRow | null);
        setNotes(data?.notes ?? "");
      });
    supabase
      .from("exploration_results")
      .select("summary")
      .eq("exploration_id", id)
      .eq("kind", "ai_summary")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setAiText(data?.summary ?? ""));
    supabase
      .from("exploration_results")
      .select("data")
      .eq("exploration_id", id)
      .in("kind", ["groundwater", "minerals", "energy", "archaeology", "caves", "leaks"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        setResult(parseAnalysisResult(data?.data));
        if (error) toast.error(error.message);
      });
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

  const saveNotes = async () => {
    setSavingNotes(true);
    const { error } = await supabase.from("explorations").update({ notes: notes.slice(0, 8000) }).eq("id", id);
    setSavingNotes(false);
    error ? toast.error(error.message) : toast.success(ar ? "تم حفظ الملاحظات" : "Notes saved");
  };

  const summarize = async () => {
    if (notes.trim().length < 10) return void toast.error(ar ? "اكتب ملاحظات (10 أحرف على الأقل)" : "Write notes first (10+ chars)");
    setAiBusy(true);
    try {
      const r = await summarizeFieldNotesFn({ data: { explorationId: id, notes, lang: ar ? "ar" : "en" } });
      setAiText(r.text);
    } catch (e) {
      toast.error((e as Error).message.slice(0, 200));
    } finally {
      setAiBusy(false);
    }
  };

  const downloadNotes = () =>
    exportRowsXlsx({
      filename: `${code || "exploration"}-notes.xlsx`,
      sheet: ar ? "الملاحظات" : "Notes",
      title: `${title} — ${code}`,
      subtitle: ar ? "الملاحظات الميدانية وملخص الذكاء الاصطناعي والنطاقات المرشحة" : "Field notes, AI summary and candidate targets",
      rtl: ar,
      columns: [
        { header: ar ? "البند" : "Item", key: "k", width: 26 },
        { header: ar ? "التفاصيل" : "Details", key: "v", width: 90 },
      ],
      rows: [
        { k: ar ? "الملاحظات الميدانية" : "Field notes", v: notes },
        { k: ar ? "ملخص الذكاء الاصطناعي" : "AI summary", v: aiText },
        ...(result?.targets ?? []).map((tg) => ({
          k: `${ar ? "نطاق مرشح" : "Target"} #${tg.rank}`,
          v: `${tg.latitude.toFixed(5)}, ${tg.longitude.toFixed(5)} · ${Math.round(tg.score * 100)}% · ${earthWebUrl(tg.latitude, tg.longitude)}`,
        })),
      ],
    });

  return (
    <AppShell>
      {result ? (
        <div className="space-y-4">
          {row?.parent_id ? (
            <Link to="/exploration/$id" params={{ id: row.parent_id }} className="inline-flex items-center gap-1 text-sm text-primary">
              <Link2 className="size-4" />
              {ar ? "مسح مرتبط — فتح العملية الأصلية" : "Linked survey — open parent exploration"}
            </Link>
          ) : null}
          <ResultView result={result} code={code} />

          {row ? <TargetSurveys parentId={id} row={row} result={result} ar={ar} /> : null}

          <Card>
            <CardContent className="space-y-3 p-4">
              <p className="flex items-center gap-2 font-bold">
                <NotebookPen className="size-4 text-primary" />
                {ar ? "ملاحظات المهندسين الميدانية" : "Engineers' field notes"}
              </p>
              <Textarea rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={ar ? "اكتب المشاهدات الميدانية، العينات، القياسات..." : "Field observations, samples, measurements..."} />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={saveNotes} disabled={savingNotes}>
                  {savingNotes ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                  {ar ? "حفظ الملاحظات" : "Save notes"}
                </Button>
                <Button onClick={summarize} disabled={aiBusy}>
                  {aiBusy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  {ar ? "ملخص AI" : "AI summary"}
                </Button>
                <Button variant="secondary" onClick={downloadNotes}>
                  <FileSpreadsheet className="size-4" />
                  {ar ? "تنزيل الملاحظات" : "Download notes"}
                </Button>
              </div>
              {aiText ? <div className="whitespace-pre-wrap rounded-xl border bg-primary/5 p-3 text-sm">{aiText}</div> : null}
            </CardContent>
          </Card>

          <FallbackAdvisor
            explorationId={id}
            ar={ar}
            failedTasks={[
              ...result.sources.filter((s) => s.status === "unavailable" && !/overpass/i.test(s.name)).map((s) => s.name),
              ...(result.events ?? []).filter((e) => e.step !== "nearby" && (e.status === "failed" || e.status === "fallback")).map((e) => (ar ? e.messageAr : e.messageEn).slice(0, 60)),
            ].slice(0, 8)}
          />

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
            <Link to="/map3d/$id" params={{ id }} className="sm:col-span-2">
              <Button size="lg" variant="outline" className="w-full">
                <Mountain className="size-4" />
                {ar ? "خريطة ثلاثية الأبعاد وتصديرها" : "3D terrain map & export"}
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

type SubSurvey = { key: string; lat: number; lon: number; rank: number; res?: AnalysisResult; busy?: boolean; savedId?: string };

/** Scan candidate target zones with the same tool and save them as new or linked explorations. */
function TargetSurveys({ parentId, row, result, ar }: { parentId: string; row: ExplorationRow; result: AnalysisResult; ar: boolean }) {
  const [items, setItems] = useState<SubSurvey[]>([]);
  const radius = Math.max(0.5, Math.min(2, row.radius_km / 3));
  const patch = (key: string, p: Partial<SubSurvey>) => setItems((x) => x.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const scan = async (lat: number, lon: number, rank: number) => {
    const key = `${rank}`;
    setItems((x) => (x.some((i) => i.key === key) ? x : [...x, { key, lat, lon, rank }]));
    patch(key, { busy: true });
    try {
      const res = (await runSurveyFn({ data: { tool: row.tool, latitude: lat, longitude: lon, radiusKm: radius } })) as AnalysisResult;
      patch(key, { res, busy: false });
    } catch (e) {
      patch(key, { busy: false });
      toast.error((e as Error).message.slice(0, 200));
    }
  };

  const save = async (it: SubSurvey, linked: boolean) => {
    if (!it.res) return;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const code = `LGG-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const { data: exp, error } = await supabase
      .from("explorations")
      .insert({
        user_id: u.user.id,
        code,
        title: `${row.title} — ${ar ? "نطاق" : "Target"} #${it.rank}`,
        tool: row.tool,
        latitude: it.lat,
        longitude: it.lon,
        radius_km: radius,
        status: "completed",
        parent_id: linked ? parentId : null,
      })
      .select("id")
      .single();
    if (error || !exp) return void toast.error(error?.message ?? "error");
    await supabase.from("exploration_results").insert({
      exploration_id: exp.id,
      user_id: u.user.id,
      kind: row.tool,
      confidence: it.res.confidence,
      summary: ar ? it.res.summaryAr : it.res.summaryEn,
      data: JSON.parse(JSON.stringify(it.res)),
    });
    patch(it.key, { savedId: exp.id });
    toast.success(linked ? (ar ? "حُفظ كمسح مرتبط" : "Saved as linked survey") : ar ? "حُفظ كعملية جديدة" : "Saved as new exploration");
  };

  const download = async (it: SubSurvey, kind: "docx" | "xlsx") => {
    if (!it.res) return;
    const t = `${row.title} — #${it.rank}`;
    const blob = kind === "docx" ? await buildExplorationDocx({ result: it.res, code: `${row.code}-T${it.rank}`, title: t }) : await buildExplorationXlsx({ result: it.res, code: `${row.code}-T${it.rank}`, title: t });
    downloadBlob(blob, `${row.code}-T${it.rank}.${kind}`);
  };

  if (!result.targets.length) return null;
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <p className="flex items-center gap-2 font-bold">
          <Crosshair className="size-4 text-primary" />
          {ar ? "مسح استكشافي للنطاقات المرشحة" : "Survey candidate target zones"}
        </p>
        <p className="text-xs text-muted-foreground">
          {ar ? `مسح تفصيلي بنصف قطر ${radius.toFixed(1)} كم حول كل نطاق، ثم الحفظ كعملية جديدة أو مرتبطة.` : `Detailed ${radius.toFixed(1)} km survey around each target, then save as new or linked.`}
        </p>
        <div className="space-y-2">
          {result.targets.map((tg) => {
            const it = items.find((i) => i.key === `${tg.rank}`);
            return (
              <div key={tg.rank} className="space-y-2 rounded-xl border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">#{tg.rank}</span>
                  <span dir="ltr" className="text-muted-foreground">{tg.latitude.toFixed(5)}, {tg.longitude.toFixed(5)}</span>
                  <span className="rounded bg-primary/10 px-2 text-xs">{Math.round(tg.score * 100)}%</span>
                  <Button size="sm" className="ms-auto" onClick={() => scan(tg.latitude, tg.longitude, tg.rank)} disabled={it?.busy}>
                    {it?.busy ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />}
                    {it?.res ? (ar ? "إعادة المسح" : "Rescan") : ar ? "مسح" : "Survey"}
                  </Button>
                </div>
                {it?.res ? (
                  <div className="space-y-2 rounded-lg bg-muted/40 p-2">
                    <p className="text-xs">
                      {ar ? "الإمكانية" : "Potential"}: <b>{Math.round(it.res.potential)}%</b> · {ar ? "الثقة" : "Confidence"}: <b>{Math.round(it.res.confidence)}%</b>
                    </p>
                    <p className="text-xs text-muted-foreground">{ar ? it.res.summaryAr : it.res.summaryEn}</p>
                    <div className="flex flex-wrap gap-1">
                      {it.savedId ? (
                        <Link to="/exploration/$id" params={{ id: it.savedId }}><Button size="sm" variant="outline">{ar ? "فتح العملية المحفوظة" : "Open saved"}</Button></Link>
                      ) : (
                        <>
                          <Button size="sm" variant="outline" onClick={() => save(it, true)}><Link2 className="size-3" />{ar ? "حفظ كمرتبطة" : "Save linked"}</Button>
                          <Button size="sm" variant="outline" onClick={() => save(it, false)}><Save className="size-3" />{ar ? "حفظ كعملية جديدة" : "Save as new"}</Button>
                        </>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => download(it, "docx")}>DOCX</Button>
                      <Button size="sm" variant="secondary" onClick={() => download(it, "xlsx")}>XLSX</Button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
