import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import type { MapTarget } from "./LeafletMap";

const LeafletMap = lazy(() => import("./LeafletMap"));

export function MapPicker(props: {
  lat: number;
  lon: number;
  radiusKm: number;
  targets?: MapTarget[];
  onPick?: (lat: number, lon: number) => void;
  height?: number;
}) {
  const fallback = <Skeleton className="w-full rounded-2xl" style={{ height: props.height ?? 340 }} />;
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <LeafletMap {...props} />
      </Suspense>
    </ClientOnly>
  );
}
