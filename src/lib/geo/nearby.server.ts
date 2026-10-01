/**
 * Nearby real-world assets around an exploration site, pulled from the public
 * OpenStreetMap Overpass API (no API key required).
 *
 * Categories: wells & dams, quarries & mines, energy operators/plants,
 * archaeological sites & ancient cities, caves & tunnels.
 */

export type NearbyCategory = "water" | "mining" | "energy" | "heritage" | "caves";

export type NearbyFeature = {
  category: NearbyCategory;
  name: string;
  kindAr: string;
  kindEn: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  inArea: boolean;
  tags: string;
};

export const NEARBY_LABELS: Record<NearbyCategory, { ar: string; en: string }> = {
  water: { ar: "الآبار والسدود ومصادر المياه", en: "Wells, dams & water sources" },
  mining: { ar: "المحاجر والمناجم", en: "Quarries & mines" },
  energy: { ar: "منشآت وشركات الطاقة", en: "Energy facilities & companies" },
  heritage: { ar: "المواقع والمدن الأثرية", en: "Archaeological sites & ancient cities" },
  caves: { ar: "الكهوف والأنفاق", en: "Caves & tunnels" },
};

const QUERIES: Record<NearbyCategory, string[]> = {
  water: [
    'nwr["man_made"="water_well"]',
    'nwr["man_made"="water_works"]',
    'nwr["waterway"="dam"]',
    'nwr["landuse"="reservoir"]',
    'nwr["natural"="spring"]',
    'nwr["man_made"="reservoir_covered"]',
    'nwr["man_made"="borehole"]',
  ],
  mining: [
    'nwr["landuse"="quarry"]',
    'nwr["man_made"="mineshaft"]',
    'nwr["man_made"="adit"]',
    'nwr["industrial"="mine"]',
    'nwr["historic"="mine"]',
    'nwr["disused:landuse"="quarry"]',
  ],
  energy: [
    'nwr["power"="plant"]',
    'nwr["power"="generator"]',
    'nwr["power"="substation"]',
    'nwr["man_made"="petroleum_well"]',
    'nwr["pipeline"="oil"]',
    'nwr["man_made"="storage_tank"]["content"~"oil|gas|fuel"]',
    'nwr["office"="energy_supplier"]',
  ],
  heritage: [
    'nwr["historic"="archaeological_site"]',
    'nwr["historic"="ruins"]',
    'nwr["historic"="city_gate"]',
    'nwr["historic"="castle"]',
    'nwr["historic"="fort"]',
    'nwr["historic"="tomb"]',
    'nwr["heritage"]',
  ],
  caves: [
    'nwr["natural"="cave_entrance"]',
    'nwr["man_made"="tunnel"]',
    'nwr["tunnel"="yes"]["name"]',
    'nwr["man_made"="qanat"]',
    'nwr["historic"="tunnel"]',
  ],
};

const KIND_AR: Record<string, string> = {
  water_well: "بئر",
  borehole: "بئر حفر",
  water_works: "محطة مياه",
  dam: "سد",
  reservoir: "خزان مائي",
  spring: "نبع",
  quarry: "محجر",
  mineshaft: "بئر منجم",
  adit: "نفق منجم",
  mine: "منجم",
  plant: "محطة طاقة",
  generator: "مولّد طاقة",
  substation: "محطة تحويل",
  petroleum_well: "بئر نفط",
  oil: "خط أنابيب نفط",
  storage_tank: "خزان وقود",
  energy_supplier: "شركة طاقة",
  archaeological_site: "موقع أثري",
  ruins: "أطلال",
  city_gate: "باب مدينة تاريخي",
  castle: "قلعة",
  fort: "حصن",
  tomb: "مقبرة أثرية",
  cave_entrance: "مدخل كهف",
  tunnel: "نفق",
  qanat: "قناة/فلج تحت أرضي",
};

const R = 6371;
function distKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

type OverpassEl = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

async function overpass(query: string, timeoutMs = 40000): Promise<OverpassEl[]> {
  let lastErr = "overpass unreachable";
  for (const url of ENDPOINTS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        lastErr = `HTTP ${res.status}`;
        continue;
      }
      const json = (await res.json()) as { elements?: OverpassEl[] };
      return json.elements ?? [];
    } catch (e) {
      lastErr = (e as Error).message.slice(0, 120);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(lastErr);
}

function describe(tags: Record<string, string>): { key: string; ar: string; en: string } {
  const candidates = [
    tags["man_made"],
    tags["waterway"],
    tags["natural"],
    tags["landuse"],
    tags["power"],
    tags["historic"],
    tags["industrial"],
    tags["office"],
    tags["pipeline"],
    tags["tunnel"] ? "tunnel" : undefined,
  ].filter(Boolean) as string[];
  const key = candidates[0] ?? "feature";
  return { key, ar: KIND_AR[key] ?? key.replace(/_/g, " "), en: key.replace(/_/g, " ") };
}

/**
 * Fetch nearby features. The search radius is the exploration radius expanded
 * by 3x (capped at 40 km) so "close to the site" assets are captured too.
 */
export async function fetchNearby(
  lat: number,
  lon: number,
  radiusKm: number,
  categories: NearbyCategory[] = ["water", "mining", "energy", "heritage", "caves"],
  perCategory = 25,
): Promise<{ features: NearbyFeature[]; error?: string }> {
  const searchKm = Math.min(40, Math.max(radiusKm * 3, radiusKm + 5));
  const around = Math.round(searchKm * 1000);
  const blocks = categories
    .flatMap((c) => QUERIES[c].map((q) => `${q}(around:${around},${lat},${lon});`))
    .join("");
  const query = `[out:json][timeout:40];(${blocks});out center 400;`;

  let elements: OverpassEl[] = [];
  let error: string | undefined;
  try {
    elements = await overpass(query, 30000);
  } catch (e) {
    // Fallback: smaller per-category queries in parallel with a tighter radius so
    // busy/overloaded mirrors still answer; partial results are kept.
    const small = Math.round(Math.min(around, 20000));
    const parts = await Promise.allSettled(
      categories.map((c) =>
        overpass(`[out:json][timeout:25];(${QUERIES[c].map((q) => `${q}(around:${small},${lat},${lon});`).join("")});out center 120;`, 25000),
      ),
    );
    for (const p of parts) if (p.status === "fulfilled") elements.push(...p.value);
    if (!parts.some((p) => p.status === "fulfilled")) error = (e as Error).message.slice(0, 160);
  }
  if (error) return { features: [], error };

  const catOf = (tags: Record<string, string>): NearbyCategory | null => {
    if (tags["natural"] === "cave_entrance" || tags["man_made"] === "tunnel" || tags["man_made"] === "qanat" || tags["tunnel"] || tags["historic"] === "tunnel")
      return "caves";
    if (tags["historic"] || tags["heritage"]) return "heritage";
    if (tags["power"] || tags["pipeline"] || tags["man_made"] === "petroleum_well" || tags["man_made"] === "storage_tank" || tags["office"] === "energy_supplier")
      return "energy";
    if (tags["landuse"] === "quarry" || tags["disused:landuse"] === "quarry" || tags["man_made"] === "mineshaft" || tags["man_made"] === "adit" || tags["industrial"] === "mine")
      return "mining";
    if (
      tags["man_made"] === "water_well" ||
      tags["man_made"] === "borehole" ||
      tags["man_made"] === "water_works" ||
      tags["man_made"] === "reservoir_covered" ||
      tags["waterway"] === "dam" ||
      tags["landuse"] === "reservoir" ||
      tags["natural"] === "spring"
    )
      return "water";
    return null;
  };

  const out: NearbyFeature[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const c = catOf(tags);
    if (!c || !categories.includes(c)) continue;
    const la = el.lat ?? el.center?.lat;
    const lo = el.lon ?? el.center?.lon;
    if (la == null || lo == null) continue;
    const d = distKm(lat, lon, la, lo);
    const kind = describe(tags);
    out.push({
      category: c,
      name: tags["name:ar"] ?? tags["name"] ?? tags["name:en"] ?? kind.ar,
      kindAr: kind.ar,
      kindEn: kind.en,
      latitude: Number(la.toFixed(6)),
      longitude: Number(lo.toFixed(6)),
      distanceKm: Number(d.toFixed(2)),
      inArea: d <= radiusKm,
      tags: Object.entries(tags)
        .filter(([k]) => !k.startsWith("name"))
        .slice(0, 6)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ")
        .slice(0, 160),
    });
  }

  out.sort((a, b) => a.distanceKm - b.distanceKm);
  const counts: Record<string, number> = {};
  const limited = out.filter((f) => {
    counts[f.category] = (counts[f.category] ?? 0) + 1;
    return (counts[f.category] ?? 0) <= perCategory;
  });
  return { features: limited };
  void blocks;
}
