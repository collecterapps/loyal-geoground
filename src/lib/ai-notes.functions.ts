import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/responses";
const MODEL = "openai/gpt-6-astra";

/**
 * Engineers' field findings + saved survey results -> practical AI summary of the
 * candidate zones (Lovable AI Gateway, streamed server-side, final text returned).
 */
export const summarizeFieldNotesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        explorationId: z.string().uuid(),
        notes: z.string().trim().min(10).max(8000),
        lang: z.enum(["ar", "en"]).default("ar"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("AI service is not configured");
    const { supabase, userId } = context;

    const { data: exp, error: eErr } = await supabase
      .from("explorations")
      .select("id, code, title, tool, latitude, longitude, radius_km")
      .eq("id", data.explorationId)
      .maybeSingle();
    if (eErr || !exp) throw new Error("Exploration not found");

    const { data: res } = await supabase
      .from("exploration_results")
      .select("data")
      .eq("exploration_id", exp.id)
      .eq("kind", exp.tool)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const r = (res?.data ?? {}) as Record<string, unknown>;
    const compact = {
      potential: r["potential"],
      confidence: r["confidence"],
      targets: r["targets"],
      indicators: Array.isArray(r["indicators"])
        ? (r["indicators"] as { labelEn: string; value: number; unit?: string; score: number }[]).map((i) => ({
            name: i.labelEn,
            value: i.value,
            unit: i.unit,
            score: i.score,
          }))
        : [],
      nearby: Array.isArray(r["nearby"]) ? (r["nearby"] as unknown[]).slice(0, 25) : [],
    };

    await supabase.from("explorations").update({ notes: data.notes }).eq("id", exp.id);

    const langLine = data.lang === "ar" ? "Write the answer in Arabic." : "Write the answer in English.";
    const instructions =
      "You are a senior exploration geologist. Combine satellite survey results with the field engineers' findings. " +
      "Produce a practical, concise action summary in Markdown: 1) overall assessment, 2) ranked candidate zones with coordinates and why, " +
      "3) where field findings confirm or contradict the satellite indicators, 4) concrete next steps (surveys, drilling, sampling), 5) risks. " +
      "Keep it under 450 words. " + langLine;
    const input = `Exploration ${exp.code} — ${exp.title} — tool: ${exp.tool} — center ${exp.latitude}, ${exp.longitude} — radius ${exp.radius_km} km\n\nSatellite results (JSON):\n${JSON.stringify(compact).slice(0, 12000)}\n\nField findings and notes from engineers:\n${data.notes}`;

    const resp = await fetch(GATEWAY, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
        Authorization: `Bearer ${key}`,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: MODEL,
        instructions,
        input,
        stream: true,
        store: false,
        reasoning: { effort: "low" },
      }),
    });
    if (!resp.ok || !resp.body) {
      const body = await resp.text().catch(() => "");
      console.error(`AI gateway failed [${resp.status}]: ${body}`);
      if (resp.status === 402) throw new Error("AI credits exhausted — please top up the workspace.");
      if (resp.status === 429) throw new Error("AI is busy right now, try again in a minute.");
      throw new Error(`AI request failed [${resp.status}]: ${body.slice(0, 200)}`);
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
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const ev = JSON.parse(payload) as { type?: string; delta?: string; error?: { message?: string } };
          if (ev.type === "response.output_text.delta" && ev.delta) text += ev.delta;
          if (ev.type === "error" || ev.type === "response.failed") throw new Error(ev.error?.message ?? "AI failed");
        } catch (e) {
          if ((e as Error).message && !(e instanceof SyntaxError)) throw e;
        }
      }
    }
    if (!text.trim()) throw new Error("The AI returned no summary.");

    await supabase.from("exploration_results").insert({
      exploration_id: exp.id,
      user_id: userId,
      kind: "ai_summary",
      summary: text.slice(0, 500),
      data: { text, notes: data.notes, model: MODEL, at: new Date().toISOString() },
    });
    return { text };
  });
