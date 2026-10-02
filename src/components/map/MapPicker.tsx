import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n";
import type { MapTarget } from "./LeafletMap";

const LeafletMap = lazy(() => import("./LeafletMap"));

export function MapPicker(props: {
  lat: number;
  lon: number;
  radiusKm: number;
  targets?: MapTarget[];
  onPick?: (lat: number, lon: number) => void;
  height?: number;
  showTools?: boolean;
}) {
  const { lang } = useI18n();
  const fallback = <Skeleton className="w-full rounded-2xl" style={{ height: props.height ?? 340 }} />;
  return (
    <div className="relative isolate z-0">
      <ClientOnly fallback={fallback}>
        <Suspense fallback={fallback}>
          <LeafletMap {...props} ar={lang === "ar"} />
        </Suspense>
      </ClientOnly>
    </div>
  );
}
