import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { MapPicker } from "@/components/map/MapPicker";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, useT } from "@/lib/i18n";
import { MAP_LAYERS, LABELS_LAYER, CONFIDENCE_THRESHOLDS } from "@/lib/map-layers";
import type { AnalysisResult } from "@/lib/geo/types";
import { parseAnalysisResult } from "@/lib/geo/result-schema";
import { toast } from "sonner";
import { Save, ExternalLink } from "lucide-react";

type Search = { lat?: number | undefined; lon?: number | undefined; r?: number | undefined };

export const Route = createFileRoute("/_authenticated/map/$id")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    lat: s['lat'] === undefined ? undefined : Number(s['lat']),
    lon: s['lon'] === undefined ? undefined : Number(s['lon']),
    r: s['r'] === undefined ? undefined : Number(s['r']),
  }),
  head: () => ({
    meta: [
      { title: "الخريطة التفاعلية — Loyal GeoGround" },
      { name: "description", content: "عرض الخريطة التفاعلية لموقع الاستكشاف مع الطبقات والنطاقات المرشحة والبوصلة وتحديد الموقع." },
      { property: "og:title", content: "Interactive map — Loyal GeoGround" },
      { property: "og:description", content: "Exploration map with layers, candidate targets, compass and GPS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapPage,
});

function MapPage() {
  const { id } = Route.useParams();
  const search = Route.useSearch();
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const isNew = id === "new";

  const [lat, setLat] = useState(search.lat ?? 13.210413);
  const [lon, setLon] = useState(search.lon ?? 44.296122);
  const [radius, setRadius] = useState(search.r ?? 5);
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [targets, setTargets] = useState<AnalysisResult["targets"]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isNew) return;
    supabase
      .from("explorations")
      .select("code,title,latitude,longitude,radius_km")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setCode(data.code);
        setTitle(data.title);
        setLat(data.latitude);
        setLon(data.longitude);
        setRadius(data.radius_km);
      });
    supabase
      .from("exploration_results")
      .select("data")
      .eq("exploration_id", id)
      .in("kind", ["groundwater", "minerals", "energy", "archaeology", "caves", "leaks"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        const r = parseAnalysisResult(data?.data);
        setTargets(r?.targets ?? []);
      });
  }, [id, isNew]);

  const saveLocation = async () => {
    if (isNew) return;
    setSaving(true);
    const { error } = await supabase
      .from("explorations")
      .update({ latitude: lat, longitude: lon, radius_km: radius })
      .eq("id", id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("saved"));
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-extrabold">{t("mapView")}</h1>
          {code ? <Badge variant="secondary">{code}</Badge> : null}
          {title ? <span className="text-sm text-muted-foreground">{title}</span> : null}
          {!isNew ? (
            <Link to="/exploration/$id" params={{ id }} className="ms-auto">
              <Button variant="outline" size="sm" className="rounded-full">
                <ExternalLink className="size-4" />
                {t("view")}
              </Button>
            </Link>
          ) : null}
        </div>

        <Card>
          <CardContent className="p-3">
            <MapPicker
              lat={lat}
              lon={lon}
              radiusKm={radius}
              targets={targets}
              height={560}
              onPick={(la, lo) => {
                setLat(la);
                setLon(lo);
              }}
            />
            <p className="mt-2 text-center text-xs text-muted-foreground">{t("dragMarker")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{t("latitude")}</Label>
              <Input type="number" step="0.000001" value={lat} onChange={(e) => setLat(Number(e.target.value))} />
            </div>
            <div className="space-y-2">
              <Label>{t("longitude")}</Label>
              <Input type="number" step="0.000001" value={lon} onChange={(e) => setLon(Number(e.target.value))} />
            </div>
            <div className="space-y-3 sm:col-span-2">
              <Label>
                {t("radius")}: {radius}
              </Label>
              <Slider min={1} max={30} step={1} value={[radius]} onValueChange={(v) => setRadius(v[0] ?? 5)} />
            </div>
            {!isNew ? (
              <Button className="sm:col-span-2" onClick={saveLocation} disabled={saving}>
                <Save className="size-4" />
                {t("save")}
              </Button>
            ) : (
              <Link
                to="/explore/$tool"
                params={{ tool: "groundwater" }}
                className="sm:col-span-2"
              >
                <Button className="w-full">{t("startExploring")}</Button>
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5 text-sm">
            <p className="font-semibold">{t("layerCatalog")}</p>
            <ul className="space-y-2">
              {MAP_LAYERS.map((l) => (
                <li key={l.key} className="rounded-xl border bg-card/60 p-3">
                  <p className="font-medium">{ar ? l.ar : l.en}</p>
                  <p className="text-xs text-muted-foreground">{ar ? l.descAr : l.descEn}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{ar ? l.useAr : l.useEn}</p>
                </li>
              ))}
              <li className="rounded-xl border bg-card/60 p-3">
                <p className="font-medium">{ar ? LABELS_LAYER.ar : LABELS_LAYER.en}</p>
                <p className="text-xs text-muted-foreground">{ar ? LABELS_LAYER.descAr : LABELS_LAYER.descEn}</p>
              </li>
            </ul>
            <p className="pt-2 font-semibold">{t("legend")}</p>
            <ul className="space-y-1.5">
              {CONFIDENCE_THRESHOLDS.map((c) => (
                <li key={c.color} className="flex items-center gap-2 text-xs">
                  <span className="size-3 rounded-full" style={{ background: c.color }} />
                  {ar ? c.ar : c.en}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
