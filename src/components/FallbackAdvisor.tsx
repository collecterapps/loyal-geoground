import { useState } from "react";
import { LifeBuoy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { suggestFallbackFn } from "@/lib/ai-fallback.functions";

export function FallbackAdvisor({ explorationId, ar, failedTasks }: { explorationId: string; ar: boolean; failedTasks: string[] }) {
  const [task, setTask] = useState(failedTasks[0] ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");

  const ask = async () => {
    if (task.trim().length < 2 || reason.trim().length < 3) {
      toast.error(ar ? "أدخل اسم المهمة وسبب التعذر" : "Enter the task and the failure reason");
      return;
    }
    setBusy(true);
    setText("");
    try {
      const r = await suggestFallbackFn({ data: { explorationId, task, reason, lang: ar ? "ar" : "en" } });
      setText(r.text);
    } catch (e) {
      toast.error((e as Error).message.slice(0, 200));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <p className="flex items-center gap-2 font-bold">
          <LifeBuoy className="size-4 text-primary" />
          {ar ? "مساعد البدائل للمهام المتعذرة" : "Alternative advisor for failed tasks"}
        </p>
        <p className="text-xs text-muted-foreground">
          {ar
            ? "أدخل المهمة التي تعذر تنفيذها وسبب فشلها، وسيقترح الذكاء الاصطناعي بديلاً مناسباً وخطوات تنفيذه بناءً على بيانات هذا الاستكشاف."
            : "Enter the task that failed and why; AI suggests a suitable alternative and execution steps based on this exploration's data."}
        </p>
        {failedTasks.length ? (
          <div className="flex flex-wrap gap-1.5">
            {failedTasks.map((f) => (
              <Button key={f} size="sm" variant={f === task ? "default" : "outline"} className="h-7 rounded-full text-xs" onClick={() => setTask(f)}>
                {f}
              </Button>
            ))}
          </div>
        ) : null}
        <Input value={task} onChange={(e) => setTask(e.target.value)} placeholder={ar ? "المهمة المتعذرة (مثال: Sentinel-2 الطيفي)" : "Failed task (e.g. Sentinel-2 spectral)"} />
        <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={ar ? "سبب الفشل أو رسالة الخطأ..." : "Failure reason or error message..."} />
        <Button onClick={ask} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <LifeBuoy className="size-4" />}
          {ar ? "اقترح بديلاً" : "Suggest alternative"}
        </Button>
        {text ? <div className="whitespace-pre-wrap rounded-xl border bg-primary/5 p-3 text-sm">{text}</div> : null}
      </CardContent>
    </Card>
  );
}
