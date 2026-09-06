import logoUrl from "@/assets/logo.webp";
import { cn } from "@/lib/utils";

export const LOGO_URL = logoUrl;

export function Logo({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <img
      src={logoUrl}
      alt="Loyal GeoGround"
      width={size}
      height={size}
      className={cn("object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function LogoMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn("grid place-items-center rounded-xl bg-white shadow-soft ring-1 ring-primary/15", className)}
      style={{ width: size, height: size }}
    >
      <Logo size={Math.round(size * 0.82)} />
    </span>
  );
}
