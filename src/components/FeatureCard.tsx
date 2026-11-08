import { Star } from "lucide-react";
import type { Feature } from "@/lib/features-catalog";

export function FeatureCard({ f, ar, detailed = false }: { f: Feature; ar: boolean; detailed?: boolean }) {
  return (
    <div className="frame-3d h-full border border-primary/25 bg-card p-5">
      <span className="absolute -top-3 end-4 grid size-8 place-items-center rounded-full gradient-sky text-primary-foreground shadow-float">
        <Star className="star-spin size-4 fill-current" />
      </span>
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <f.icon className="size-5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-bold">{ar ? f.ar : f.en}</h3>
          {!detailed && <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{ar ? f.solutionAr : f.solutionEn}</p>}
        </div>
      </div>
      {detailed && (
        <dl className="mt-4 space-y-2 text-xs leading-6">
          <div><dt className="font-semibold text-destructive">{ar ? "المشكلة" : "Problem"}</dt><dd className="text-muted-foreground">{ar ? f.problemAr : f.problemEn}</dd></div>
          <div><dt className="font-semibold text-primary">{ar ? "الحل" : "Solution"}</dt><dd className="text-muted-foreground">{ar ? f.solutionAr : f.solutionEn}</dd></div>
          <div className="rounded-lg bg-primary/10 p-2"><dt className="font-semibold">{ar ? "الميزة التنافسية" : "Competitive edge"}</dt><dd>{ar ? f.edgeAr : f.edgeEn}</dd></div>
        </dl>
      )}
    </div>
  );
}
