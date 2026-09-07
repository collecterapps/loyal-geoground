import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const surveySchema = z.object({
  tool: z.enum(["groundwater", "minerals", "energy", "archaeology", "caves", "leaks"]),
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

/** Static satellite map image (base64 PNG) used inside the DOCX report. */
export const mapImageFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        latitude: z.number(),
        longitude: z.number(),
        radiusKm: z.number().min(0.5).max(50),
        width: z.number().min(200).max(1200).default(900),
        height: z.number().min(200).max(1200).default(650),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const dLat = (data.radiusKm * 1.6) / 111;
    const dLon = (data.radiusKm * 1.6) / (111 * Math.max(0.2, Math.cos((data.latitude * Math.PI) / 180)));
    const bbox = [data.longitude - dLon, data.latitude - dLat, data.longitude + dLon, data.latitude + dLat].join(",");
    const url =
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export" +
      `?bbox=${bbox}&bboxSR=4326&imageSR=4326&size=${data.width},${data.height}&format=png&transparent=false&f=image`;
    try {
      const res = await fetch(url);
      if (!res.ok) return { base64: null as string | null, error: `HTTP ${res.status}` };
      const buf = new Uint8Array(await res.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]!);
      return { base64: btoa(bin), error: null as string | null };
    } catch (e) {
      return { base64: null as string | null, error: (e as Error).message.slice(0, 140) };
    }
  });

