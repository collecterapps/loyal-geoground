import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export type AuthProgressState = {
  active: boolean;
  value: number;
  label: string;
  status: "running" | "success" | "error";
};

export const idleProgress: AuthProgressState = { active: false, value: 0, label: "", status: "running" };

export function AuthProgress({ state }: { state: AuthProgressState }) {
  if (!state.active) return null;
  return (
    <div className="mt-4 space-y-2 rounded-xl border bg-card/60 p-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        {state.status === "running" ? (
          <Loader2 className="size-4 animate-spin text-primary" />
        ) : state.status === "success" ? (
          <CheckCircle2 className="size-4 text-primary" />
        ) : (
          <XCircle className="size-4 text-destructive" />
        )}
        <span className={cn(state.status === "error" && "text-destructive")}>{state.label}</span>
        <span className="ms-auto text-xs text-muted-foreground">{Math.round(state.value)}%</span>
      </div>
      <Progress value={state.value} className={cn("h-2", state.status === "error" && "[&>div]:bg-destructive")} />
    </div>
  );
}
