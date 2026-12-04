/** Missing observations stay missing; daily extrema are paired before filtering. */
export type ClimateMetrics = Partial<Record<"annualPrecipMm" | "rainyDays" | "tempMeanC" | "diurnalRangeC" | "soilMoistureMean" | "soilTempMeanC" | "aridityIndex", number>>;
export type DailyClimate = {
  precipitation_sum?: (number | null)[];
  temperature_2m_max?: (number | null)[];
  temperature_2m_min?: (number | null)[];
  et0_fao_evapotranspiration?: (number | null)[];
};
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const average = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const rounded = (v: number, d = 3) => Number(v.toFixed(d));

export function climateFromObservations(daily: DailyClimate, hourly: { soil_moisture_0_to_7cm?: (number | null)[]; soil_temperature_0_to_7cm?: (number | null)[] } = {}): ClimateMetrics {
  const out: ClimateMetrics = {};
  const precip = (daily.precipitation_sum ?? []).filter(finite);
  // Annual totals require a full-year series, not annualised seasonal samples.
  if (precip.length >= 365 && precip.length <= 366 && precip.every(v => v >= 0)) {
    out.annualPrecipMm = rounded(precip.reduce((a, b) => a + b, 0), 1);
    out.rainyDays = precip.filter(v => v >= 1).length;
  }
  const pairs = (daily.temperature_2m_max ?? []).flatMap((hi, i) => {
    const lo = daily.temperature_2m_min?.[i];
    return finite(hi) && finite(lo) && hi >= lo ? [[hi, lo] as const] : [];
  });
  if (pairs.length >= 30) {
    out.tempMeanC = rounded(average(pairs.map(([hi, lo]) => (hi + lo) / 2)), 2);
    out.diurnalRangeC = rounded(average(pairs.map(([hi, lo]) => hi - lo)), 2);
  }
  const et0 = (daily.et0_fao_evapotranspiration ?? []).filter(finite);
  const etSum = et0.reduce((a, b) => a + b, 0);
  if (out.annualPrecipMm != null && et0.length === precip.length && etSum > 0 && et0.every(v => v >= 0)) out.aridityIndex = rounded(out.annualPrecipMm / etSum);
  const moisture = (hourly.soil_moisture_0_to_7cm ?? []).filter(v => finite(v) && v >= 0 && v <= 1) as number[];
  const soilTemp = (hourly.soil_temperature_0_to_7cm ?? []).filter(finite);
  if (moisture.length >= 24 * 30) out.soilMoistureMean = rounded(average(moisture), 4);
  if (soilTemp.length >= 24 * 30) out.soilTempMeanC = rounded(average(soilTemp), 2);
  if (!Object.keys(out).length) throw new Error("insufficient climate observations");
  return out;
}