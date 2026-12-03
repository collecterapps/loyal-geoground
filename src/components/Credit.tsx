import { COPYRIGHT_LINE, DEVELOPER_LINE } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** Two-line platform credit: team copyright, then the developer. */
export function Credit({ className }: { className?: string }) {
  return (
    <div dir="ltr" className={cn("text-xs text-muted-foreground", className)}>
      <p className="font-semibold">{COPYRIGHT_LINE}</p>
      <p>{DEVELOPER_LINE}</p>
    </div>
  );
}
