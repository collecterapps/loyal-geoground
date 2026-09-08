import { useEffect, useMemo, useState } from "react";
import { Globe2, Minus, Plus, RotateCw, ExternalLink } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * In-app very-high-resolution satellite ("Google Earth") viewer for a candidate target,
 * with zoom in / zoom out / manual + automatic refresh of the viewport.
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
  const [zoom, setZoom] = useState(19);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!autoRefreshMs) return;
    const id = window.setInterval(() => setNonce((n) => n + 1), autoRefreshMs);
    return () => window.clearInterval(id);
  }, [autoRefreshMs]);

  const src = useMemo(
    () =>
      `https://maps.google.com/maps?q=${lat.toFixed(6)},${lon.toFixed(6)}&z=${zoom}&t=k&hl=${lang}&output=embed&_=${nonce}`,
    [lat, lon, zoom, lang, nonce],
  );

  const earthLink = `https://earth.google.com/web/search/${lat.toFixed(6)},${lon.toFixed(6)}/@${lat.toFixed(6)},${lon.toFixed(6)},1000a,2000d,35y,0h,0t,0r`;

  const btn =
    "pointer-events-auto grid size-9 place-items-center rounded-full border border-white/50 bg-white/90 text-slate-700 shadow-md backdrop-blur transition hover:bg-white";

  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-semibold">
          <Globe2 className="size-4 text-primary" />
          {label ?? (ar ? "عرض ثلاثي الأبعاد عالي الدقة" : "High-resolution satellite view")}
        </span>
        <a
          href={earthLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ExternalLink className="size-3.5" />
          Google Earth
        </a>
      </div>
      <div className="relative" style={{ height }}>
        <iframe
          key={src}
          src={src}
          title={label ?? "satellite view"}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="size-full border-0"
          allowFullScreen
        />
        <div className="pointer-events-none absolute end-2 top-2 flex flex-col gap-2">
          <button type="button" aria-label="zoom in" className={btn} onClick={() => setZoom((z) => Math.min(21, z + 1))}>
            <Plus className="size-4" />
          </button>
          <button type="button" aria-label="zoom out" className={btn} onClick={() => setZoom((z) => Math.max(3, z - 1))}>
            <Minus className="size-4" />
          </button>
          <button type="button" aria-label="refresh" className={btn} onClick={() => setNonce((n) => n + 1)}>
            <RotateCw className="size-4" />
          </button>
        </div>
        <span className="pointer-events-none absolute bottom-2 start-2 rounded-full bg-white/85 px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-700 shadow">
          {lat.toFixed(6)}, {lon.toFixed(6)} · z{zoom}
        </span>
      </div>
    </div>
  );
}
