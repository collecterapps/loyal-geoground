import { useEffect, useRef, useState } from "react";
import type { Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Camera, FileDown, Globe2, Mountain, RotateCw } from "lucide-react";

export type Pt = { lat: number; lon: number; label: string; score?: number };

function circle(lat: number, lon: number, km: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push([lon + (km / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a), lat + (km / 110.57) * Math.sin(a)]);
  }
  return pts;
}

function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function Terrain3D({ center, radiusKm, points, name, ar }: { center: { lat: number; lon: number }; radiusKm: number; points: Pt[]; name: string; ar: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const [exag, setExag] = useState(1.6);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    (async () => {
      const ml = await import("maplibre-gl");
      if (dead || !el.current) return;
      const m = new ml.Map({
        container: el.current,
        canvasContextAttributes: { preserveDrawingBuffer: true },
        center: [center.lon, center.lat],
        zoom: 13,
        pitch: 65,
        bearing: -20,
        maxPitch: 85,
        style: {
          version: 8,
          sources: {
            sat: { type: "raster", tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 19, attribution: "© Esri, Maxar" },
            dem: { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], tileSize: 256, encoding: "terrarium", maxzoom: 15 },
          },
          layers: [
            { id: "sat", type: "raster", source: "sat" },
            { id: "hill", type: "hillshade", source: "dem", paint: { "hillshade-exaggeration": 0.35 } },
          ],
          terrain: { source: "dem", exaggeration: 1.6 },
          sky: {},
        },
      });
      m.addControl(new ml.NavigationControl({ visualizePitch: true }), "top-right");
      m.addControl(new ml.ScaleControl({}), "bottom-left");
      m.on("load", () => {
        m.addSource("area", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circle(center.lat, center.lon, radiusKm)] } } });
        m.addLayer({ id: "area-line", type: "line", source: "area", paint: { "line-color": "#38bdf8", "line-width": 3 } });
        m.addSource("pts", {
          type: "geojson",
          data: { type: "FeatureCollection", features: points.map((p) => ({ type: "Feature", properties: { label: p.label, score: p.score ?? 0.5 }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) },
        });
        m.addLayer({
          id: "pts",
          type: "circle",
          source: "pts",
          paint: { "circle-radius": 8, "circle-color": ["interpolate", ["linear"], ["get", "score"], 0, "#22c55e", 0.5, "#eab308", 1, "#ef4444"], "circle-stroke-color": "#fff", "circle-stroke-width": 2 },
        });
        m.on("click", "pts", (e: import("maplibre-gl").MapLayerMouseEvent) => {
          const f = e.features?.[0];
          if (!f) return;
          new ml.Popup().setLngLat(e.lngLat).setText(String(f.properties?.["label"] ?? "")).addTo(m);
        });
        const b = new ml.LngLatBounds();
        circle(center.lat, center.lon, radiusKm).forEach((c) => b.extend(c));
        m.fitBounds(b, { padding: 40, pitch: 65, duration: 0 });
        setReady(true);
      });
      map.current = m;
    })();
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map.current?.setTerrain({ source: "dem", exaggeration: exag });
  }, [exag]);

  const png = () => {
    const m = map.current;
    if (!m) return;
    m.once("render", () => m.getCanvas().toBlob((b) => b && save(b, `${name}-3d.png`)));
    m.triggerRepaint();
  };
  const geo = () => {
    const fc = {
      type: "FeatureCollection",
      features: [
        { type: "Feature", properties: { name: `${name} survey area`, radius_km: radiusKm }, geometry: { type: "Polygon", coordinates: [circle(center.lat, center.lon, radiusKm)] } },
        ...points.map((p) => ({ type: "Feature", properties: { name: p.label, score: p.score }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })),
      ],
    };
    save(new Blob([JSON.stringify(fc, null, 2)], { type: "application/geo+json" }), `${name}.geojson`);
  };
  const kml = () => {
    const ring = circle(center.lat, center.lon, radiusKm).map(([x, y]) => `${x},${y},0`).join(" ");
    const pm = points.map((p) => `<Placemark><name>${p.label.replace(/[<&]/g, "")}</name><Point><coordinates>${p.lon},${p.lat},0</coordinates></Point></Placemark>`).join("");
    const doc = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${name}</name><Placemark><name>Survey area</name><Polygon><outerBoundaryIs><LinearRing><coordinates>${ring}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>${pm}</Document></kml>`;
    save(new Blob([doc], { type: "application/vnd.google-earth.kml+xml" }), `${name}.kml`);
  };

  return (
    <div className="space-y-3">
      <div className="relative isolate z-0 h-[70vh] min-h-[420px] overflow-hidden rounded-2xl border">
        <div ref={el} className="size-full" />
      </div>
      <div className="flex items-center gap-3">
        <Mountain className="size-4 shrink-0 text-primary" />
        <span className="shrink-0 text-xs">{ar ? "تضخيم التضاريس" : "Terrain exaggeration"} ×{exag.toFixed(1)}</span>
        <Slider min={1} max={4} step={0.1} value={[exag]} onValueChange={(v) => setExag(v[0] ?? 1.6)} />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button variant="outline" disabled={!ready} onClick={() => map.current?.easeTo({ bearing: (map.current.getBearing() + 90) % 360, duration: 1200 })}>
          <RotateCw className="size-4" />
          {ar ? "تدوير" : "Rotate"}
        </Button>
        <Button variant="secondary" disabled={!ready} onClick={png}>
          <Camera className="size-4" />
          PNG
        </Button>
        <Button variant="secondary" onClick={kml}>
          <Globe2 className="size-4" />
          KML
        </Button>
        <Button variant="secondary" onClick={geo}>
          <FileDown className="size-4" />
          GeoJSON
        </Button>
      </div>
    </div>
  );
}
