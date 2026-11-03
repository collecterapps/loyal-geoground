import { CheckCircle2, CircleDashed, Copy, Loader2, TriangleAlert, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useI18n, useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type TaskStatus = "pending" | "running" | "done" | "failed" | "fallback";
export type Task = { key: string; label: string; status: TaskStatus; detail?: string | undefined };

const HINTS: Record<string, { ar: string; en: string }> = {
  dem: { ar: "أعد المحاولة عبر مصادر الارتفاع المتاحة، أو قلّل نصف القطر؛ لا تُستبدل القياسات المفقودة بقياسات مختلقة.", en: "Retry available elevation sources or reduce the radius; missing measurements are not fabricated." },
  climate: { ar: "أعد المحاولة عبر أرشيف Open-Meteo؛ إذا تعذر المصدر، تُستبعد بيانات المناخ ويُوضَّح النقص.", en: "Retry the Open-Meteo archive; unavailable climate observations are excluded and reported." },
  spectral: { ar: "بديل متصل: Sentinel-2 المفتوح عبر Planetary Computer عند تعذر Sentinel Hub؛ قد تغيب المشاهد بسبب السحب أو تغطية الأرشيف.", en: "Connected fallback: open Sentinel-2 via Planetary Computer when Sentinel Hub fails; cloud cover or archive coverage may prevent imagery." },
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
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
              ) : task.status === "failed" ? (
                <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              ) : (
                <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{task.label}</p>
                {task.detail ? <p className="mt-0.5 break-words text-xs text-muted-foreground">{task.detail}</p> : null}
                {(task.status === "failed" || task.status === "fallback") && HINTS[task.key] ? (
                  <p className="mt-1 text-xs font-medium text-warning">{HINTS[task.key]?.[lang === "ar" ? "ar" : "en"]}</p>
                ) : null}
                {task.status === "failed" || task.status === "fallback" ? <Button size="sm" variant="ghost" aria-label={lang === "ar" ? "نسخ سبب التعثر" : "Copy failure reason"} onClick={async () => { try { await navigator.clipboard.writeText(`${task.label}\n${task.detail ?? ""}\n${HINTS[task.key]?.[lang === "ar" ? "ar" : "en"] ?? ""}`); toast.success(lang === "ar" ? "تم النسخ" : "Copied"); } catch { toast.error(lang === "ar" ? "تعذر النسخ" : "Could not copy"); } }}><Copy className="size-3" /></Button> : null}
              </div>
              <span
                className={cn(
                  "shrink-0 text-[11px] font-semibold",
                  task.status === "failed" && "text-destructive",
                  task.status === "fallback" && "text-warning",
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
