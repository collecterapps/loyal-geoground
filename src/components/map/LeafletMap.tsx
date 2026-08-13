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

const gibsDate = () => new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);

type BaseKey = "satellite" | "topo" | "relief" | "truecolor" | "thermal";

const BASES: Record<BaseKey, { ar: string; en: string; url: string; maxNative: number; attribution: string }> = {
  satellite: {
    ar: "مرئية فضائية عالية الدقة (Esri)",
    en: "High-resolution imagery (Esri)",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    maxNative: 19,
    attribution: "&copy; Esri, Maxar, Earthstar Geographics",
  },
  topo: {
    ar: "طبقة التضاريس والكنتور",
    en: "Topographic / contour layer",
    url: "https://a.tile.opentopomap.org/{z}/{x}/{y}.png",
    maxNative: 17,
    attribution: "&copy; OpenTopoMap (CC-BY-SA)",
  },
  relief: {
    ar: "الظل التضاريسي (Hillshade)",
    en: "Terrain hillshade",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}",
    maxNative: 16,
    attribution: "&copy; Esri Elevation",
  },
  truecolor: {
    ar: "مرئية يومية (NASA GIBS — VIIRS)",
    en: "Daily imagery (NASA GIBS — VIIRS)",
    url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${gibsDate()}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
    maxNative: 9,
    attribution: "NASA EOSDIS GIBS",
  },
  thermal: {
    ar: "حرارة سطح الأرض LST (MODIS)",
    en: "Land surface temperature (MODIS)",
    url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_Land_Surface_Temp_Day/default/${gibsDate()}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`,
    maxNative: 7,
    attribution: "NASA EOSDIS GIBS — MODIS LST",
  },
};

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

export default function LeafletMap({
  lat,
  lon,
  radiusKm,
  targets = [],
  onPick,
  height = 340,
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

  const cfg = BASES[base];
  const baseList = useMemo(() => Object.entries(BASES) as [BaseKey, (typeof BASES)[BaseKey]][], []);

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
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom
      >
        <TileLayer
          key={base}
          attribution={cfg.attribution}
          url={cfg.url}
          maxNativeZoom={cfg.maxNative}
          maxZoom={21}
          detectRetina
        />
        {labels ? (
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            maxNativeZoom={19}
            maxZoom={21}
            opacity={0.75}
          />
        ) : null}

        <Recenter lat={lat} lon={lon} />
        {onPick ? <ClickHandler onPick={onPick} /> : null}
        <Marker position={[lat, lon]} icon={pin} />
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
        <div className="pointer-events-none absolute start-2 top-2 z-[500] flex max-w-[85%] flex-col gap-2">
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
            <div className="pointer-events-auto w-64 rounded-xl border border-white/50 bg-white/95 p-3 text-[11px] shadow-lg backdrop-blur">
              <p className="mb-2 font-bold text-slate-800">{ar ? "طبقات الخريطة" : "Map layers"}</p>
              <div className="space-y-1">
                {baseList.map(([k, v]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setBase(k)}
                    className={`block w-full rounded-md px-2 py-1.5 text-start ${base === k ? "bg-sky-100 font-semibold text-sky-800" : "text-slate-600 hover:bg-slate-100"}`}
                  >
                    {ar ? v.ar : v.en}
                  </button>
                ))}
              </div>
              <div className="mt-2 space-y-1 border-t pt-2 text-slate-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
                  {ar ? "أسماء الأماكن والحدود" : "Place names & boundaries"}
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showTargets} onChange={(e) => setShowTargets(e.target.checked)} />
                  {ar ? "النطاقات المرشحة" : "Candidate targets"}
                </label>
              </div>
            </div>
          ) : null}

          {openLegend ? (
            <div className="pointer-events-auto w-72 rounded-xl border border-white/50 bg-white/95 p-3 text-[11px] leading-5 shadow-lg backdrop-blur">
              <p className="mb-2 font-bold text-slate-800">{ar ? "أسطورة الخريطة وعتبات الثقة" : "Legend & confidence thresholds"}</p>
              <ul className="space-y-1.5 text-slate-700">
                <li className="flex items-center gap-2">
                  <span className="size-3 rounded-full" style={{ background: "#16a34a" }} />
                  {ar ? "إمكانية مرتفعة ≥ 70% — أولوية للحفر/التنقيب" : "High potential ≥ 70% — drill/dig priority"}
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3 rounded-full" style={{ background: "#f59e0b" }} />
                  {ar ? "إمكانية متوسطة 45–69% — يلزم مسح أرضي" : "Moderate 45–69% — ground survey required"}
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3 rounded-full" style={{ background: "#ef4444" }} />
                  {ar ? "إمكانية منخفضة < 45%" : "Low potential < 45%"}
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3 rounded-full border-2 border-sky-400" />
                  {ar ? "دائرة نطاق المسح (نصف القطر بالكيلومتر)" : "Survey radius circle (km)"}
                </li>
              </ul>
              <p className="mt-2 border-t pt-2 font-semibold text-slate-800">{ar ? "وصف الطبقات" : "Layer descriptions"}</p>
              <ul className="mt-1 space-y-1 text-slate-600">
                <li>{ar ? "مرئية Esri: تفاصيل سطحية عالية الدقة للتحقق البصري." : "Esri imagery: high-resolution surface detail."}</li>
                <li>{ar ? "التضاريس: كنتور وميل السطح لتتبع الصدوع والمجاري." : "Topography: contours and slope for faults and drainage."}</li>
                <li>{ar ? "الظل التضاريسي: إبراز الخطوط البنيوية (Lineaments)." : "Hillshade: highlights structural lineaments."}</li>
                <li>{ar ? "VIIRS اليومية: تغطية سحابية وتغيّرات حديثة." : "VIIRS daily: cloud cover and recent change."}</li>
                <li>{ar ? "حرارة السطح LST: الشذوذ الحراري (فراغات/رطوبة/مبانٍ مدفونة)." : "LST: thermal anomalies (voids, moisture, buried structures)."}</li>
              </ul>
            </div>
          ) : null}

          {gpsError ? (
            <div className="pointer-events-auto max-w-64 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 shadow">{gpsError}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
