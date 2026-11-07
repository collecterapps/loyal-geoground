/** Browser-safe survey geometries; coordinates are always longitude, latitude. */
export type SurveyPoint = { lat: number; lon: number; label: string; score?: number };
export type SurveyMapData = { lat: number; lon: number; radiusKm: number; name: string; points: SurveyPoint[] };

export function surveyRing(lat: number, lon: number, radiusKm: number): [number, number][] {
  const ring: [number, number][] = [];
  const angular = radiusKm / 6371.0088;
  const phi = lat * Math.PI / 180;
  const lambda = lon * Math.PI / 180;
  for (let i = 0; i < 64; i++) {
    const bearing = i * Math.PI / 32;
    const p = Math.asin(Math.sin(phi) * Math.cos(angular) + Math.cos(phi) * Math.sin(angular) * Math.cos(bearing));
    const l = lambda + Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(phi), Math.cos(angular) - Math.sin(phi) * Math.sin(p));
    ring.push([l * 180 / Math.PI, p * 180 / Math.PI]);
  }
  const first = ring[0];
  if (first) ring.push([...first]);
  return ring;
}

export function surveyGeoJSON(data: SurveyMapData) {
  return {
    type: "FeatureCollection" as const,
    features: [
      { type: "Feature" as const, properties: { name: data.name, radius_km: data.radiusKm }, geometry: { type: "Polygon" as const, coordinates: [surveyRing(data.lat, data.lon, data.radiusKm)] } },
      ...data.points.map(p => ({ type: "Feature" as const, properties: { name: p.label, score: p.score }, geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] } })),
    ],
  };
}

export function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c] ?? c);
}

export function surveyKML(data: SurveyMapData, view?: { lat: number; lon: number; bearing: number; pitch: number; range: number }) {
  const ring = surveyRing(data.lat, data.lon, data.radiusKm).map(([x, y]) => `${x},${y},0`).join(" ");
  const camera = view ? `<LookAt><longitude>${view.lon}</longitude><latitude>${view.lat}</latitude><heading>${view.bearing}</heading><tilt>${view.pitch}</tilt><range>${view.range}</range><altitudeMode>clampToGround</altitudeMode></LookAt>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escapeXml(data.name)}</name>${camera}<Placemark><name>${escapeXml(data.name)}</name><Polygon><outerBoundaryIs><LinearRing><coordinates>${ring}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>${data.points.map(p => `<Placemark><name>${escapeXml(p.label)}</name><Point><coordinates>${p.lon},${p.lat},0</coordinates></Point></Placemark>`).join("")}</Document></kml>`;
}

export function saveMapBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}