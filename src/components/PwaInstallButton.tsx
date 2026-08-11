import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function PwaInstallButton() {
  const t = useT();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handle = async () => {
    if (deferred) {
      await deferred.prompt();
      await deferred.userChoice;
      setDeferred(null);
    } else {
      window.location.reload();
    }
  };

  return (
    <Button
      onClick={handle}
      size="sm"
      aria-label={installed || !deferred ? t("update") : t("install")}
      className="fixed bottom-24 end-1.5 z-50 h-9 gap-1.5 rounded-full px-3 shadow-float md:bottom-4 md:end-2"
    >
      {installed || !deferred ? <RefreshCw className="size-3.5" /> : <Download className="size-3.5" />}
      <span className="text-[11px] font-semibold">{installed || !deferred ? t("update") : t("install")}</span>
    </Button>
  );
}

