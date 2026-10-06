import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/responses";
const MODEL = "openai/gpt-6-astra";

/** Engineer reports a failed analysis task + reason → AI proposes a runnable alternative with steps. */
export const suggestFallbackFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        explorationId: z.string().uuid(),
        task: z.string().trim().min(2).max(300),
        reason: z.string().trim().min(3).max(3000),
        lang: z.enum(["ar", "en"]).default("ar"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("AI service is not configured");
    const { supabase, userId } = context;

    const { data: exp } = await supabase
      .from("explorations")
      .select("id, code, title, tool, latitude, longitude, radius_km")
      .eq("id", data.explorationId)
      .maybeSingle();
    if (!exp) throw new Error("Exploration not found");
    const { data: res } = await supabase
      .from("exploration_results")
      .select("data")
      .eq("exploration_id", exp.id)
      .eq("kind", exp.tool)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const r = (res?.data ?? {}) as Record<string, unknown>;
    const ctx = {
      potential: r["potential"],
      confidence: r["confidence"],
      sources: r["sources"],
      events: r["events"],
      indicators: Array.isArray(r["indicators"])
        ? (r["indicators"] as { labelEn: string; value: number; unit?: string }[]).map((i) => `${i.labelEn}: ${i.value}${i.unit ?? ""}`)
        : [],
      targets: r["targets"],
    };

    const instructions =
      "You are a senior remote-sensing and exploration geoscience engineer. An analysis task failed. " +
      "Propose the best practical alternative that can actually be executed with open data or field methods " +
      "(e.g. Copernicus DEM/SRTM/ASTER, Open-Meteo/ERA5, Sentinel-2 via Planetary Computer/AWS, Landsat, Sentinel-1 SAR via ASF, OpenStreetMap/Overpass, " +
      "field VES/ERT, magnetometry, sampling). Never claim a technology is connected if it is not. Answer in Markdown: " +
      "1) likely root cause, 2) recommended alternative (and a second option), 3) numbered execution steps with concrete parameters for this site, " +
      "4) what accuracy/uncertainty to expect versus the original, 5) how to validate. Under 400 words. " +
      (data.lang === "ar" ? "Write in Arabic." : "Write in English.");
    const input = `Exploration ${exp.code} — ${exp.title} — tool ${exp.tool} — center ${exp.latitude}, ${exp.longitude} — radius ${exp.radius_km} km\nFailed task: ${data.task}\nFailure reason reported by engineer: ${data.reason}\n\nSurvey data (JSON):\n${JSON.stringify(ctx).slice(0, 10000)}`;

    const resp = await fetch(GATEWAY, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key, Authorization: `Bearer ${key}`, "X-Lovable-AIG-SDK": "fetch" },
      body: JSON.stringify({ model: MODEL, instructions, input, stream: true, store: false, reasoning: { effort: "low" } }),
    });
    if (!resp.ok || !resp.body) {
      const body = await resp.text().catch(() => "");
      console.error(`AI gateway failed [${resp.status}]: ${body}`);
      if (resp.status === 402) throw new Error("AI credits exhausted — please top up the workspace.");
      if (resp.status === 429) throw new Error("AI is busy right now, try again in a minute.");
      throw new Error(`AI request failed [${resp.status}]`);
    }
    const reader = resp.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let text = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx: number;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("data:")) continue;
        const p = line.slice(5).trim();
        if (!p || p === "[DONE]") continue;
        let ev: { type?: string; delta?: string; error?: { message?: string } };
        try {
          ev = JSON.parse(p);
        } catch {
          continue;
        }
        if (ev.type === "response.output_text.delta" && ev.delta) text += ev.delta;
        if (ev.type === "error" || ev.type === "response.failed") throw new Error(ev.error?.message ?? "AI failed");
      }
    }
    if (!text.trim()) throw new Error("The AI returned no suggestion.");
    await supabase.from("exploration_results").insert({
      exploration_id: exp.id,
      user_id: userId,
      kind: "ai_fallback",
      summary: `${data.task}: ${text.slice(0, 400)}`,
      data: { task: data.task, reason: data.reason, text, model: MODEL, at: new Date().toISOString() },
    });
    return { text };
  });
