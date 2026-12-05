import { useEffect, useRef, useState } from "react";
import type { Map as SpatialMap, GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Layers, Loader2, Crosshair, X, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAP_LAYERS, LABELS_LAYER, gibsDate, type BaseKey } from "@/lib/map-layers";
import { saveMapBlob, surveyGeoJSON, surveyKML, type SurveyPoint } from "@/lib/map-export";
import { MapToolbar } from "./MapToolbar";

// MapLibre paint properties need plain hex colours (theme tokens use oklch, which it cannot parse).
const MAP_COLORS = { background: "#0b1d2a", primary: "#0ea5e9", halo: "#ffffff", label: "#0f172a" } as const;

export default function SurveyMap({ lat, lon, radiusKm, points = [], onPick, height = 420, ar = true, showTools = true, initialTerrain = false, name = "Loyal GeoGround", zoom }: {
  lat: number; lon: number; radiusKm: number; points?: SurveyPoint[]; onPick?: (lat: number, lon: number) => void;
  height?: number | string; ar?: boolean; showTools?: boolean; initialTerrain?: boolean; name?: string; zoom?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<SpatialMap | null>(null);
  const pick = useRef(onPick); pick.current = onPick;
  const [ready, setReady] = useState(false);
  const [base, setBase] = useState<BaseKey>("satellite");
  const [labels, setLabels] = useState(true);
  const [terrain, setTerrain] = useState(initialTerrain);
  const [exaggeration, setExaggeration] = useState(1.5);
  const [layersOpen, setLayersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [labelSize, setLabelSize] = useState(15);
  const data = { lat, lon, radiusKm, points, name };
  const currentBase = useRef(base); currentBase.current = base;
  const language = useRef(ar); language.current = ar;
  const initial = useRef({ lat, lon, radiusKm, points, name, zoom, initialTerrain });

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    void import("maplibre-gl").then(ml => {
      if (disposed || !container.current) return;
      ml.setMaxParallelImageRequests(12);
      const color = (key: keyof typeof MAP_COLORS) => MAP_COLORS[key];
      const input = initial.current;
      const m = new ml.Map({
        container: container.current,
        center: [input.lon, input.lat], zoom: input.zoom ?? 13,
        pitch: input.initialTerrain ? 60 : 0,
        maxPitch: 80, maxZoom: 21,
        canvasContextAttributes: { preserveDrawingBuffer: true },
        maxTileCacheSize: 100, cancelPendingTileRequestsWhileZooming: true,
        style: {
          version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
          sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": color("background") } }],
        },
      });
      map.current = m;
      m.addControl(new ml.ScaleControl(), "bottom-left");
      m.on("style.load", () => {
        if (disposed) return;
        m.addSource("survey", { type: "geojson", data: surveyGeoJSON(input) });
        m.addLayer({ id: "survey-area", type: "line", source: "survey", filter: ["==", ["geometry-type"], "Polygon"], paint: { "line-color": color("primary"), "line-width": 2.5 } });
        m.addLayer({ id: "survey-points", type: "circle", source: "survey", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 8, "circle-color": ["interpolate", ["linear"], ["coalesce", ["get", "score"], 0], 0, "#ef4444", 50, "#f59e0b", 70, "#22c55e"], "circle-stroke-width": 2, "circle-stroke-color": color("halo") } });
        m.addSource("center", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [input.lon, input.lat] } } });
        m.addLayer({ id: "center", type: "circle", source: "center", paint: { "circle-radius": 5, "circle-color": color("primary"), "circle-stroke-width": 2, "circle-stroke-color": color("halo") } });
        m.addLayer({ id: "point-labels", type: "symbol", source: "survey", filter: ["==", ["geometry-type"], "Point"], layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 14, "text-anchor": "bottom", "text-offset": [0, -0.8] }, paint: { "text-color": color("label"), "text-halo-color": color("halo"), "text-halo-width": 2 } });
        if (!input.zoom) {
          const bounds = new ml.LngLatBounds();
          const boundary = surveyGeoJSON(input).features[0]?.geometry.coordinates;
          if (boundary && Array.isArray(boundary[0])) {
            for (const p of boundary[0] as [number, number][]) bounds.extend(p);
            m.fitBounds(bounds, { padding: 45, duration: 0, maxZoom: 16 });
          }
        }
        m.on("click", event => pick.current?.(Number(event.lngLat.lat.toFixed(6)), Number(event.lngLat.lng.toFixed(6))));
        m.on("click", "survey-points", event => {
          const feature = event.features?.[0];
          if (feature) new ml.Popup().setLngLat(event.lngLat).setText(String(feature.properties?.["name"] ?? "")).addTo(m);
        });
        m.on("error", event => {
          const source = (event as unknown as { sourceId?: string }).sourceId;
          if (source === `base-${currentBase.current}`) {
            setLoading(false);
            setMessage(language.current ? "تعذر جلب بعض صور الطبقة؛ أعد المحاولة أو اختر طبقة بديلة." : "Some layer tiles could not load. Retry or select another layer.");
          } else if (source === "dem") {
            m.setTerrain(null); setTerrain(false);
            setMessage(language.current ? "تعذر نموذج الارتفاع؛ العرض المسطح متاح، ويمكن إعادة محاولة التضاريس." : "Elevation unavailable; the flat map remains available. Retry terrain.");
          } else if (source === "places") {
            if (!m.getSource("place-fallback")) {
              m.addSource("place-fallback", { type: "raster", tiles: [LABELS_LAYER.url], tileSize: 256, maxzoom: 19, attribution: "© Esri Reference" });
              m.addLayer({ id: "place-fallback", type: "raster", source: "place-fallback" });
            }
          }
        });
        setReady(true);
      });
      observer = new ResizeObserver(() => m.resize());
      observer.observe(container.current);
    }).catch(() => setMessage(ar ? "تعذر فتح الخريطة؛ حدّث الصفحة أو تحقق من دعم الرسوميات في المتصفح." : "Unable to open map; refresh or check browser graphics support."));
    return () => { disposed = true; observer?.disconnect(); map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const layer = MAP_LAYERS.find(l => l.key === base);
    if (!layer) return;
    setLoading(true); setMessage("");
    const id = `base-${base}`;
    if (!m.getSource(id)) {
      m.addSource(id, { type: "raster", tiles: [layer.url], tileSize: 256, maxzoom: layer.maxNative, attribution: layer.attribution });
      m.addLayer({ id, type: "raster", source: id, paint: { "raster-fade-duration": 150 } }, "survey-area");
    }
    for (const l of MAP_LAYERS) if (m.getLayer(`base-${l.key}`)) m.setLayoutProperty(`base-${l.key}`, "visibility", l.key === base ? "visible" : "none");
    const loaded = () => { if (m.isSourceLoaded(id)) { setLoading(false); clearTimeout(timeout); } };
    const timeout = setTimeout(() => { setLoading(false); setMessage(ar ? "المصدر بطيء أو غير متاح؛ أعد المحاولة أو اختر طبقة أخرى." : "Source is slow or unavailable; retry or choose another layer."); }, 15000);
    m.on("sourcedata", loaded); loaded();
    return () => { m.off("sourcedata", loaded); clearTimeout(timeout); };
  }, [ready, base, revision, ar]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    if (labels && !m.getSource("places")) {
      m.addSource("places", { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: "© OpenStreetMap / OpenMapTiles" });
      m.addLayer({ id: "place-labels", type: "symbol", source: "places", "source-layer": "place", layout: { "text-field": ["coalesce", ["get", ar ? "name:ar" : "name:en"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": labelSize, "text-max-width": 9 }, paint: { "text-color": MAP_COLORS.label, "text-halo-color": MAP_COLORS.halo, "text-halo-width": 2 } });
    }
    if (m.getLayer("place-labels")) {
      m.setLayoutProperty("place-labels", "visibility", labels ? "visible" : "none");
      m.setLayoutProperty("place-labels", "text-size", labelSize);
      m.setLayoutProperty("place-labels", "text-field", ["coalesce", ["get", ar ? "name:ar" : "name:en"], ["get", "name"]]);
    }
    if (m.getLayer("place-fallback")) m.setLayoutProperty("place-fallback", "visibility", labels ? "visible" : "none");
  }, [ready, labels, labelSize, ar]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    if (terrain && !m.getSource("dem")) m.addSource("dem", { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], tileSize: 256, encoding: "terrarium", maxzoom: 15, attribution: "Elevation © Mapzen / AWS Open Data" });
    m.setTerrain(terrain ? { source: "dem", exaggeration } : null);
    m.easeTo({ pitch: terrain ? 60 : 0, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450 });
  }, [ready, terrain, exaggeration]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    (m.getSource("survey") as GeoJSONSource | undefined)?.setData(surveyGeoJSON(data));
    (m.getSource("center") as GeoJSONSource | undefined)?.setData({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lon, lat] } });
    m.jumpTo({ center: [lon, lat] });
  }, [ready, lat, lon, radiusKm, points, name]);

  const exportMap = (kind: "png" | "kml" | "geojson") => {
    const m = map.current;
    if (kind === "geojson") return saveMapBlob(new Blob([JSON.stringify(surveyGeoJSON(data), null, 2)], { type: "application/geo+json" }), `${name}.geojson`);
    if (kind === "kml") return saveMapBlob(new Blob([surveyKML(data, m ? { lat: m.getCenter().lat, lon: m.getCenter().lng, bearing: m.getBearing(), pitch: m.getPitch(), range: Math.max(100, radiusKm * 2000) } : undefined)], { type: "application/vnd.google-earth.kml+xml" }), `${name}.kml`);
    if (!m || !ready) return;
    if (loading || !m.areTilesLoaded()) return setMessage(ar ? "انتظر اكتمال صور الخريطة قبل تنزيل PNG." : "Wait for map tiles to finish loading before downloading PNG.");
    setBusy(true);
    m.once("render", () => {
      try { m.getCanvas().toBlob(blob => { setBusy(false); if (blob) saveMapBlob(blob, `${name}.png`); else setMessage(ar ? "تعذر إنشاء الصورة؛ حاول مجددًا." : "Image export failed; retry."); }, "image/png"); }
      catch { setBusy(false); setMessage(ar ? "المصدر يمنع تصدير الصورة؛ اختر طبقة أخرى." : "This source prevents image export; choose another layer."); }
    });
    m.triggerRepaint();
  };
  const locate = () => {
    if (!navigator.geolocation) return setMessage(ar ? "تحديد الموقع غير متاح." : "Location unavailable.");
    navigator.geolocation.getCurrentPosition(p => { map.current?.jumpTo({ center: [p.coords.longitude, p.coords.latitude] }); onPick?.(p.coords.latitude, p.coords.longitude); }, () => setMessage(ar ? "تعذر تحديد الموقع؛ تحقق من إذن الموقع." : "Location failed; check location permission."), { enableHighAccuracy: true, timeout: 12000 });
  };
  const cfg = MAP_LAYERS.find(l => l.key === base);
  return <div className="survey-map isolate min-w-0 overflow-hidden rounded-lg border bg-background">
    <div className="relative" style={{ height }}>
      <div ref={container} className="size-full" />
      {showTools && <div className="absolute start-2 top-2 z-10 flex gap-1"><Button size="icon" variant="outline" title={ar ? "الطبقات" : "Layers"} aria-label={ar ? "الطبقات" : "Layers"} onClick={() => setLayersOpen(v => !v)}><Layers /></Button><Button size="icon" variant="outline" title="GPS" aria-label="GPS" onClick={locate}><Crosshair /></Button></div>}
      {loading && <span role="status" className="pointer-events-none absolute end-2 top-2 flex items-center gap-1 rounded bg-background/90 px-2 py-1 text-xs"><Loader2 className="size-3 animate-spin" />{ar ? "تحميل الطبقة" : "Loading layer"}</span>}
      {layersOpen && <div className="absolute start-2 top-14 z-20 max-h-[75%] w-72 max-w-[calc(100%-1rem)] overflow-y-auto rounded-lg border bg-background p-3 shadow-soft">
        <div className="mb-2 flex items-center justify-between"><b className="text-sm">{ar ? "طبقات الخريطة" : "Map layers"}</b><Button size="icon" variant="ghost" aria-label={ar ? "إغلاق الطبقات" : "Close layers"} onClick={() => setLayersOpen(false)}><X /></Button></div>
        {MAP_LAYERS.map(l => <Button key={l.key} variant={base === l.key ? "secondary" : "ghost"} className="mb-1 h-auto w-full justify-start text-start text-xs" onClick={() => { setBase(l.key); setLayersOpen(false); }}>{ar ? l.ar : l.en}</Button>)}
        <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={labels} onChange={e => setLabels(e.target.checked)} />{ar ? "أسماء الأماكن" : "Place names"}</label>
        <label className="mt-2 flex items-center justify-between gap-2 text-xs">{ar ? "حجم المسميات" : "Label size"}<select aria-label={ar ? "حجم المسميات" : "Label size"} value={labelSize} className="rounded border bg-background p-1" onChange={e => setLabelSize(Number(e.target.value))}>{[13, 15, 18, 21].map(n => <option key={n}>{n}</option>)}</select></label>
      </div>}
    </div>
    {message && <div role="alert" className="flex flex-wrap items-center gap-2 border-t bg-muted px-3 py-2 text-xs"><span className="min-w-0 flex-1">{message}</span><Button size="sm" variant="outline" onClick={() => { const m = map.current; const id = `base-${base}`; if (m?.getLayer(id)) m.removeLayer(id); if (m?.getSource(id)) m.removeSource(id); setRevision(n => n + 1); }}><RefreshCw />{ar ? "إعادة المحاولة" : "Retry"}</Button><Button size="sm" variant="outline" onClick={() => setLayersOpen(true)}>{ar ? "طبقة بديلة" : "Alternative layer"}</Button></div>}
    {(base === "truecolor" || base === "thermal") && <p className="border-t px-3 py-1 text-xs text-muted-foreground">{ar ? cfg?.descAr : cfg?.descEn} · {ar ? "تاريخ المصدر" : "Source date"}: {gibsDate()}</p>}
    <MapToolbar ar={ar} ready={ready} busy={busy} terrain={terrain} exaggeration={exaggeration} onTerrain={() => setTerrain(v => !v)} onExaggeration={setExaggeration} onZoom={n => map.current?.zoomTo((map.current?.getZoom() ?? 13) + n)} onRotate={() => { const m = map.current; if (m) m.jumpTo({ bearing: (m.getBearing() + 45) % 360 }); }} onReset={() => map.current?.jumpTo({ bearing: 0 })} onExport={exportMap} />
  </div>;
}