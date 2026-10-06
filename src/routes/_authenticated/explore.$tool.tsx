import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { MapPicker } from "@/components/map/MapPicker";
import { ResultView } from "@/components/ResultView";
import { toast } from "sonner";
import { useI18n, useT, dict } from "@/lib/i18n";
import { runSurveyFn, geocodeFn } from "@/lib/geo.functions";
import { supabase } from "@/integrations/supabase/client";
import type { AnalysisResult, ToolType } from "@/lib/geo/types";
import { AnalysisTasks, type Task } from "@/components/AnalysisTasks";
import { Loader2, MapPin, Search, LocateFixed } from "lucide-react";

type GeoPlace = { name: string; country?: string; admin1?: string; latitude: number; longitude: number };

const TOOLS = ["groundwater", "minerals", "energy", "archaeology", "caves", "leaks"] as const;


export const Route = createFileRoute("/_authenticated/explore/$tool")({
  head: () => ({
    meta: [
      { title: "أداة الاستكشاف — Loyal GeoGround" },
      { name: "description", content: "تشغيل مسح فضائي وتحليل جيومكاني حقيقي للمنطقة المحددة وحفظ النتائج." },
      { property: "og:title", content: "Exploration tool — Loyal GeoGround" },
      { property: "og:description", content: "Run a real satellite survey and save the results." },
    ],
  }),
  component: ExplorePage,
});

function ExplorePage() {
  const { tool } = Route.useParams();
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const navigate = useNavigate();

  const toolType = (TOOLS.includes(tool as ToolType) ? tool : "groundwater") as ToolType;

  const [place, setPlace] = useState("");
  const [lat, setLat] = useState(13.2104130);
  const [lon, setLon] = useState(44.2961220);
  const [radius, setRadius] = useState(5);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [places, setPlaces] = useState<GeoPlace[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);

  const baseTasks = (): Task[] => [
    { key: "dem", label: t("taskDem"), status: "pending" },
    { key: "climate", label: t("taskClimate"), status: "pending" },
    { key: "spectral", label: t("taskSpectral"), status: "pending" },
    { key: "indices", label: t("taskIndices"), status: "pending" },
    { key: "targets", label: t("taskTargets"), status: "pending" },
    { key: "nearby", label: ar ? "جلب المواقع المحيطة (آبار، محاجر، طاقة، آثار، كهوف)" : "Nearby assets (wells, quarries, energy, heritage, caves)", status: "pending" },
  ];

  const setTask = (key: string, status: Task["status"], detail?: string) =>
    setTasks((prev) => prev.map((x) => (x.key === key ? { ...x, status, detail } : x)));

  const doGeocode = async () => {
    if (place.trim().length < 2) return;
    setSearching(true);
    setPlaces(null);
    try {
      const res = await geocodeFn({ data: { query: place.trim(), lang } });
      setPlaces(res.places ?? []);
    } catch (e) {
      setPlaces([]);
      toast.error((e as Error).message.slice(0, 140));
    } finally {
      setSearching(false);
    }
  };

  const [locating, setLocating] = useState(false);
  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error(ar ? "المتصفح لا يدعم تحديد الموقع" : "Geolocation not supported");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLon(Number(pos.coords.longitude.toFixed(6)));
        setPlace(ar ? "موقعي الحالي" : "My current location");
        setLocating(false);
        toast.success(ar ? `تم تحديد موقعك (دقة ±${Math.round(pos.coords.accuracy)} م)` : `Location set (±${Math.round(pos.coords.accuracy)} m)`);
      },
      (err) => {
        setLocating(false);
        toast.error(ar ? `تعذّر تحديد الموقع: ${err.message}` : `Could not get location: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const pickPlace = (pl: GeoPlace) => {
    setLat(Number(pl.latitude.toFixed(6)));
    setLon(Number(pl.longitude.toFixed(6)));
    setPlace(pl.name);
    setPlaces(null);
  };

  const run = async () => {
    setBusy(true);
    setResult(null);
    setTasks(baseTasks());
    const timers = [
      setTimeout(() => setTask("dem", "running"), 0),
      setTimeout(() => setTask("climate", "running"), 900),
      setTimeout(() => setTask("spectral", "running"), 1800),
    ];
    try {
      const r = (await runSurveyFn({
        data: { tool: toolType, latitude: lat, longitude: lon, radiusKm: radius },
      })) as AnalysisResult;
      timers.forEach(clearTimeout);

      const src = (needle: string) => r.sources.find((s) => s.name.toLowerCase().includes(needle));
      const dem = src("elevation");
      const clim = src("era5");
      const spec = src("sentinel");
      setTask(
        "dem",
        dem?.detail?.includes("fallback") ? "fallback" : "done",
        `${dem?.name ?? ""} ${dem?.detail ?? ""}`.trim(),
      );
      setTask("climate", clim?.status === "ok" ? "done" : "failed", clim?.detail);
      setTask("spectral", spec?.status === "ok" ? "done" : "failed", spec?.detail);
      setTask("indices", "done", `${r.indicators.length} ${ar ? "مؤشراً" : "indicators"} · ${r.overlay.length} ${ar ? "طبقة" : "layers"}`);
      setTask("targets", "done", `${r.targets.length} ${ar ? "نطاقاً مرشحاً" : "candidate targets"}`);

      setTask(
        "nearby",
        r.nearby?.length ? "done" : r.nearbyError ? "failed" : "done",
        r.nearby?.length ? `${r.nearby.length} ${ar ? "موقعاً" : "features"} · ${r.nearby.filter((f) => f.inArea).length} ${ar ? "داخل النطاق" : "in area"}` : r.nearbyError ?? (ar ? "لا توجد مواقع مسجّلة" : "none recorded"),
      );
      setResult(r);
      toast.success(ar ? "اكتمل المسح والتحليل" : "Survey completed");
    } catch (e) {
      timers.forEach(clearTimeout);
      const msg = (e as Error).message.slice(0, 300);
      setTasks((prev) => prev.map((x) => (x.status === "running" || x.status === "pending" ? { ...x, status: "failed", detail: msg } : x)));
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!result) return;
    setSaving(true);
    const { data: userRes } = await supabase.auth.getUser();
    const uid = userRes.user?.id;
    if (!uid) {
      setSaving(false);
      return;
    }
    const code = `LGG-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const { data: exp, error } = await supabase
      .from("explorations")
      .insert({
        user_id: uid,
        code,
        title: place.trim() || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
        tool: toolType,
        latitude: lat,
        longitude: lon,
        radius_km: radius,
        status: "completed",
      })
      .select("id, code")
      .single();
    if (error || !exp) {
      setSaving(false);
      toast.error(error?.message ?? "error");
      return;
    }
    const { error: rErr } = await supabase.from("exploration_results").insert([
      {
        exploration_id: exp.id,
        user_id: uid,
        kind: toolType,
        confidence: result.confidence,
        summary: ar ? result.summaryAr : result.summaryEn,
        data: JSON.parse(JSON.stringify(result)),
      },
      {
        exploration_id: exp.id,
        user_id: uid,
        kind: "layers",
        confidence: result.potential,
        summary: result.overlay.map((o) => `${ar ? o.nameAr : o.nameEn}: ${o.value}`).join(" | "),
        data: JSON.parse(
          JSON.stringify({ overlay: result.overlay, indicators: result.indicators, targets: result.targets, raw: result.raw }),
        ),
      },
    ]);
    setSaving(false);
    if (rErr) {
      toast.error(rErr.message);
      return;
    }
    toast.success(`${t("saved")} · ${exp.code}`);
    navigate({ to: "/exploration/$id", params: { id: exp.id } });
  };


  return (
    <AppShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">{t(toolType)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{dict[`${toolType}Desc`]?.[lang]}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {TOOLS.map((tt) => (
            <Button
              key={tt}
              size="sm"
              variant={tt === toolType ? "default" : "outline"}
              className="rounded-full"
              onClick={() => navigate({ to: "/explore/$tool", params: { tool: tt } })}
            >
              {t(tt)}
            </Button>
          ))}
        </div>

        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="space-y-2">
              <Label>{t("locationName")}</Label>
              <div className="flex gap-2">
                <Input
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && doGeocode()}
                  placeholder={t("searchPlaceholder")}
                />
                <Button variant="secondary" onClick={doGeocode} disabled={searching} aria-label={ar ? "بحث" : "Search"}>
                  {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
                </Button>
                <Button variant="outline" onClick={useMyLocation} disabled={locating} aria-label={ar ? "موقعي الحالي (GPS)" : "My location (GPS)"} title="GPS">
                  {locating ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}
                </Button>
              </div>

              {places ? (
                places.length ? (
                  <ul className="divide-y overflow-hidden rounded-xl border bg-card/60">
                    {places.map((pl, i) => (
                      <li key={`${pl.latitude}-${pl.longitude}-${i}`}>
                        <button
                          type="button"
                          onClick={() => pickPlace(pl)}
                          className="flex w-full items-start gap-2 px-3 py-2.5 text-start transition-colors hover:bg-accent"
                        >
                          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{pl.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {[pl.admin1, pl.country].filter(Boolean).join(" · ")} — {pl.latitude.toFixed(4)},{" "}
                              {pl.longitude.toFixed(4)}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl border bg-card/60 px-3 py-2.5 text-sm text-muted-foreground">
                    {ar ? "لم يتم العثور على نتائج مطابقة" : "No matching locations found"}
                  </p>
                )
              ) : null}
            </div>


            <MapPicker
              lat={lat}
              lon={lon}
              radiusKm={radius}
              height={520}
              onPick={(la, lo) => {
                setLat(la);
                setLon(lo);
              }}
            />


            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>{t("latitude")}</Label>
                <Input type="number" step="0.000001" value={lat} onChange={(e) => setLat(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>{t("longitude")}</Label>
                <Input type="number" step="0.000001" value={lon} onChange={(e) => setLon(Number(e.target.value))} />
              </div>
            </div>

            <div className="space-y-3">
              <Label>
                {t("radius")}: {radius}
              </Label>
              <Slider min={1} max={30} step={1} value={[radius]} onValueChange={(v) => setRadius(v[0] ?? 5)} />
            </div>

            <Button className="w-full" size="lg" onClick={run} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {busy ? t("running") : t("runAnalysis")}
            </Button>
          </CardContent>
        </Card>

        {tasks.length ? <AnalysisTasks tasks={tasks} onRetry={busy ? undefined : run} /> : null}



        {result ? (
          <>
            <ResultView result={result} />
            <Button className="w-full" size="lg" variant="secondary" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("saveToDb")}
            </Button>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
