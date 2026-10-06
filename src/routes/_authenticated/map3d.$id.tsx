import { lazy, Suspense, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import type { AnalysisResult } from "@/lib/geo/types";
import type { Pt } from "@/components/map/Terrain3D";
import { ArrowRight } from "lucide-react";

const Terrain3D = lazy(() => import("@/components/map/Terrain3D"));

export const Route = createFileRoute("/_authenticated/map3d/$id")({
  head: () => ({
    meta: [
      { title: "خريطة ثلاثية الأبعاد — Loyal GeoGround" },
      { name: "description", content: "عرض منطقة المسح والنطاقات المرشحة على تضاريس ثلاثية الأبعاد عالية الدقة مع التصدير." },
      { property: "og:title", content: "3D terrain map — Loyal GeoGround" },
      { property: "og:description", content: "Survey area and candidate zones on high-resolution 3D terrain, with PNG/KML/GeoJSON export." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Map3DPage,
});

function Map3DPage() {
  const { id } = Route.useParams();
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [data, setData] = useState<{ code: string; title: string; lat: number; lon: number; r: number; pts: Pt[] } | null>(null);

  useEffect(() => {
    (async () => {
      const { data: e } = await supabase.from("explorations").select("code, title, tool, latitude, longitude, radius_km").eq("id", id).maybeSingle();
      if (!e) return;
      const { data: res } = await supabase
        .from("exploration_results")
        .select("data")
        .eq("exploration_id", id)
        .eq("kind", e.tool)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const r = res?.data as unknown as AnalysisResult | undefined;
      const pts: Pt[] = [
        ...(r?.targets ?? []).map((t) => ({ lat: t.latitude, lon: t.longitude, score: t.score, label: `${ar ? "نطاق مرشح" : "Target"} #${t.rank} · ${Math.round(t.score * 100)}%` })),
        ...(r?.nearby ?? []).filter((n) => n.inArea).slice(0, 60).map((n) => ({ lat: n.latitude, lon: n.longitude, score: 0, label: `${n.name} (${ar ? n.kindAr : n.kindEn})` })),
      ];
      setData({ code: e.code, title: e.title, lat: e.latitude, lon: e.longitude, r: e.radius_km, pts });
    })();
  }, [id, ar]);

  return (
    <AppShell>
      <div className="space-y-3">
        <Link to="/exploration/$id" params={{ id }} className="inline-flex items-center gap-1 text-sm text-primary">
          <ArrowRight className="size-4 ltr:rotate-180" />
          {ar ? "العودة إلى العملية" : "Back to exploration"}
        </Link>
        <h1 className="text-xl font-extrabold">{ar ? "الخريطة ثلاثية الأبعاد" : "3D terrain map"} {data ? `· ${data.code}` : ""}</h1>
        <p className="text-xs text-muted-foreground">
          {ar
            ? "صور فضائية عالية الدقة فوق نموذج ارتفاع رقمي. اسحب بإصبعين أو بزر الفأرة الأيمن للإمالة والتدوير، واضغط على النقاط للتفاصيل."
            : "High-resolution imagery draped on a digital elevation model. Right-drag or two-finger drag to tilt/rotate; tap points for details."}
        </p>
        {data ? (
          <ClientOnly fallback={<div className="h-[70vh] animate-pulse rounded-2xl bg-muted" />}>
            <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-2xl bg-muted" />}>
              <Terrain3D center={{ lat: data.lat, lon: data.lon }} radiusKm={data.r} points={data.pts} name={data.code || "survey"} ar={ar} />
            </Suspense>
          </ClientOnly>
        ) : (
          <div className="h-[70vh] animate-pulse rounded-2xl bg-muted" />
        )}
      </div>
    </AppShell>
  );
}
