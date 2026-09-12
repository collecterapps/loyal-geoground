import type { AnalysisResult, Indicator, TargetZone, ToolType } from "./types";

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const norm = (v: number, lo: number, hi: number) => clamp01((v - lo) / (hi - lo));
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const std = (a: number[]) => {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};
const round = (v: number, d = 3) => Number(v.toFixed(d));

/* ---------------- caching + retry/backoff infrastructure ------------- */

type CacheEntry = { value: unknown; at: number };
const memCache = new Map<string, CacheEntry>();

export async function cached<T>(key: string, ttlMs: number, run: () => Promise<T>): Promise<T> {
  const hit = memCache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await run();
  memCache.set(key, { value, at: Date.now() });
  if (memCache.size > 200) {
    const oldest = [...memCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) memCache.delete(oldest[0]);
  }
  return value;
}

const RETRYABLE = /(429|rate limit|request limit|limit exceeded|too many requests|timeout|abort|503|502|504)/i;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Exponential backoff with jitter, only for throttling / transient errors. */
export async function withRetry<T>(label: string, run: () => Promise<T>, attempts = 3, baseMs = 900): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await run();
    } catch (e) {
      last = e;
      const msg = (e as Error).message ?? String(e);
      if (i === attempts - 1 || !RETRYABLE.test(msg)) break;
      await sleep(Math.round(baseMs * 2 ** i * (0.75 + Math.random() * 0.5)));
    }
  }
  throw new Error(`${label}: ${(last as Error)?.message ?? String(last)}`);
}

async function jsonFetch<T>(url: string, init?: RequestInit, timeoutMs = 20000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`${res.status} ${await res.text().then((x) => x.slice(0, 200))}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}


/* ------------------------------------------------------------------ */
/* 1. Digital elevation model (Open-Meteo elevation / Copernicus DEM)  */
/* ------------------------------------------------------------------ */

export type DemGrid = {
  n: number;
  spacingM: number;
  lats: number[];
  lons: number[];
  z: number[]; // row-major n*n
};

async function demOpenMeteo(pts: [number, number][]): Promise<number[]> {
  const url =
    "https://api.open-meteo.com/v1/elevation?latitude=" +
    pts.map((p) => p[0].toFixed(5)).join(",") +
    "&longitude=" +
    pts.map((p) => p[1].toFixed(5)).join(",");
  const res = await jsonFetch<{ elevation: number[] }>(url);
  if (!res.elevation?.length) throw new Error("empty elevation payload");
  return res.elevation;
}

async function demOpenTopoData(pts: [number, number][], dataset: string): Promise<number[]> {
  // OpenTopoData allows 100 locations per request.
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 100) {
    const chunk = pts.slice(i, i + 100);
    const locations = chunk.map((p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`).join("|");
    const r = await jsonFetch<{ results: { elevation: number | null }[] }>(
      `https://api.opentopodata.org/v1/${dataset}?locations=${encodeURIComponent(locations)}`,
      undefined,
      25000,
    );
    for (const x of r.results) out.push(typeof x.elevation === "number" ? x.elevation : 0);
    if (i + 100 < pts.length) await new Promise((r2) => setTimeout(r2, 1100)); // 1 req/s policy
  }
  if (!out.length) throw new Error("empty opentopodata payload");
  return out;
}

async function demOpenElevation(pts: [number, number][]): Promise<number[]> {
  const r = await jsonFetch<{ results: { elevation: number }[] }>(
    "https://api.open-elevation.com/api/v1/lookup",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ locations: pts.map((p) => ({ latitude: p[0], longitude: p[1] })) }),
    },
    30000,
  );
  if (!r.results?.length) throw new Error("empty open-elevation payload");
  return r.results.map((x) => x.elevation);
}

export type DemSourceName = "Copernicus DEM (Open-Meteo)" | "SRTM 90m (OpenTopoData)" | "ASTER GDEM (OpenTopoData)" | "Open-Elevation (SRTM)";

export async function fetchDem(
  lat: number,
  lon: number,
  radiusKm: number,
  n = 9,
): Promise<DemGrid & { source: DemSourceName; fallbacks: string[] }> {
  const dLat = radiusKm / 111;
  const dLon = radiusKm / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const lats: number[] = [];
  const lons: number[] = [];
  for (let i = 0; i < n; i++) {
    lats.push(lat - dLat + (2 * dLat * i) / (n - 1));
    lons.push(lon - dLon + (2 * dLon * i) / (n - 1));
  }
  const pts: [number, number][] = [];
  for (const la of lats) for (const lo of lons) pts.push([la, lo]);

  const providers: { name: DemSourceName; run: () => Promise<number[]> }[] = [
    { name: "Copernicus DEM (Open-Meteo)", run: () => demOpenMeteo(pts) },
    { name: "SRTM 90m (OpenTopoData)", run: () => demOpenTopoData(pts, "srtm90m") },
    { name: "ASTER GDEM (OpenTopoData)", run: () => demOpenTopoData(pts, "aster30m") },
    { name: "Open-Elevation (SRTM)", run: () => demOpenElevation(pts) },
  ];

  const cacheKey = `dem:${lat.toFixed(4)},${lon.toFixed(4)},${radiusKm},${n}`;
  return cached(cacheKey, 24 * 3600_000, async () => {
    const fallbacks: string[] = [];
    for (const p of providers) {
      try {
        // Throttled providers (daily request limits) get an exponential backoff.
        const z = await withRetry(p.name, p.run, 3, 1200);
        if (z.length !== pts.length || z.every((v) => v === z[0])) {
          throw new Error("degenerate elevation grid");
        }
        return { n, spacingM: ((2 * radiusKm) / (n - 1)) * 1000, lats, lons, z, source: p.name, fallbacks };
      } catch (e) {
        fallbacks.push(`${p.name}: ${(e as Error).message.slice(0, 90)}`);
      }
    }
    throw new Error(fallbacks.join(" | "));
  });
}


export type TerrainMetrics = {
  elevationMean: number;
  elevationRange: number;
  slopeMeanDeg: number;
  slopeMinDeg: number;
  roughness: number;
  twi: number;
  lineamentDensity: number;
  depressionIndex: number;
  flatnessRatio: number;
  slopeGrid: number[];
  twiGrid: number[];
};

export function analyzeTerrain(dem: DemGrid): TerrainMetrics {
  const { n, z, spacingM } = dem;
  const at = (r: number, c: number) => z[Math.min(n - 1, Math.max(0, r)) * n + Math.min(n - 1, Math.max(0, c))] ?? 0;
  const slope: number[] = [];
  const lap: number[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const dzdx = (at(r, c + 1) - at(r, c - 1)) / (2 * spacingM);
      const dzdy = (at(r + 1, c) - at(r - 1, c)) / (2 * spacingM);
      slope.push((Math.atan(Math.hypot(dzdx, dzdy)) * 180) / Math.PI);
      lap.push(at(r, c + 1) + at(r, c - 1) + at(r + 1, c) + at(r - 1, c) - 4 * at(r, c));
    }
  }
  const elevMean = mean(z);
  const elevRange = Math.max(...z) - Math.min(...z);
  const roughness = std(lap);

  // Topographic Wetness Index proxy: ln(a / tan(beta)) with a from relative
  // catchment position (how much terrain drains toward the cell).
  const zMax = Math.max(...z);
  const zMin = Math.min(...z);
  const twiGrid = z.map((zi, i) => {
    const rel = zMax === zMin ? 0.5 : (zMax - zi) / (zMax - zMin);
    const a = 1 + rel * 50; // upslope contributing area proxy
    const beta = Math.max(0.3, slope[i] ?? 0.3);
    return Math.log(a / Math.tan((beta * Math.PI) / 180));
  });

  // Lineament (fault / fracture) density proxy: share of cells where the
  // curvature magnitude exceeds 1 sigma — sharp linear breaks in the DEM.
  const lapSigma = std(lap) || 1;
  const lineamentDensity = lap.filter((v) => Math.abs(v) > lapSigma).length / lap.length;

  const center = z[Math.floor((n * n) / 2)] ?? elevMean;
  const depressionIndex = elevRange === 0 ? 0 : (elevMean - center) / elevRange;
  const flatnessRatio = slope.filter((s) => s < 5).length / slope.length;

  return {
    elevationMean: round(elevMean, 1),
    elevationRange: round(elevRange, 1),
    slopeMeanDeg: round(mean(slope), 2),
    slopeMinDeg: round(Math.min(...slope), 2),
    roughness: round(roughness, 3),
    twi: round(mean(twiGrid), 3),
    lineamentDensity: round(lineamentDensity, 3),
    depressionIndex: round(depressionIndex, 3),
    flatnessRatio: round(flatnessRatio, 3),
    slopeGrid: slope.map((s) => round(s, 2)),
    twiGrid: twiGrid.map((s) => round(s, 2)),
  };
}

/* ------------------------------------------------------------------ */
/* 2. Climate / hydrology (ERA5 reanalysis via Open-Meteo archive)     */
/* ------------------------------------------------------------------ */

export type ClimateMetrics = {
  annualPrecipMm: number;
  rainyDays: number;
  tempMeanC: number;
  diurnalRangeC: number;
  soilMoistureMean: number;
  soilTempMeanC: number;
  aridityIndex: number;
};

export type ClimateOutcome = { metrics: ClimateMetrics; source: string; fallbacks: string[] };

/**
 * Climate / hydrology with retry, caching and a live-forecast fallback so a
 * temporary archive outage never blocks the survey.
 */
export async function fetchClimateResilient(lat: number, lon: number): Promise<ClimateOutcome> {
  return cached(`clim:${lat.toFixed(3)},${lon.toFixed(3)}`, 6 * 3600_000, async () => {
    const fallbacks: string[] = [];
    try {
      const metrics = await withRetry("ERA5 archive", () => fetchClimate(lat, lon), 3, 800);
      return { metrics, source: "ERA5-Land reanalysis (Open-Meteo archive)", fallbacks };
    } catch (e) {
      fallbacks.push(`ERA5 archive: ${(e as Error).message.slice(0, 110)}`);
    }
    try {
      const metrics = await withRetry("Open-Meteo forecast (92d)", () => fetchClimateForecast(lat, lon), 2, 800);
      return { metrics, source: "Open-Meteo forecast reanalysis (92-day window)", fallbacks };
    } catch (e) {
      fallbacks.push(`forecast API: ${(e as Error).message.slice(0, 110)}`);
    }
    const metrics = await withRetry("NASA POWER", () => fetchClimateNasaPower(lat, lon), 2, 800);
    return { metrics, source: "NASA POWER daily climatology", fallbacks };
  });
}

/** 92-day rolling window from the forecast API, scaled to a yearly estimate. */
async function fetchClimateForecast(lat: number, lon: number): Promise<ClimateMetrics> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&past_days=92&forecast_days=1` +
    `&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,et0_fao_evapotranspiration` +
    `&hourly=soil_moisture_0_to_7cm,soil_temperature_0_to_7cm&timezone=UTC`;
  const r = await jsonFetch<{
    daily: {
      precipitation_sum: (number | null)[];
      temperature_2m_max: (number | null)[];
      temperature_2m_min: (number | null)[];
      et0_fao_evapotranspiration: (number | null)[];
    };
    hourly: { soil_moisture_0_to_7cm: (number | null)[]; soil_temperature_0_to_7cm: (number | null)[] };
  }>(url, undefined, 25000);
  const nn = (a: (number | null)[] | undefined) => (a ?? []).filter((v): v is number => typeof v === "number");
  const precip = nn(r.daily?.precipitation_sum);
  const tmax = nn(r.daily?.temperature_2m_max);
  const tmin = nn(r.daily?.temperature_2m_min);
  const et0 = nn(r.daily?.et0_fao_evapotranspiration);
  const sm = nn(r.hourly?.soil_moisture_0_to_7cm);
  const st = nn(r.hourly?.soil_temperature_0_to_7cm);
  if (!precip.length) throw new Error("empty forecast payload");
  const scale = 365 / precip.length;
  const annual = precip.reduce((s, v) => s + v, 0) * scale;
  const et0Sum = et0.reduce((s, v) => s + v, 0) * scale || 1;
  return {
    annualPrecipMm: round(annual, 1),
    rainyDays: Math.round(precip.filter((v) => v >= 1).length * scale),
    tempMeanC: round(mean([...tmax, ...tmin]), 2),
    diurnalRangeC: round(mean(tmax.map((v, i) => v - (tmin[i] ?? v))), 2),
    soilMoistureMean: round(mean(sm), 4),
    soilTempMeanC: round(mean(st), 2),
    aridityIndex: round(annual / et0Sum, 3),
  };
}

/** Final fallback: NASA POWER agroclimatology (no soil-moisture layer). */
async function fetchClimateNasaPower(lat: number, lon: number): Promise<ClimateMetrics> {
  const end = new Date(Date.now() - 10 * 864e5);
  const start = new Date(end.getTime() - 365 * 864e5);
  const fmt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
  const url =
    `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR,T2M_MAX,T2M_MIN,TS,GWETTOP` +
    `&community=AG&longitude=${lon}&latitude=${lat}&start=${fmt(start)}&end=${fmt(end)}&format=JSON`;
  const r = await jsonFetch<{ properties: { parameter: Record<string, Record<string, number>> } }>(url, undefined, 30000);
  const p = r.properties?.parameter;
  if (!p?.["PRECTOTCORR"]) throw new Error("empty NASA POWER payload");
  const vals = (k: string) => Object.values(p[k] ?? {}).filter((v) => typeof v === "number" && v > -900);
  const precip = vals("PRECTOTCORR");
  const tmax = vals("T2M_MAX");
  const tmin = vals("T2M_MIN");
  const ts = vals("TS");
  const gw = vals("GWETTOP");
  const annual = precip.reduce((s, v) => s + v, 0);
  const tMean = mean([...tmax, ...tmin]);
  // Hargreaves-style ET0 estimate when no direct ET0 layer exists.
  const et0Sum = Math.max(1, 0.0023 * 15 * (tMean + 17.8) * Math.sqrt(Math.max(1, mean(tmax) - mean(tmin))) * 365);
  return {
    annualPrecipMm: round(annual, 1),
    rainyDays: precip.filter((v) => v >= 1).length,
    tempMeanC: round(tMean, 2),
    diurnalRangeC: round(mean(tmax.map((v, i) => v - (tmin[i] ?? v))), 2),
    soilMoistureMean: round(mean(gw) * 0.35, 4),
    soilTempMeanC: round(mean(ts), 2),
    aridityIndex: round(annual / et0Sum, 3),
  };
}

export async function fetchClimate(lat: number, lon: number): Promise<ClimateMetrics> {
  const end = new Date(Date.now() - 8 * 864e5).toISOString().slice(0, 10);
  const start = new Date(Date.now() - 373 * 864e5).toISOString().slice(0, 10);
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}` +
    `&start_date=${start}&end_date=${end}` +
    `&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,et0_fao_evapotranspiration` +
    `&hourly=soil_moisture_0_to_7cm,soil_temperature_0_to_7cm&timezone=UTC`;
  const r = await jsonFetch<{
    daily: {
      precipitation_sum: (number | null)[];
      temperature_2m_max: (number | null)[];
      temperature_2m_min: (number | null)[];
      et0_fao_evapotranspiration: (number | null)[];
    };
    hourly: { soil_moisture_0_to_7cm: (number | null)[]; soil_temperature_0_to_7cm: (number | null)[] };
  }>(url);

  const nn = (a: (number | null)[]) => a.filter((v): v is number => typeof v === "number");
  const precip = nn(r.daily.precipitation_sum);
  const tmax = nn(r.daily.temperature_2m_max);
  const tmin = nn(r.daily.temperature_2m_min);
  const et0 = nn(r.daily.et0_fao_evapotranspiration);
  const sm = nn(r.hourly.soil_moisture_0_to_7cm);
  const st = nn(r.hourly.soil_temperature_0_to_7cm);

  const annual = precip.reduce((s, v) => s + v, 0);
  const et0Sum = et0.reduce((s, v) => s + v, 0) || 1;

  return {
    annualPrecipMm: round(annual, 1),
    rainyDays: precip.filter((v) => v >= 1).length,
    tempMeanC: round(mean([...tmax, ...tmin]), 2),
    diurnalRangeC: round(mean(tmax.map((v, i) => v - (tmin[i] ?? v))), 2),
    soilMoistureMean: round(mean(sm), 4),
    soilTempMeanC: round(mean(st), 2),
    aridityIndex: round(annual / et0Sum, 3),
  };
}

/* ------------------------------------------------------------------ */
/* 3. Sentinel-2 / Landsat spectral statistics (Copernicus Sentinel Hub)*/
/* ------------------------------------------------------------------ */

export type SpectralMetrics = {
  available: boolean;
  detail?: string | undefined;
  source?: string | undefined;
  sceneDate?: string | undefined;
  ndvi?: number | undefined;
  ndwi?: number | undefined;
  ndmi?: number | undefined;
  ironOxide?: number | undefined;
  ferrous?: number | undefined;
  clay?: number | undefined;
  brightness?: number | undefined;
  lstC?: number | undefined;
  sceneCount?: number | undefined;
};

type SentinelAuth = { token: string; api: string; host: string };

async function sentinelAuth(): Promise<SentinelAuth | { error: string }> {
  const { resolveSentinelCreds, requestSentinelToken } = await import("./settings.server");
  const creds = await resolveSentinelCreds();
  if (!creds) return { error: "Sentinel Hub credentials are not configured (add them from the admin dashboard)" };
  const res = await requestSentinelToken(creds);
  if ("token" in res) return res;
  return {
    error: /invalid_client|401/.test(res.error)
      ? `Sentinel Hub credentials rejected (401 invalid_client) — رجاءً حدّث المفاتيح من لوحة التحكم. ${res.error.slice(0, 120)}`
      : res.error,
  };
}


const S2_EVALSCRIPT = `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B02","B03","B04","B08","B11","B12","dataMask"] }],
    output: [
      { id: "default", bands: 7, sampleType: "FLOAT32" },
      { id: "dataMask", bands: 1 }
    ]
  };
}
function evaluatePixel(s) {
  var ndvi = (s.B08 - s.B04) / (s.B08 + s.B04 + 1e-6);
  var ndwi = (s.B03 - s.B08) / (s.B03 + s.B08 + 1e-6);
  var ndmi = (s.B08 - s.B11) / (s.B08 + s.B11 + 1e-6);
  var iron = s.B04 / (s.B02 + 1e-6);
  var ferrous = s.B11 / (s.B08 + 1e-6);
  var clay = s.B11 / (s.B12 + 1e-6);
  var bright = (s.B02 + s.B03 + s.B04) / 3;
  return { default: [ndvi, ndwi, ndmi, iron, ferrous, clay, bright], dataMask: [s.dataMask] };
}`;

export async function fetchSpectral(
  lat: number,
  lon: number,
  radiusKm: number,
): Promise<SpectralMetrics> {
  let auth: SentinelAuth;
  try {
    const res = await sentinelAuth();
    if ("error" in res) return { available: false, detail: res.error.slice(0, 220) };
    auth = res;
  } catch (e) {
    return { available: false, detail: `auth failed: ${(e as Error).message.slice(0, 180)}` };
  }


  const dLat = radiusKm / 111;
  const dLon = radiusKm / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
  const to = new Date().toISOString();
  const from = new Date(Date.now() - 365 * 864e5).toISOString();

  const body = {
    input: {
      bounds: { bbox, properties: { crs: "http://www.opengis.net/def/crs/OGC/1.3/CRS84" } },
      data: [
        {
          type: "sentinel-2-l2a",
          dataFilter: { mosaickingOrder: "leastCC", maxCloudCoverage: 25 },
        },
      ],
    },
    aggregation: {
      timeRange: { from, to },
      aggregationInterval: { of: "P365D" },
      width: 120,
      height: 120,
      evalscript: S2_EVALSCRIPT,
    },
    calculations: { default: { statistics: { default: { percentiles: { k: [50] } } } } },
  };

  try {
    const r = await withRetry("Sentinel statistics", () =>
      jsonFetch<{
        data: { outputs: { default: { bands: Record<string, { stats: { mean: number } }> } } }[];
      }>(
        `${auth.api}/api/v1/statistics`,
        {
          method: "POST",
          headers: { authorization: `Bearer ${auth.token}`, "content-type": "application/json" },
          body: JSON.stringify(body),
        },
        45000,
      ),
    );

    const bands = r.data?.[0]?.outputs?.default?.bands;
    if (!bands) return { available: false, detail: "no cloud-free scenes in the last 12 months" };
    const g = (i: number) => {
      const key = Object.keys(bands).find((k) => k.endsWith(String(i)));
      return key ? round(bands[key]!.stats.mean, 4) : undefined;
    };
    return {
      available: true,
      ndvi: g(0),
      ndwi: g(1),
      ndmi: g(2),
      ironOxide: g(3),
      ferrous: g(4),
      clay: g(5),
      brightness: g(6),
      sceneCount: r.data.length,
      source: `Sentinel Hub — ${auth.host}`,
    };
  } catch (e) {
    return { available: false, detail: (e as Error).message.slice(0, 160) };
  }
}

/* --- Key-free Sentinel-2 L2A processing (Microsoft Planetary Computer) --- */

const OPEN_EXPRESSIONS: { key: keyof SpectralMetrics; expr: string }[] = [
  { key: "ndvi", expr: "(B08-B04)/(B08+B04+0.000001)" },
  { key: "ndwi", expr: "(B03-B08)/(B03+B08+0.000001)" },
  { key: "ndmi", expr: "(B08-B11)/(B08+B11+0.000001)" },
  { key: "ironOxide", expr: "B04/(B02+0.000001)" },
  { key: "ferrous", expr: "B11/(B08+0.000001)" },
  { key: "clay", expr: "B11/(B12+0.000001)" },
  { key: "brightness", expr: "(B02+B03+B04)/3" },
];

/**
 * Fallback spectral engine that needs no API key at all: searches the public
 * Planetary Computer STAC for the freshest low-cloud Sentinel-2 L2A scene and
 * computes band-ratio statistics through its open raster statistics endpoint.
 */
export async function fetchSpectralOpen(lat: number, lon: number, radiusKm: number): Promise<SpectralMetrics> {
  const dLat = radiusKm / 111;
  const dLon = radiusKm / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
  const poly = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [bbox[0], bbox[1]],
          [bbox[2], bbox[1]],
          [bbox[2], bbox[3]],
          [bbox[0], bbox[3]],
          [bbox[0], bbox[1]],
        ],
      ],
    },
  };

  try {
    const search = await withRetry("Planetary Computer STAC", () =>
      jsonFetch<{ features: { id: string; properties: Record<string, unknown> }[] }>(
        "https://planetarycomputer.microsoft.com/api/stac/v1/search",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            collections: ["sentinel-2-l2a"],
            bbox,
            limit: 1,
            query: { "eo:cloud_cover": { lt: 25 } },
            sortby: [{ field: "properties.datetime", direction: "desc" }],
          }),
        },
        40000,
      ),
    );

    const item = search.features?.[0];
    if (!item) return { available: false, detail: "no low-cloud Sentinel-2 scene found (open catalogue)" };

    const params = new URLSearchParams({ collection: "sentinel-2-l2a", item: item.id, asset_as_band: "true", max_size: "80" });
    for (const e of OPEN_EXPRESSIONS) params.append("expression", e.expr);

    const stats = await withRetry("Planetary Computer statistics", () =>
      jsonFetch<{ properties: { statistics: Record<string, { mean: number }> } }>(
        `https://planetarycomputer.microsoft.com/api/data/v1/item/statistics?${params.toString()}`,
        { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(poly) },
        60000,
      ),
    );

    const s = stats.properties?.statistics ?? {};
    const pick = (expr: string) => {
      const key = Object.keys(s).find((k) => k.replace(/\s/g, "") === expr.replace(/\s/g, ""));
      const mean = key ? s[key]?.mean : undefined;
      return typeof mean === "number" && Number.isFinite(mean) ? round(mean, 4) : undefined;
    };

    const out: SpectralMetrics = {
      available: false,
      source: "Sentinel-2 L2A — Microsoft Planetary Computer (keyless)",
      sceneDate: String(item.properties?.["datetime"] ?? "").slice(0, 10),
      sceneCount: 1,
    };
    for (const e of OPEN_EXPRESSIONS) {
      const v = pick(e.expr);
      if (v != null) (out as Record<string, unknown>)[e.key as string] = v;
    }
    out.available = out.ndvi != null || out.ndwi != null;
    if (!out.available) out.detail = "open statistics service returned no usable bands";
    return out;
  } catch (e) {
    return { available: false, detail: `open Sentinel-2 pipeline: ${(e as Error).message.slice(0, 150)}` };
  }
}

/**
 * Resilient spectral processing: Sentinel Hub keys when configured & valid,
 * otherwise the keyless Planetary Computer pipeline, so Sentinel-2 processing
 * never stalls on a 401 invalid_client.
 */
export async function fetchSpectralResilient(
  lat: number,
  lon: number,
  radiusKm: number,
): Promise<SpectralMetrics & { fallbacks: string[] }> {
  const fallbacks: string[] = [];
  try {
    const hub = await fetchSpectral(lat, lon, radiusKm);
    if (hub.available) return { ...hub, fallbacks };
    fallbacks.push(`Sentinel Hub: ${hub.detail ?? "unavailable"}`);
  } catch (e) {
    fallbacks.push(`Sentinel Hub: ${(e as Error).message.slice(0, 120)}`);
  }
  const open = await fetchSpectralOpen(lat, lon, radiusKm);
  return { ...open, fallbacks };
}


/* ------------------------------------------------------------------ */
/* 4. Scoring per tool                                                 */
/* ------------------------------------------------------------------ */

function ind(
  key: string,
  ar: string,
  en: string,
  value: number,
  score: number,
  weight: number,
  unit?: string,
): Indicator {
  return { key, labelAr: ar, labelEn: en, value: round(value, 3), score: round(clamp01(score), 3), weight, unit };
}

function buildTargets(
  dem: DemGrid,
  terrain: TerrainMetrics,
  tool: ToolType,
): TargetZone[] {
  const cells = dem.z.map((z, i) => {
    const r = Math.floor(i / dem.n);
    const c = i % dem.n;
    const slope = terrain.slopeGrid[i] ?? 0;
    const twi = terrain.twiGrid[i] ?? 0;
    let s: number;
    if (tool === "groundwater") s = 0.6 * norm(twi, 2, 8) + 0.4 * (1 - norm(slope, 0, 25));
    else if (tool === "minerals") s = 0.6 * norm(slope, 0, 30) + 0.4 * norm(Math.abs(z - terrain.elevationMean), 0, 200);
    else if (tool === "energy") s = 0.7 * (1 - norm(slope, 0, 15)) + 0.3 * norm(terrain.elevationMean - z, 0, 120);
    else if (tool === "caves") s = 0.5 * norm(Math.abs(z - terrain.elevationMean), 0, 60) + 0.3 * norm(slope, 3, 35) + 0.2 * norm(twi, 1, 6);
    else if (tool === "leaks") s = 0.55 * norm(twi, 3, 9) + 0.45 * (1 - norm(slope, 0, 10));
    else s = 0.5 * (1 - norm(slope, 0, 8)) + 0.5 * norm(Math.abs(z - terrain.elevationMean), 0, 25);
    return { lat: dem.lats[r]!, lon: dem.lons[c]!, s };
  });
  return cells
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
    .map((c, i) => ({
      latitude: round(c.lat, 6),
      longitude: round(c.lon, 6),
      score: Math.round(clamp01(c.s) * 100),
      rank: i + 1,
    }));
}

export function score(
  tool: ToolType,
  terrain: TerrainMetrics,
  climate: ClimateMetrics,
  spec: SpectralMetrics,
): { potential: number; indicators: Indicator[] } {
  const list: Indicator[] = [];

  if (tool === "groundwater") {
    list.push(
      ind("twi", "مؤشر الرطوبة الطبوغرافي (TWI)", "Topographic Wetness Index", terrain.twi, norm(terrain.twi, 2, 8), 0.2),
      ind("lineaments", "كثافة الصدوع والكسور", "Fault / fracture density", terrain.lineamentDensity, norm(terrain.lineamentDensity, 0.1, 0.45), 0.2),
      ind("slope", "متوسط الانحدار", "Mean slope", terrain.slopeMeanDeg, 1 - norm(terrain.slopeMeanDeg, 1, 22), 0.12, "°"),
      ind("recharge", "التغذية المطرية السنوية", "Annual rainfall recharge", climate.annualPrecipMm, norm(climate.annualPrecipMm, 50, 700), 0.16, "mm"),
      ind("soilMoisture", "رطوبة التربة السطحية", "Surface soil moisture", climate.soilMoistureMean, norm(climate.soilMoistureMean, 0.03, 0.28), 0.12, "m³/m³"),
      ind("depression", "مؤشر الانخفاض الطبوغرافي", "Depression index", terrain.depressionIndex, norm(terrain.depressionIndex, -0.1, 0.4), 0.1),
    );
    if (spec.available) {
      list.push(
        ind("ndwi", "مؤشر المياه NDWI", "NDWI water index", spec.ndwi ?? 0, norm(spec.ndwi ?? 0, -0.5, 0.05), 0.05),
        ind("ndmi", "مؤشر رطوبة الغطاء NDMI", "NDMI moisture index", spec.ndmi ?? 0, norm(spec.ndmi ?? 0, -0.3, 0.25), 0.05),
      );
    }
  } else if (tool === "minerals") {
    list.push(
      ind("roughness", "خشونة السطح / انكشاف الصخور", "Surface roughness / rock exposure", terrain.roughness, norm(terrain.roughness, 1, 40), 0.2),
      ind("lineaments", "التصدعات الحاملة للتمعدن", "Mineralization-bearing lineaments", terrain.lineamentDensity, norm(terrain.lineamentDensity, 0.1, 0.45), 0.2),
      ind("relief", "التباين الطبوغرافي", "Topographic relief", terrain.elevationRange, norm(terrain.elevationRange, 30, 500), 0.12, "m"),
      ind("aridity", "جفاف المنطقة (وضوح الانكشاف)", "Aridity (exposure clarity)", climate.aridityIndex, 1 - norm(climate.aridityIndex, 0.02, 0.6), 0.08),
    );
    if (spec.available) {
      list.push(
        ind("ironOxide", "نسبة أكاسيد الحديد (B04/B02)", "Iron oxide ratio (B04/B02)", spec.ironOxide ?? 0, norm(spec.ironOxide ?? 0, 1.0, 2.2), 0.18),
        ind("ferrous", "المعادن الحديدية (B11/B08)", "Ferrous minerals (B11/B08)", spec.ferrous ?? 0, norm(spec.ferrous ?? 0, 0.9, 1.9), 0.12),
        ind("clay", "معادن الطين المتحولة (B11/B12)", "Clay / alteration minerals (B11/B12)", spec.clay ?? 0, norm(spec.clay ?? 0, 1.0, 1.6), 0.1),
      );
    }
  } else if (tool === "energy") {
    list.push(
      ind("flatness", "استواء الحوض الرسوبي", "Sedimentary basin flatness", terrain.flatnessRatio, norm(terrain.flatnessRatio, 0.2, 0.95), 0.25),
      ind("depression", "انغلاق الحوض", "Basin closure", terrain.depressionIndex, norm(terrain.depressionIndex, -0.05, 0.35), 0.2),
      ind("lineaments", "التصدعات العميقة", "Deep-seated faults", terrain.lineamentDensity, norm(terrain.lineamentDensity, 0.08, 0.4), 0.18),
      ind("relief", "سماكة الغطاء الرسوبي (تقديري)", "Sedimentary cover thickness (proxy)", terrain.elevationRange, 1 - norm(terrain.elevationRange, 40, 450), 0.15, "m"),
      ind("soilTemp", "متوسط حرارة التربة", "Mean soil temperature", climate.soilTempMeanC, norm(climate.soilTempMeanC, 12, 34), 0.1, "°C"),
    );
    if (spec.available) {
      list.push(ind("brightness", "شذوذ السطوع السطحي (تسرب محتمل)", "Surface brightness anomaly (possible seepage)", spec.brightness ?? 0, norm(spec.brightness ?? 0, 0.08, 0.4), 0.12));
    }
  } else if (tool === "caves") {
    list.push(
      ind("karstDepressions", "انخفاضات كارستية / انهيارات سطحية", "Karst depressions / sinkholes", terrain.depressionIndex, norm(terrain.depressionIndex, -0.05, 0.45), 0.24),
      ind("lineaments", "كثافة الكسور والفواصل الصخرية", "Fracture & joint density", terrain.lineamentDensity, norm(terrain.lineamentDensity, 0.1, 0.5), 0.22),
      ind("roughness", "خشونة السطح الصخري", "Rock surface roughness", terrain.roughness, norm(terrain.roughness, 2, 35), 0.16),
      ind("relief", "التباين الطبوغرافي (جروف وواجهات)", "Relief (cliffs & scarps)", terrain.elevationRange, norm(terrain.elevationRange, 20, 400), 0.14, "m"),
      ind("aridity", "الجفاف (وضوح الفتحات)", "Aridity (entrance visibility)", climate.aridityIndex, 1 - norm(climate.aridityIndex, 0.02, 0.6), 0.1),
    );
    if (spec.available) {
      list.push(
        ind("thermalVent", "شذوذ حراري لفتحات التهوية", "Thermal anomaly of cave vents", spec.brightness ?? 0, 1 - norm(spec.brightness ?? 0, 0.08, 0.45), 0.14),
        ind("ndvi", "غطاء نباتي موضعي فوق التجاويف", "Local vegetation over cavities", spec.ndvi ?? 0, norm(spec.ndvi ?? 0, 0.05, 0.4), 0.1),
      );
    }
  } else if (tool === "leaks") {
    list.push(
      ind("wetness", "رطوبة سطحية شاذة (TWI)", "Anomalous surface wetness (TWI)", terrain.twi, norm(terrain.twi, 3, 9), 0.22),
      ind("flatness", "استواء الأرض (تجمّع التسرب)", "Ground flatness (seepage pooling)", terrain.flatnessRatio, norm(terrain.flatnessRatio, 0.3, 0.95), 0.18),
      ind("soilMoisture", "رطوبة التربة السطحية", "Surface soil moisture", climate.soilMoistureMean, norm(climate.soilMoistureMean, 0.05, 0.35), 0.2, "m³/m³"),
      ind("dryness", "شح الأمطار (استبعاد المصدر الطبيعي)", "Low rainfall (natural source excluded)", climate.annualPrecipMm, 1 - norm(climate.annualPrecipMm, 30, 500), 0.14, "mm"),
      ind("thermalContrast", "التباين الحراري اليومي", "Diurnal thermal contrast", climate.diurnalRangeC, norm(climate.diurnalRangeC, 5, 18), 0.1, "°C"),
    );
    if (spec.available) {
      list.push(
        ind("ndmi", "مؤشر الرطوبة NDMI", "NDMI moisture index", spec.ndmi ?? 0, norm(spec.ndmi ?? 0, -0.25, 0.35), 0.16),
        ind("ndwi", "مؤشر المياه NDWI", "NDWI water index", spec.ndwi ?? 0, norm(spec.ndwi ?? 0, -0.45, 0.1), 0.12),
        ind("greenAnomaly", "اخضرار غير طبيعي فوق المسار", "Abnormal greening over the line", spec.ndvi ?? 0, norm(spec.ndvi ?? 0, 0.1, 0.55), 0.12),
      );
    }
  } else {
    list.push(
      ind("microrelief", "التضاريس الدقيقة المنتظمة", "Regular micro-relief", terrain.roughness, norm(terrain.roughness, 0.5, 12), 0.24),
      ind("flatness", "استواء السهل الرملي/الطيني", "Sand / silt plain flatness", terrain.flatnessRatio, norm(terrain.flatnessRatio, 0.4, 0.98), 0.2),
      ind("thermalContrast", "التباين الحراري اليومي", "Diurnal thermal contrast", climate.diurnalRangeC, norm(climate.diurnalRangeC, 6, 20), 0.2, "°C"),
      ind("aridity", "الجفاف (حفظ البقايا)", "Aridity (preservation)", climate.aridityIndex, 1 - norm(climate.aridityIndex, 0.02, 0.5), 0.12),
    );
    if (spec.available) {
      list.push(
        ind("ndvi", "انخفاض الغطاء النباتي", "Low vegetation cover", spec.ndvi ?? 0, 1 - norm(spec.ndvi ?? 0, 0.05, 0.45), 0.12),
        ind("cropmark", "بصمة التربة المتغيرة (Soil mark)", "Soil mark signature", spec.brightness ?? 0, norm(spec.brightness ?? 0, 0.1, 0.45), 0.12),
      );
    }
  }

  const wSum = list.reduce((s, i) => s + i.weight, 0) || 1;
  const potential = Math.round((list.reduce((s, i) => s + i.weight * i.score, 0) / wSum) * 100);
  return { potential, indicators: list };
}

/* ------------------------------------------------------------------ */
/* 5. Orchestration                                                    */
/* ------------------------------------------------------------------ */

const TOOL_AR: Record<ToolType, string> = {
  groundwater: "المياه الجوفية",
  minerals: "المعادن",
  energy: "موارد الطاقة",
  archaeology: "المنشآت المدفونة",
  caves: "الكهوف والأنفاق",
  leaks: "التسريبات تحت الأرض",
};
const TOOL_EN: Record<ToolType, string> = {
  groundwater: "groundwater",
  minerals: "minerals",
  energy: "energy resources",
  archaeology: "buried structures",
  caves: "caves & tunnels",
  leaks: "underground leaks",
};

function depthEstimate(tool: ToolType, terrain: TerrainMetrics, climate: ClimateMetrics): [number, number] {
  if (tool === "groundwater") {
    const base = 40 + (1 - clamp01(climate.aridityIndex / 0.5)) * 90 + terrain.slopeMeanDeg * 3;
    return [Math.round(base * 0.7), Math.round(base * 1.45)];
  }
  if (tool === "minerals") return [0, Math.round(30 + terrain.roughness * 2)];
  if (tool === "energy") return [Math.round(800 + terrain.elevationRange * 2), Math.round(2200 + terrain.elevationRange * 4)];
  if (tool === "caves") return [Math.round(3 + terrain.roughness * 0.5), Math.round(20 + terrain.roughness * 2.5)];
  if (tool === "leaks") return [1, Math.round(2 + terrain.slopeMeanDeg * 0.3 + 4)];
  return [1, Math.round(3 + terrain.roughness)];
}

export async function runSurvey(params: {
  tool: ToolType;
  latitude: number;
  longitude: number;
  radiusKm: number;
}): Promise<AnalysisResult> {
  const { tool, latitude, longitude, radiusKm } = params;
  const sources: AnalysisResult["sources"] = [];
  const events: NonNullable<AnalysisResult["events"]> = [];
  const t0 = Date.now();
  const ev = (
    step: string,
    status: "queued" | "running" | "done" | "fallback" | "failed",
    messageAr: string,
    messageEn: string,
  ) => events.push({ step, status, messageAr, messageEn, at: new Date().toISOString(), ms: Date.now() - t0 });

  for (const s of ["dem", "climate", "spectral", "nearby", "indices", "targets"]) {
    ev(s, "queued", "في قائمة الانتظار", "Queued");
  }
  ev("dem", "running", "جارٍ جلب نموذج الارتفاع الرقمي", "Fetching digital elevation model");
  ev("climate", "running", "جارٍ التحليل المناخي والهيدرولوجي", "Running climate & hydrology analysis");
  ev("spectral", "running", "جارٍ معالجة مرئيات Sentinel-2", "Processing Sentinel-2 imagery");

  ev("nearby", "running", "جارٍ جلب المنشآت والمواقع المحيطة", "Fetching nearby assets & sites");

  const { fetchNearby } = await import("./nearby.server");
  const [demRes, climRes, specRes, nearRes] = await Promise.allSettled([
    fetchDem(latitude, longitude, radiusKm),
    fetchClimateResilient(latitude, longitude),
    fetchSpectralResilient(latitude, longitude, radiusKm),
    fetchNearby(latitude, longitude, radiusKm),
  ]);


  if (demRes.status !== "fulfilled") {
    ev("dem", "failed", "تعذّر جلب نموذج الارتفاع من كل المصادر", "Elevation model unavailable from all providers");
    throw new Error(
      "تعذّر جلب نموذج الارتفاع الرقمي من جميع المصادر البديلة / Elevation model unavailable from all fallback providers: " +
        String((demRes.reason as Error)?.message ?? demRes.reason).slice(0, 300),
    );
  }
  const dem = demRes.value;
  sources.push({
    name: `${dem.source} — elevation grid`,
    status: "ok",
    detail:
      `${dem.n}×${dem.n} samples` +
      (dem.fallbacks.length ? ` · fallback used after: ${dem.fallbacks.join(" | ").slice(0, 200)}` : ""),
  });
  ev(
    "dem",
    dem.fallbacks.length ? "fallback" : "done",
    `${dem.source} — شبكة ${dem.n}×${dem.n}` + (dem.fallbacks.length ? ` (بعد تعذّر: ${dem.fallbacks.join(" | ").slice(0, 160)})` : ""),
    `${dem.source} — ${dem.n}×${dem.n} grid` + (dem.fallbacks.length ? ` (after: ${dem.fallbacks.join(" | ").slice(0, 160)})` : ""),
  );

  const terrain = analyzeTerrain(dem);

  const climOk = climRes.status === "fulfilled";
  const climate: ClimateMetrics = climOk
    ? climRes.value.metrics
    : {
        annualPrecipMm: 0,
        rainyDays: 0,
        tempMeanC: 0,
        diurnalRangeC: 0,
        soilMoistureMean: 0,
        soilTempMeanC: 0,
        aridityIndex: 0,
      };
  const climFallbacks = climOk ? climRes.value.fallbacks : [];
  sources.push({
    name: climOk ? climRes.value.source : "ERA5-Land reanalysis (rainfall, soil moisture, soil temperature)",
    status: climOk ? "ok" : "unavailable",
    detail: climOk
      ? climFallbacks.length
        ? `fallback used after: ${climFallbacks.join(" | ").slice(0, 180)}`
        : "12-month window"
      : String((climRes as PromiseRejectedResult).reason).slice(0, 160),
  });
  ev(
    "climate",
    climOk ? (climFallbacks.length ? "fallback" : "done") : "failed",
    climOk ? `المصدر: ${climRes.value.source}` : `تعذّر التحليل المناخي: ${String((climRes as PromiseRejectedResult).reason).slice(0, 150)}`,
    climOk ? `Source: ${climRes.value.source}` : `Climate analysis failed: ${String((climRes as PromiseRejectedResult).reason).slice(0, 150)}`,
  );

  const spec: SpectralMetrics & { fallbacks?: string[] } =
    specRes.status === "fulfilled" ? specRes.value : { available: false, detail: "request failed" };
  const specFallbacks = spec.fallbacks ?? [];
  sources.push({
    name: spec.source ?? "Sentinel-2 L2A multispectral (Copernicus Sentinel Hub)",
    status: spec.available ? "ok" : "unavailable",
    detail: spec.available
      ? `band ratios & indices${spec.sceneDate ? ` · scene ${spec.sceneDate}` : ""}` +
        (specFallbacks.length ? ` · fallback used after: ${specFallbacks.join(" | ").slice(0, 160)}` : "")
      : [spec.detail, ...specFallbacks].filter(Boolean).join(" | ").slice(0, 200),
  });
  ev(
    "spectral",
    spec.available ? (specFallbacks.length ? "fallback" : "done") : "failed",
    spec.available
      ? `تم استخراج النسب الطيفية (${spec.source ?? "Sentinel-2"})` + (specFallbacks.length ? " — عبر المسار البديل بدون مفاتيح" : "")
      : `تعذّرت المعالجة الطيفية: ${[spec.detail, ...specFallbacks].filter(Boolean).join(" | ")}`.slice(0, 220),
    spec.available
      ? `Spectral indices extracted (${spec.source ?? "Sentinel-2"})` + (specFallbacks.length ? " — via keyless fallback" : "")
      : `Spectral processing unavailable: ${[spec.detail, ...specFallbacks].filter(Boolean).join(" | ")}`.slice(0, 220),
  );

  const nearby = nearRes.status === "fulfilled" ? nearRes.value.features : [];
  const nearbyError =
    nearRes.status === "fulfilled"
      ? nearRes.value.error
      : String((nearRes as PromiseRejectedResult).reason).slice(0, 160);
  sources.push({
    name: "OpenStreetMap Overpass — wells, dams, quarries, mines, energy operators, heritage sites, caves",
    status: nearbyError ? "unavailable" : "ok",
    detail: nearbyError ?? `${nearby.length} features within ${Math.min(40, Math.max(radiusKm * 3, radiusKm + 5))} km`,
  });
  ev(
    "nearby",
    nearbyError ? "failed" : "done",
    nearbyError ? `تعذّر جلب المواقع المحيطة: ${nearbyError}` : `تم رصد ${nearby.length} موقعاً ومنشأة محيطة`,
    nearbyError ? `Nearby lookup failed: ${nearbyError}` : `${nearby.length} nearby assets & sites detected`,
  );




  const { potential, indicators } = score(tool, terrain, climate, spec);
  const targets: TargetZone[] = buildTargets(dem, terrain, tool);
  const [dMin, dMax] = depthEstimate(tool, terrain, climate);
  for (const t of targets) {
    t.depthMinM = dMin;
    t.depthMaxM = dMax;
  }
  ev("indices", "done", `تم استخراج ${indicators.length} مؤشراً وتقاطع الطبقات`, `${indicators.length} indicators extracted and layers intersected`);
  ev("targets", "done", `تم ترتيب ${targets.length} نطاقات مرشحة (${dMin}–${dMax} م)`, `${targets.length} candidate targets ranked (${dMin}–${dMax} m)`);

  const confidence = Math.round(
    100 *
      clamp01(
        0.45 +
          (spec.available ? 0.3 : 0) +
          (climRes.status === "fulfilled" ? 0.15 : 0) +
          0.1 * clamp01(indicators.length / 8),
      ),
  );

  const band = potential >= 70 ? ["مرتفعة", "high"] : potential >= 45 ? ["متوسطة", "moderate"] : ["منخفضة", "low"];

  const summaryAr =
    `أظهر المسح الفضائي لنطاق ${radiusKm} كم حول الإحداثيات (${latitude.toFixed(5)}، ${longitude.toFixed(5)}) إمكانية ${band[0]} ` +
    `لوجود ${TOOL_AR[tool]} بدرجة ${potential}/100. متوسط الارتفاع ${terrain.elevationMean} م، متوسط الانحدار ${terrain.slopeMeanDeg}°، ` +
    `كثافة التصدعات ${(terrain.lineamentDensity * 100).toFixed(0)}%، ومؤشر الرطوبة الطبوغرافي ${terrain.twi}. ` +
    (spec.available
      ? `المعالجة الطيفية لـ Sentinel-2 أعطت NDVI=${spec.ndvi}، NDWI=${spec.ndwi}، نسبة أكاسيد الحديد=${spec.ironOxide}.`
      : `تعذّر جلب المرئيات الطيفية لهذه الفترة، واعتمد التحليل على نموذج الارتفاع الرقمي وبيانات إعادة التحليل المناخي.`);

  const summaryEn =
    `The ${radiusKm} km satellite survey around (${latitude.toFixed(5)}, ${longitude.toFixed(5)}) indicates ${band[1]} potential ` +
    `for ${TOOL_EN[tool]} with a score of ${potential}/100. Mean elevation ${terrain.elevationMean} m, mean slope ${terrain.slopeMeanDeg}°, ` +
    `lineament density ${(terrain.lineamentDensity * 100).toFixed(0)}%, TWI ${terrain.twi}. ` +
    (spec.available
      ? `Sentinel-2 spectral processing returned NDVI=${spec.ndvi}, NDWI=${spec.ndwi}, iron-oxide ratio=${spec.ironOxide}.`
      : `Spectral imagery could not be retrieved for this window; the analysis relies on the DEM and climate reanalysis layers.`);

  const overlay = [
    { nameAr: "طبقة التضاريس والانحدار", nameEn: "Terrain & slope layer", value: `${terrain.slopeMeanDeg}° / ${terrain.flatnessRatio * 100}% flat` },
    { nameAr: "طبقة الصدوع والكسور", nameEn: "Fault & fracture layer", value: `${(terrain.lineamentDensity * 100).toFixed(0)}%` },
    { nameAr: "طبقة شبكة التصريف والرطوبة", nameEn: "Drainage & wetness layer", value: `TWI ${terrain.twi}` },
    { nameAr: "الطبقة المناخية/الهيدرولوجية", nameEn: "Climatic / hydrological layer", value: `${climate.annualPrecipMm} mm • ${climate.rainyDays} d` },
    {
      nameAr: "الطبقة الطيفية (Sentinel-2)",
      nameEn: "Spectral layer (Sentinel-2)",
      value: spec.available ? `Fe ${spec.ironOxide} • clay ${spec.clay}` : "—",
    },
  ];

  const recAr: string[] = [];
  const recEn: string[] = [];
  if (tool === "groundwater") {
    recAr.push(
      `تنفيذ مسح جيوفيزيائي أرضي (مقاومة كهربائية VES / تصوير كهربائي 2D) على النقطة المرشحة الأولى قبل الحفر.`,
      `العمق التقديري للطبقة الحاملة للمياه بين ${dMin} و ${dMax} متراً وفق الانحدار ومعدل التغذية.`,
      `تفضيل مواقع تقاطع خطي الصدع مع مجرى التصريف السطحي لزيادة معدل التدفق.`,
    );
    recEn.push(
      `Run a ground geophysical survey (VES / 2D resistivity imaging) at target #1 before drilling.`,
      `Estimated aquifer depth between ${dMin} and ${dMax} m based on slope and recharge.`,
      `Prefer fault-drainage intersections to maximise well yield.`,
    );
  } else if (tool === "minerals") {
    recAr.push(`أخذ عينات صخرية سطحية من النقاط المرشحة وتحليلها بـ XRF.`, `تكثيف المسح المغناطيسي الجوي فوق نطاقات أكاسيد الحديد المرتفعة.`);
    recEn.push(`Collect surface rock samples at the candidate points and analyse with XRF.`, `Densify airborne magnetic survey over the high iron-oxide zones.`);
  } else if (tool === "energy") {
    recAr.push(`تنفيذ مسح سيزمي ثنائي الأبعاد عبر محور الحوض المحدد.`, `النطاق المستهدف للخزان بين ${dMin} و ${dMax} متراً.`);
    recEn.push(`Acquire a 2D seismic line across the identified basin axis.`, `Target reservoir window between ${dMin} and ${dMax} m.`);
  } else if (tool === "caves") {
    recAr.push(
      `تنفيذ مسح ميكروجرافيتي (Microgravity) ورادار GPR بتردد 100–250 ميجاهرتز فوق النقاط المرشحة لتأكيد التجاويف.`,
      `العمق المتوقع لسقف التجويف بين ${dMin} و ${dMax} متراً تحت السطح.`,
      `فحص الصور الحرارية قبل الشروق للكشف عن فتحات التهوية الباردة/الدافئة.`,
    );
    recEn.push(
      `Run microgravity plus 100–250 MHz GPR over the candidate points to confirm cavities.`,
      `Expected cavity roof depth between ${dMin} and ${dMax} m below surface.`,
      `Inspect pre-dawn thermal imagery to spot cool/warm cave vents.`,
    );
  } else if (tool === "leaks") {
    recAr.push(
      `تنفيذ مسح رادار اختراق الأرض GPR بتردد 400–800 ميجاهرتز على امتداد خط الأنبوب عبر النقاط المرشحة.`,
      `العمق المرجّح لمصدر التسرب بين ${dMin} و ${dMax} متراً.`,
      `تأكيد المؤشر بالتصوير الحراري الليلي وأجهزة الاستماع الصوتي (Acoustic correlator).`,
    );
    recEn.push(
      `Run 400–800 MHz GPR along the pipeline through the candidate points.`,
      `Likely leak-source depth between ${dMin} and ${dMax} m.`,
      `Confirm with night-time thermal imaging and an acoustic correlator.`,
    );
  } else {
    recAr.push(`تنفيذ مسح رادار اختراق الأرض GPR بتردد 250–400 ميجاهرتز على النقاط المرشحة.`, `العمق المتوقع للبقايا بين ${dMin} و ${dMax} متراً تحت السطح.`);
    recEn.push(`Run GPR at 250–400 MHz over the candidate points.`, `Expected remains at ${dMin}–${dMax} m below surface.`);
  }

  return {
    tool,
    latitude,
    longitude,
    radiusKm,
    potential,
    confidence,
    summaryAr,
    summaryEn,
    indicators,
    targets,
    overlay,
    recommendationsAr: recAr,
    recommendationsEn: recEn,
    sources,
    nearby,
    nearbyError,
    raw: {
      terrain,
      climate,
      spectral: { ...spec, fallbacks: specFallbacks.join(" | ") || undefined },
      dem: { n: dem.n, spacingM: dem.spacingM },
    },

    events,
    generatedAt: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* 6. Geocoding                                                        */
/* ------------------------------------------------------------------ */

export type GeoPlace = { name: string; country?: string; admin1?: string; latitude: number; longitude: number };

export async function geocode(query: string, lang: string): Promise<GeoPlace[]> {
  try {
    const r = await jsonFetch<{ results?: GeoPlace[] }>(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=${lang === "ar" ? "ar" : "en"}&format=json`,
    );
    if (r.results?.length) return r.results;
  } catch {
    /* fall through to Nominatim */
  }
  const r2 = await jsonFetch<{ display_name: string; lat: string; lon: string }[]>(
    `https://nominatim.openstreetmap.org/search?format=json&limit=8&q=${encodeURIComponent(query)}`,
    { headers: { "user-agent": "LoyalGeoGround/1.0 (exploration platform)" } },
  );
  return r2.map((x) => ({ name: x.display_name, latitude: Number(x.lat), longitude: Number(x.lon) }));
}
