import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const surveySchema = z.object({
  tool: z.enum(["groundwater", "minerals", "energy", "archaeology"]),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusKm: z.number().min(0.5).max(50),
});

export const runSurveyFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => surveySchema.parse(input))
  .handler(async ({ data }) => {
    const { runSurvey } = await import("./geo/engine.server");
    return runSurvey(data);
  });

export const geocodeFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ query: z.string().trim().min(2).max(120), lang: z.enum(["ar", "en"]).default("ar") }).parse(input),
  )
  .handler(async ({ data }) => {
    const { geocode } = await import("./geo/engine.server");
    try {
      return { places: await geocode(data.query, data.lang) };
    } catch (e) {
      return { places: [], error: (e as Error).message.slice(0, 160) };
    }
  });
