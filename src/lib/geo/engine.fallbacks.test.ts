import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchClimateResilient, fetchDem, runSurvey, score } from "./engine.server";

type Handler = (url: string, init?: RequestInit) => { status: number; body: unknown } | null;

function mockFetch(handler: Handler) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const r = handler(url, init) ?? { status: 404, body: { error: "not found" } };
      return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), { status: r.status });
    }),
  );
}

const dailyLimit = { status: 429, body: { reason: "Daily API request limit exceeded. Please try again tomorrow." } };

function topoResults(url: string, nullFirst = false) {
  const locs = decodeURIComponent(url.split("locations=")[1] ?? "").split("|");
  return { status: 200, body: { results: locs.map((_, i) => ({ elevation: nullFirst && i === 0 ? null : 100 + i })) } };
}

afterEach(() => vi.unstubAllGlobals());

describe("elevation model fallbacks", () => {
  it("moves to SRTM when Copernicus hits its daily limit, with a short readable reason", async () => {
    mockFetch((url) => (url.includes("open-meteo.com") ? dailyLimit : url.includes("srtm90m") ? topoResults(url) : null));
    const dem = await fetchDem(15.1, 44.1, 5);
    expect(dem.source).toBe("SRTM 90m (OpenTopoData)");
    expect(dem.fallbacks[0]).toBe("Copernicus DEM (Open-Meteo) (request limit reached)");
    expect(dem.reducedFromKm).toBeUndefined();
  });

  it("never fills missing samples with zeros: a grid with null samples is rejected", async () => {
    mockFetch((url) => (url.includes("srtm90m") || url.includes("aster30m") ? topoResults(url, true) : url.includes("open-meteo") ? dailyLimit : null));
    await expect(fetchDem(15.2, 44.2, 5)).rejects.toThrow();
  });

  it("halves the radius when every source fails at full size", async () => {
    mockFetch((url) => {
      if (url.includes("open-meteo.com")) return dailyLimit;
      if (url.includes("srtm90m")) {
        const n = decodeURIComponent(url.split("locations=")[1] ?? "").split("|").length;
        return n === 49 ? topoResults(url) : { status: 500, body: "boom" };
      }
      return null;
    });
    const dem = await fetchDem(15.3, 44.3, 10);
    expect(dem.reducedFromKm).toBe(10);
    expect(dem.radiusKm).toBe(5);
    expect(dem.n).toBe(7);
  });
});

describe("climate fallbacks", () => {
  it("uses NASA POWER when the Open-Meteo archive is unavailable", async () => {
    mockFetch((url) => {
      if (url.includes("open-meteo.com")) return dailyLimit;
      if (url.includes("power.larc.nasa.gov")) {
        const day = { "20260101": 2, "20260102": 0 };
        return { status: 200, body: { properties: { parameter: { PRECTOTCORR: day, T2M_MAX: { a: 30 }, T2M_MIN: { a: 20 }, TS: { a: 25 }, GWETTOP: { a: 0.4 } } } } };
      }
      return null;
    });
    const c = await fetchClimateResilient(15.4, 44.4);
    expect(c.source).toBe("NASA POWER daily climatology (12 months)");
    expect(c.fallbacks[0]).toBe("Open-Meteo archive (request limit reached)");
  });

  it("drops climate indicators instead of scoring invented zeros", () => {
    const terrain = { elevationMean: 500, elevationRange: 100, slopeMeanDeg: 5, slopeMinDeg: 0, roughness: 5, twi: 5, lineamentDensity: 0.2, depressionIndex: 0.1, flatnessRatio: 0.5, slopeGrid: [], twiGrid: [] };
    const { indicators } = score("groundwater", terrain, null, { available: false });
    const keys = indicators.map((i) => i.key);
    expect(keys).not.toContain("recharge");
    expect(keys).not.toContain("soilMoisture");
    expect(keys).toContain("twi");
  });
});

describe("survey steps", () => {
  it("has no nearby-sites step and marks missing climate as excluded, not failed", async () => {
    mockFetch((url) => (url.includes("open-meteo.com") ? dailyLimit : url.includes("srtm90m") ? topoResults(url) : null));
    const r = await runSurvey({ tool: "groundwater", latitude: 15.5, longitude: 44.5, radiusKm: 3 });
    expect(r.events?.some((e) => e.step === "nearby")).toBe(false);
    expect("nearbyError" in r).toBe(false);
    const clim = [...(r.events ?? [])].reverse().find((e) => e.step === "climate");
    expect(clim?.status).toBe("skipped");
  }, 60000);
});
