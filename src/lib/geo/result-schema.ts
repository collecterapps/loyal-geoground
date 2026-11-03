import { z } from "zod";
import type { AnalysisResult } from "./types";

const schema = z.object({
  tool: z.enum(["groundwater", "minerals", "energy", "archaeology", "caves", "leaks"]),
  latitude: z.number().finite(), longitude: z.number().finite(), radiusKm: z.number().finite(),
  potential: z.number(), confidence: z.number(), summaryAr: z.string(), summaryEn: z.string(),
  indicators: z.array(z.object({ key: z.string(), labelAr: z.string(), labelEn: z.string(), value: z.number(), weight: z.number(), score: z.number(), unit: z.string().optional() })),
  targets: z.array(z.object({ latitude: z.number(), longitude: z.number(), score: z.number(), rank: z.number(), depthMinM: z.number().optional(), depthMaxM: z.number().optional() })),
  overlay: z.array(z.object({ nameAr: z.string(), nameEn: z.string(), value: z.string() })),
  recommendationsAr: z.array(z.string()), recommendationsEn: z.array(z.string()),
  sources: z.array(z.object({ name: z.string(), status: z.enum(["ok", "unavailable"]), detail: z.string().optional() })),
  raw: z.object({ terrain: z.record(z.union([z.number(), z.array(z.number())])), climate: z.record(z.number()), spectral: z.record(z.union([z.string(), z.number(), z.boolean(), z.undefined()])), dem: z.object({ n: z.number(), spacingM: z.number() }) }),
  generatedAt: z.string(),
}).passthrough();

/** Reject note/AI rows instead of rendering them as survey results. */
export function parseAnalysisResult(value: unknown): AnalysisResult | null {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data as AnalysisResult : null;
}