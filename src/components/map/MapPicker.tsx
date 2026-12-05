import { lazy, Suspense, useMemo } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n";

export type MapTarget = { latitude: number; longitude: number; score: number; rank: number };

const SurveyMap = lazy(() => import("./SurveyMap"));

/** Survey map used on every tool screen: layers, real 3D terrain, rotation and PNG/KML/GeoJSON downloads. */
export function MapPicker(props: {
  lat: number;
  lon: number;
  radiusKm: number;
  targets?: MapTarget[];
  onPick?: (lat: number, lon: number) => void;
  height?: number;
  showTools?: boolean;
  name?: string;
}) {
  const { lang } = useI18n();
  const { targets, ...rest } = props;
  const points = useMemo(
    () => (targets ?? []).map((t) => ({ lat: t.latitude, lon: t.longitude, label: `#${t.rank} · ${t.score}%`, score: t.score })),
    [targets],
  );
  const fallback = <Skeleton className="w-full rounded-2xl" style={{ height: (props.height ?? 340) + 52 }} />;
  return (
    <div className="relative isolate z-0">
      <ClientOnly fallback={fallback}>
        <Suspense fallback={fallback}>
          <SurveyMap {...rest} points={points} ar={lang === "ar"} name={props.name ?? "Loyal GeoGround"} />
        </Suspense>
      </ClientOnly>
    </div>
  );
}
