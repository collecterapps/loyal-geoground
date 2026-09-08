import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, CircleMarker, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Compass, Crosshair, Layers, Info, X, Plus, Minus } from "lucide-react";


export type MapTarget = { latitude: number; longitude: number; score: number; rank: number };

const pin = L.divIcon({
  className: "",
  html: `<div style="width:18px;height:18px;border-radius:50%;background:oklch(0.63 0.145 236);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.35)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

import { MAP_LAYERS, LABELS_LAYER, CONFIDENCE_THRESHOLDS, type BaseKey } from "@/lib/map-layers";

const BASES = Object.fromEntries(MAP_LAYERS.map((l) => [l.key, l])) as Record<BaseKey, (typeof MAP_LAYERS)[number]>;


function Recenter({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lon], map.getZoom(), { animate: true });
  }, [lat, lon, map]);
  return null;
}

function ClickHandler({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

function scoreColor(score: number) {
  return score >= 70 ? "#16a34a" : score >= 45 ? "#f59e0b" : "#ef4444";
}

/** Exposes the Leaflet instance to the surrounding React tree (used by the bottom zoom controls). */
function MapBridge({ onReady }: { onReady: (m: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    onReady(map);
  }, [map, onReady]);
  return null;
}


export default function LeafletMap({
  lat,
  lon,
  radiusKm,
  targets = [],
  onPick,
  height = 420,
  ar = true,
  showTools = true,
}: {
  lat: number;
  lon: number;
  radiusKm: number;
  targets?: MapTarget[];
  onPick?: (lat: number, lon: number) => void;
  height?: number;
  ar?: boolean;
  showTools?: boolean;
}) {
  const [base, setBase] = useState<BaseKey>("satellite");
  const [labels, setLabels] = useState(true);
  const [showTargets, setShowTargets] = useState(true);
  const [openLayers, setOpenLayers] = useState(false);
  const [openLegend, setOpenLegend] = useState(false);
  const [gps, setGps] = useState<{ lat: number; lon: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);

  const cfg = BASES[base];
  const baseList = useMemo(() => MAP_LAYERS, []);


  const locate = () => {
    setGpsError(null);
    if (!("geolocation" in navigator)) {
      setGpsError(ar ? "خدمة تحديد الموقع غير متاحة في هذا المتصفح" : "Geolocation is not supported by this browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const la = Number(pos.coords.latitude.toFixed(6));
        const lo = Number(pos.coords.longitude.toFixed(6));
        setGps({ lat: la, lon: lo });
        onPick?.(la, lo);
      },
      (err) => setGpsError((ar ? "تعذّر تحديد الموقع: " : "Location error: ") + err.message),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const btn =
    "pointer-events-auto rounded-lg border border-white/40 bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-md backdrop-blur transition hover:bg-white";

  return (
    <div className="relative overflow-hidden rounded-[0.9rem]" style={{ height }}>
      <MapContainer
        center={[lat, lon]}
        zoom={15}
        minZoom={3}
        maxZoom={21}
        zoomSnap={0.25}
        zoomDelta={0.5}
        wheelPxPerZoomLevel={90}
        zoomControl={false}
        preferCanvas
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom
      >
        <MapBridge onReady={setMap} />
        <TileLayer
          key={base}
          attribution={cfg.attribution}
          url={cfg.url}
          maxNativeZoom={cfg.maxNative}
          maxZoom={21}
          keepBuffer={4}
          updateWhenZooming={false}
          updateWhenIdle={false}
          detectRetina
        />
        {labels ? (
          <TileLayer
            url={LABELS_LAYER.url}
            maxNativeZoom={19}
            maxZoom={21}
            keepBuffer={4}
            updateWhenIdle={false}
            opacity={0.75}
          />
        ) : null}


        <Recenter lat={lat} lon={lon} />
        {onPick ? <ClickHandler onPick={onPick} /> : null}
        <Marker
          position={[lat, lon]}
          icon={pin}
          draggable={Boolean(onPick)}
          eventHandlers={
            onPick
              ? {
                  dragend: (e) => {
                    const ll = (e.target as L.Marker).getLatLng();
                    onPick(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
                  },
                }
              : {}
          }
        >
          {onPick ? (
            <Tooltip direction="top" offset={[0, -10]}>
              {ar ? "اسحب المؤشر لتغيير الموقع" : "Drag the marker to move the location"}
            </Tooltip>
          ) : null}
        </Marker>

        <Circle center={[lat, lon]} radius={radiusKm * 1000} pathOptions={{ color: "#38bdf8", weight: 2, fillOpacity: 0.08 }} />
        {gps ? (
          <CircleMarker center={[gps.lat, gps.lon]} radius={7} pathOptions={{ color: "#2563eb", fillColor: "#60a5fa", fillOpacity: 0.9 }}>
            <Tooltip direction="top">{ar ? "موقعي الحالي" : "My location"}</Tooltip>
          </CircleMarker>
        ) : null}
        {showTargets
          ? targets.map((t) => (
              <CircleMarker
                key={t.rank}
                center={[t.latitude, t.longitude]}
                radius={9}
                pathOptions={{ color: scoreColor(t.score), fillColor: scoreColor(t.score), fillOpacity: 0.75, weight: 2 }}
              >
                <Tooltip permanent direction="top" offset={[0, -8]}>
                  #{t.rank} · {t.score}%
                </Tooltip>
              </CircleMarker>
            ))
          : null}
      </MapContainer>

      {/* North / East orientation badge */}
      <div className="pointer-events-none absolute end-2 top-2 z-[500] flex size-14 items-center justify-center rounded-full border border-white/50 bg-white/85 shadow-md backdrop-blur">
        <div className="relative size-full">
          <Compass className="absolute inset-0 m-auto size-7 text-sky-600" />
          <span className="absolute inset-x-0 top-0.5 text-center text-[9px] font-bold text-slate-700">{ar ? "ش" : "N"}</span>
          <span className="absolute inset-y-0 right-0.5 my-auto h-3 text-[9px] font-bold leading-3 text-slate-700">{ar ? "شرق" : "E"}</span>
          <span className="absolute inset-x-0 bottom-0.5 text-center text-[9px] font-bold text-slate-500">{ar ? "ج" : "S"}</span>
          <span className="absolute inset-y-0 left-0.5 my-auto h-3 text-[9px] font-bold leading-3 text-slate-500">{ar ? "غ" : "W"}</span>
        </div>
      </div>

      {showTools ? (
        <div className="pointer-events-none absolute inset-y-2 start-2 z-[500] flex max-w-[85%] flex-col gap-2 overflow-y-auto pe-1">
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={btn} onClick={() => setOpenLayers((v) => !v)}>
              <Layers className="me-1 inline size-3.5" />
              {ar ? "الطبقات" : "Layers"}
            </button>
            <button type="button" className={btn} onClick={() => setOpenLegend((v) => !v)}>
              <Info className="me-1 inline size-3.5" />
              {ar ? "الأسطورة" : "Legend"}
            </button>
            <button type="button" className={btn} onClick={locate}>
              <Crosshair className="me-1 inline size-3.5" />
              {ar ? "تفعيل GPS" : "Enable GPS"}
            </button>
          </div>

          {openLayers ? (
            <div className="pointer-events-auto w-72 shrink-0 rounded-xl border border-white/50 bg-white/95 p-3 text-[11px] shadow-lg backdrop-blur">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="font-bold text-slate-800">{ar ? "طبقات الخريطة" : "Map layers"}</p>
                <button
                  type="button"
                  aria-label={ar ? "إغلاق" : "Close"}
                  onClick={() => setOpenLayers(false)}
                  className="grid size-6 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="space-y-1">
                {baseList.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setBase(v.key)}
                    className={`block w-full rounded-md px-2 py-1.5 text-start ${base === v.key ? "bg-sky-100 font-semibold text-sky-800" : "text-slate-600 hover:bg-slate-100"}`}
                  >
                    <span className="block">{ar ? v.ar : v.en}</span>
                    <span className="block text-[10px] font-normal text-slate-500">{ar ? v.descAr : v.descEn}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 space-y-1 border-t pt-2 text-slate-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
                  {ar ? LABELS_LAYER.ar : LABELS_LAYER.en}
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showTargets} onChange={(e) => setShowTargets(e.target.checked)} />
                  {ar ? "النطاقات المرشحة" : "Candidate targets"}
                </label>
              </div>
            </div>
          ) : null}

          {openLegend ? (
            <div className="pointer-events-auto w-72 shrink-0 rounded-xl border border-white/50 bg-white/95 p-3 text-[11px] leading-5 shadow-lg backdrop-blur">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="font-bold text-slate-800">{ar ? "أسطورة الخريطة وعتبات الثقة" : "Legend & confidence thresholds"}</p>
                <button
                  type="button"
                  aria-label={ar ? "إغلاق" : "Close"}
                  onClick={() => setOpenLegend(false)}
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <ul className="space-y-1.5 text-slate-700">
                {CONFIDENCE_THRESHOLDS.map((c) => (
                  <li key={c.color} className="flex items-center gap-2">
                    <span className="size-3 shrink-0 rounded-full" style={{ background: c.color }} />
                    {ar ? c.ar : c.en}
                  </li>
                ))}
                <li className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full border-2 border-sky-400" />
                  {ar ? "دائرة نطاق المسح (نصف القطر بالكيلومتر)" : "Survey radius circle (km)"}
                </li>
              </ul>
              <p className="mt-2 border-t pt-2 font-semibold text-slate-800">{ar ? "وصف الطبقات" : "Layer descriptions"}</p>
              <ul className="mt-1 space-y-1 text-slate-600">
                {MAP_LAYERS.map((l) => (
                  <li key={l.key}>
                    <b>{ar ? l.ar : l.en}:</b> {ar ? l.useAr : l.useEn}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {gpsError ? (
            <div className="pointer-events-auto max-w-64 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 shadow">{gpsError}</div>
          ) : null}
        </div>
      ) : null}

      {/* Zoom controls, bottom of the map frame */}
      <div className="absolute inset-x-0 bottom-2 z-[500] flex justify-center gap-2">
        <button
          type="button"
          aria-label="zoom in"
          onClick={() => map?.zoomIn()}
          className="grid size-9 place-items-center rounded-full border border-white/50 bg-white/90 text-slate-700 shadow-md backdrop-blur transition hover:bg-white"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          aria-label="zoom out"
          onClick={() => map?.zoomOut()}
          className="grid size-9 place-items-center rounded-full border border-white/50 bg-white/90 text-slate-700 shadow-md backdrop-blur transition hover:bg-white"
        >
          <Minus className="size-4" />
        </button>
      </div>
    </div>
  );
}

