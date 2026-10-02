import { lazy, Suspense, useEffect, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Globe2, Minus, Plus, RotateCw, ExternalLink, Layers } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { earthWebUrl } from "@/lib/earth";

const EarthTiles = lazy(() => import("./EarthTiles"));

/**
 * In-app very-high-resolution satellite viewer for a candidate target, rendered as
 * real map tiles (no blocked iframe), with zoom, hybrid labels and refresh.
 */
export function EarthView({
  lat,
  lon,
  label,
  height = 380,
  autoRefreshMs = 120000,
}: {
  lat: number;
  lon: number;
  label?: string;
  height?: number;
  autoRefreshMs?: number;
}) {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [zoom, setZoom] = useState(18);
  const [nonce, setNonce] = useState(0);
  const [hybrid, setHybrid] = useState(false);

  useEffect(() => {
    if (!autoRefreshMs) return;
    const id = window.setInterval(() => setNonce((n) => n + 1), autoRefreshMs);
    return () => window.clearInterval(id);
  }, [autoRefreshMs]);

  const btn =
    "pointer-events-auto grid size-9 place-items-center rounded-full border border-border bg-background/90 text-foreground shadow-md backdrop-blur transition hover:bg-background";

  return (
    <div className="isolate overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-semibold">
          <Globe2 className="size-4 text-primary" />
          {label ?? (ar ? "عرض فضائي عالي الدقة" : "High-resolution satellite view")}
        </span>
        <a
          href={earthWebUrl(lat, lon)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ExternalLink className="size-3.5" />
          {ar ? "فتح في Google Earth" : "Open in Google Earth"}
        </a>
      </div>
      <div className="relative z-0" style={{ height }}>
        <ClientOnly fallback={<Skeleton className="size-full" />}>
          <Suspense fallback={<Skeleton className="size-full" />}>
            <EarthTiles lat={lat} lon={lon} zoom={zoom} nonce={nonce} hybrid={hybrid} onZoom={setZoom} />
          </Suspense>
        </ClientOnly>
        <div className="pointer-events-none absolute end-2 top-2 z-[400] flex flex-col gap-2">
          <button type="button" aria-label="zoom in" className={btn} onClick={() => setZoom((z) => Math.min(21, z + 1))}>
            <Plus className="size-4" />
          </button>
          <button type="button" aria-label="zoom out" className={btn} onClick={() => setZoom((z) => Math.max(3, z - 1))}>
            <Minus className="size-4" />
          </button>
          <button type="button" aria-label="labels" className={btn} onClick={() => setHybrid((h) => !h)}>
            <Layers className="size-4" />
          </button>
          <button type="button" aria-label="refresh" className={btn} onClick={() => setNonce((n) => n + 1)}>
            <RotateCw className="size-4" />
          </button>
        </div>
        <span className="pointer-events-none absolute bottom-2 start-2 z-[400] rounded-full bg-background/85 px-2.5 py-1 font-mono text-[10px] font-semibold shadow">
          {lat.toFixed(6)}, {lon.toFixed(6)} · z{zoom}
        </span>
      </div>
    </div>
  );
}
