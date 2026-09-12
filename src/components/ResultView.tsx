import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { MapPicker } from "@/components/map/MapPicker";
import { EarthView } from "@/components/map/EarthView";
import { useI18n, useT } from "@/lib/i18n";
import type { AnalysisResult } from "@/lib/geo/types";
import { Sparkles, Layers, Target, Database, ListChecks, Gauge, Globe2, MapPin } from "lucide-react";

export function ResultView({ result, code }: { result: AnalysisResult; code?: string }) {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [activeRank, setActiveRank] = useState<number | null>(result.targets[0]?.rank ?? null);
  const active = result.targets.find((z) => z.rank === activeRank) ?? null;


  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-primary" />
              {t("aiInsight")}
            </CardTitle>
            {code ? (
              <Badge variant="secondary" className="font-mono">
                {t("explorationCode")}: {code}
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm leading-7 text-foreground/90">{ar ? result.summaryAr : result.summaryEn}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Metric label={t("potential")} value={result.potential} tone="primary" />
            <Metric label={t("confidence")} value={result.confidence} tone="accent" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="size-4 text-primary" />
            {t("targets")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <MapPicker
            lat={result.latitude}
            lon={result.longitude}
            radiusKm={result.radiusKm}
            targets={result.targets}
            height={520}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {result.targets.map((z) => (
              <div
                key={z.rank}
                className={`rounded-xl border bg-card/60 p-3 text-sm transition-colors ${
                  active?.rank === z.rank ? "border-primary ring-1 ring-primary/40" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">#{z.rank}</span>
                  <Badge>{z.score}%</Badge>
                </div>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {z.latitude.toFixed(6)}, {z.longitude.toFixed(6)}
                </p>
                {z.depthMinM != null ? (
                  <p className="mt-1 text-xs">
                    {t("depth")}: {z.depthMinM}–{z.depthMaxM} m
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() => setActiveRank(z.rank)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-accent"
                >
                  <Globe2 className="size-3.5" />
                  {ar ? "عرض في Google Earth" : "View in Google Earth"}
                </button>
              </div>
            ))}
          </div>
          {active ? (
            <EarthView
              lat={active.latitude}
              lon={active.longitude}
              label={`${ar ? "النطاق المرشح" : "Candidate target"} #${active.rank} · ${active.score}%`}
              height={420}
            />
          ) : null}
        </CardContent>

      </Card>

      <NearbyCard result={result} ar={ar} />



      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Gauge className="size-4 text-primary" />
            {t("indicators")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {result.indicators.map((i) => (
            <div key={i.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">{ar ? i.labelAr : i.labelEn}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {Number.isFinite(i.value) ? i.value.toFixed(2) : "—"}
                  {i.unit ? ` ${i.unit}` : ""}
                </span>
              </div>
              <Progress value={Math.round(i.score * 100)} />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="size-4 text-primary" />
              {t("layers")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {result.overlay.map((o) => (
              <div key={o.nameEn} className="flex items-center justify-between border-b pb-2 text-sm last:border-0">
                <span className="text-muted-foreground">{ar ? o.nameAr : o.nameEn}</span>
                <span className="font-medium">{o.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="size-4 text-primary" />
              {t("recommendations")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {(ar ? result.recommendationsAr : result.recommendationsEn).map((r, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="leading-6">{r}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="size-4 text-primary" />
            {t("dataSources")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {result.sources.map((s) => (
            <Badge key={s.name} variant={s.status === "ok" ? "default" : "outline"}>
              {s.name}
              {s.detail ? ` · ${s.detail}` : ""}
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

const NEARBY_GROUPS = [
  { key: "water", ar: "الآبار والسدود ومصادر المياه", en: "Wells, dams & water sources" },
  { key: "mining", ar: "المحاجر والمناجم", en: "Quarries & mines" },
  { key: "energy", ar: "منشآت وشركات الطاقة", en: "Energy facilities & operators" },
  { key: "heritage", ar: "المواقع والمدن الأثرية", en: "Archaeological sites & cities" },
  { key: "caves", ar: "الكهوف والأنفاق", en: "Caves & tunnels" },
] as const;

function NearbyCard({ result, ar }: { result: AnalysisResult; ar: boolean }) {
  const features = result.nearby ?? [];
  if (!features.length && !result.nearbyError) return null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <MapPin className="size-4 text-primary" />
          {ar ? "المنشآت والمواقع داخل النطاق والقريبة منه" : "Assets & sites inside and near the area"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {result.nearbyError ? (
          <p className="text-sm text-muted-foreground">
            {ar ? "تعذّر جلب المواقع المحيطة حالياً: " : "Nearby lookup unavailable: "}
            {result.nearbyError}
          </p>
        ) : null}
        {NEARBY_GROUPS.map((g) => {
          const list = features.filter((f) => f.category === g.key);
          if (!list.length) return null;
          return (
            <div key={g.key} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{ar ? g.ar : g.en}</p>
                <Badge variant="secondary">
                  {list.length} · {list.filter((f) => f.inArea).length} {ar ? "داخل النطاق" : "in area"}
                </Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {list.slice(0, 12).map((f, i) => (
                  <div key={`${g.key}-${i}`} className="rounded-xl border bg-card/60 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{f.name}</span>
                      <Badge variant={f.inArea ? "default" : "outline"} className="shrink-0">
                        {f.distanceKm} {ar ? "كم" : "km"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-muted-foreground">{ar ? f.kindAr : f.kindEn}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      {f.latitude.toFixed(5)}, {f.longitude.toFixed(5)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: "primary" | "accent" }) {

  return (
    <div className="rounded-2xl border bg-card/60 p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={tone === "primary" ? "text-3xl font-bold text-primary" : "text-3xl font-bold text-foreground"}>
        {value}
        <span className="text-base font-medium text-muted-foreground">%</span>
      </p>
      <Progress className="mt-3" value={value} />
    </div>
  );
}
