import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface KPICardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  delta?: string;
  variant?: "default" | "warning" | "success";
  className?: string;
}

export function KPICard({
  label,
  value,
  icon: Icon,
  delta,
  variant = "default",
  className,
}: KPICardProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-2xl border border-border/50 bg-card/70 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-md sm:p-5",
        variant === "success" &&
          "border-accent/40 shadow-[0_0_20px_rgba(0,255,65,0.1)] hover:border-accent/60 hover:shadow-[0_0_30px_rgba(0,255,65,0.2)]",
        className
      )}
    >
      <div className="flex min-w-0 items-center justify-between gap-3">
        <span className="min-w-0 text-sm font-semibold tracking-tight text-muted-foreground/80">
          {label}
        </span>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-300 group-hover/card:scale-105",
            variant === "warning" &&
              "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20",
            variant === "success" &&
              "bg-accent/10 text-accent border border-accent/20 glow-sm",
            variant === "default" &&
              "bg-muted text-muted-foreground border border-border/50"
          )}
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      </div>
      <div className="space-y-1">
        <p
          className={cn(
            "text-3xl font-bold tracking-tight tabular-nums text-foreground/90 sm:text-4xl",
            variant === "success" &&
              "text-accent drop-shadow-[0_0_8px_rgba(0,255,65,0.3)]"
          )}
        >
          {value}
        </p>
        {delta && (
          <p className="min-h-4 text-xs font-medium text-muted-foreground/70">
            {delta}
          </p>
        )}
      </div>
    </div>
  );
}
