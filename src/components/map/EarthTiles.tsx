import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/** Very-high-resolution satellite tiles (Google, up to z21) with automatic Esri fallback. */
export const VHR_GOOGLE = "https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}";
export const VHR_GOOGLE_HYBRID = "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}";
export const VHR_ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export default function EarthTiles({
  lat,
  lon,
  zoom,
  nonce,
  hybrid,
  onZoom,
}: {
  lat: number;
  lon: number;
  zoom: number;
  nonce: number;
  hybrid?: boolean;
  onZoom?: (z: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.TileLayer | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, maxZoom: 21 }).setView([lat, lon], zoom);
    map.current = m;
    m.on("zoomend", () => onZoom?.(m.getZoom()));
    return () => {
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    layer.current?.remove();
    let failures = 0;
    const tl = L.tileLayer(hybrid ? VHR_GOOGLE_HYBRID : VHR_GOOGLE, {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 21,
      maxNativeZoom: 20,
      attribution: "Imagery © Google, Maxar, Airbus",
    });
    tl.on("tileerror", () => {
      failures += 1;
      if (failures === 4) {
        tl.remove();
        layer.current = L.tileLayer(VHR_ESRI, { maxZoom: 21, maxNativeZoom: 19, attribution: "© Esri, Maxar" }).addTo(m);
      }
    });
    layer.current = tl.addTo(m);
  }, [hybrid, nonce]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.setView([lat, lon], zoom, { animate: true });
    marker.current?.remove();
    marker.current = L.circleMarker([lat, lon], { radius: 9, color: "#fff", weight: 3, fillColor: "#0EA5E9", fillOpacity: 1 }).addTo(m);
  }, [lat, lon, zoom]);

  return <div ref={el} className="size-full" />;
}
