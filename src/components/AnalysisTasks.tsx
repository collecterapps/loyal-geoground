import { CheckCircle2, CircleDashed, Loader2, TriangleAlert, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type TaskStatus = "pending" | "running" | "done" | "failed" | "fallback";
export type Task = { key: string; label: string; status: TaskStatus; detail?: string | undefined };

export function AnalysisTasks({ tasks }: { tasks: Task[] }) {
  const t = useT();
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
                {task.detail ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{task.detail}</p> : null}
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
      </CardContent>
    </Card>
  );
}
