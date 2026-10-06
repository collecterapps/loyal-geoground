import { CheckCircle2, CircleDashed, Loader2, TriangleAlert, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useI18n, useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type TaskStatus = "pending" | "running" | "done" | "failed" | "fallback";
export type Task = { key: string; label: string; status: TaskStatus; detail?: string | undefined };

const HINTS: Record<string, { ar: string; en: string }> = {
  dem: { ar: "بديل: Copernicus GLO-30 ← SRTM ← ASTER GDEM عبر Open-Elevation؛ أعد التشغيل أو قلّل نصف القطر.", en: "Alternative: Copernicus GLO-30 → SRTM → ASTER GDEM via Open-Elevation; re-run or reduce the radius." },
  climate: { ar: "بديل: أرشيف ERA5 عبر Open-Meteo، ثم سجلات CHIRPS/NASA POWER للأمطار؛ النتيجة تُحسب بدون المناخ بثقة أقل.", en: "Alternative: ERA5 via Open-Meteo, then CHIRPS/NASA POWER rainfall; results are computed without climate at lower confidence." },
  spectral: { ar: "بديل: Sentinel-2 L2A المفتوح عبر Planetary Computer ثم Landsat 8/9؛ وسّع فترة البحث أو اختر غطاء سحب أقل.", en: "Alternative: open Sentinel-2 L2A via Planetary Computer, then Landsat 8/9; widen the date window or lower cloud cover." },
  indices: { ar: "تُشتق المؤشرات من المصادر المتاحة فقط؛ المؤشرات غير المتاحة تُستبعد وتنخفض الثقة.", en: "Indices use available sources only; missing ones are excluded and confidence drops." },
  targets: { ar: "بديل: ترتيب النطاقات حسب التضاريس والتصريف فقط؛ أكّدها ميدانياً.", en: "Alternative: rank zones by terrain and drainage only; confirm in the field." },
  nearby: { ar: "بديل: خوادم Overpass البديلة بطلبات أصغر لكل فئة؛ أعد المحاولة بعد دقيقة.", en: "Alternative: backup Overpass servers with smaller per-category queries; retry in a minute." },
};

export function AnalysisTasks({ tasks, onRetry }: { tasks: Task[]; onRetry?: (() => void) | undefined }) {
  const t = useT();
  const { lang } = useI18n();
  const done = tasks.filter((x) => x.status === "done" || x.status === "fallback").length;
  const failed = tasks.filter((x) => x.status === "failed").length;
  const pct = Math.round(((done + failed) / Math.max(1, tasks.length)) * 100);

  const label = (s: TaskStatus) =>
    s === "pending" ? t("taskPending") : s === "running" ? t("taskRunning") : s === "done" ? t("taskDone") : s === "fallback" ? t("taskFallback") : t("taskFailed");

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">{t("taskList")}</p>
          <span className="text-xs text-muted-foreground">{pct}%</span>
        </div>
        <Progress value={pct} className="h-2" />
        <ul className="space-y-2">
          {tasks.map((task) => (
            <li key={task.key} className="flex items-start gap-2.5 rounded-lg border bg-card/50 px-3 py-2">
              {task.status === "running" ? (
                <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-primary" />
              ) : task.status === "done" ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : task.status === "fallback" ? (
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
              ) : task.status === "failed" ? (
                <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              ) : (
                <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{task.label}</p>
                {task.detail ? <p className="mt-0.5 break-words text-xs text-muted-foreground">{task.detail}</p> : null}
                {(task.status === "failed" || task.status === "fallback") && HINTS[task.key] ? (
                  <p className="mt-1 text-xs font-medium text-amber-600">{HINTS[task.key]![lang === "ar" ? "ar" : "en"]}</p>
                ) : null}
              </div>
              <span
                className={cn(
                  "shrink-0 text-[11px] font-semibold",
                  task.status === "failed" && "text-destructive",
                  task.status === "fallback" && "text-amber-600",
                  (task.status === "done" || task.status === "running") && "text-primary",
                  task.status === "pending" && "text-muted-foreground",
                )}
              >
                {label(task.status)}
              </span>
            </li>
          ))}
        </ul>
        {failed && onRetry ? (
          <Button size="sm" variant="outline" className="w-full" onClick={onRetry}>
            {lang === "ar" ? "إعادة تشغيل المهام المتعذرة بالمسارات البديلة" : "Re-run failed tasks via alternative paths"}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
