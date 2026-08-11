import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Circle, CircleMarker, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapTarget = { latitude: number; longitude: number; score: number; rank: number };

const pin = L.divIcon({
  className: "",
  html: `<div style="width:18px;height:18px;border-radius:50%;background:oklch(0.63 0.145 236);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.35)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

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

export default function LeafletMap({
  lat,
  lon,
  radiusKm,
  targets = [],
  onPick,
  height = 340,
}: {
  lat: number;
  lon: number;
  radiusKm: number;
  targets?: MapTarget[];
  onPick?: (lat: number, lon: number) => void;
  height?: number;
}) {
  return (
    <MapContainer
      center={[lat, lon]}
      zoom={15}
      minZoom={3}
      maxZoom={21}
      zoomSnap={0.25}
      zoomDelta={0.5}
      wheelPxPerZoomLevel={90}
      style={{ height, width: "100%", borderRadius: "0.9rem" }}
      scrollWheelZoom
    >
      <TileLayer
        attribution="&copy; Esri, Maxar, Earthstar Geographics"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        maxNativeZoom={19}
        maxZoom={21}
        detectRetina
      />
      <TileLayer
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
        maxNativeZoom={19}
        maxZoom={21}
        opacity={0.75}
      />

      <Recenter lat={lat} lon={lon} />
      {onPick ? <ClickHandler onPick={onPick} /> : null}
      <Marker position={[lat, lon]} icon={pin} />
      <Circle
        center={[lat, lon]}
        radius={radiusKm * 1000}
        pathOptions={{ color: "#38bdf8", weight: 2, fillOpacity: 0.08 }}
      />
      {targets.map((t) => (
        <CircleMarker
          key={t.rank}
          center={[t.latitude, t.longitude]}
          radius={9}
          pathOptions={{ color: "#f59e0b", fillColor: "#f59e0b", fillOpacity: 0.75, weight: 2 }}
        >
          <Tooltip permanent direction="top" offset={[0, -8]}>
            #{t.rank} · {t.score}%
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
