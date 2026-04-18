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
        "flex flex-col gap-4 p-6 rounded-xl transition-all duration-300 glass interactive active-state cursor-default",
        variant === "success" && "border-accent/40 shadow-[0_0_20px_rgba(0,255,65,0.1)] hover:border-accent/60 hover:shadow-[0_0_30px_rgba(0,255,65,0.2)]",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold tracking-tight text-muted-foreground/80">{label}</span>
        <div
          className={cn(
            "flex items-center justify-center w-10 h-10 rounded-lg shadow-sm transition-transform duration-300 hover:scale-110",
            variant === "warning" && "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20",
            variant === "success" && "bg-accent/10 text-accent border border-accent/20 glow-sm",
            variant === "default" && "bg-muted text-muted-foreground border border-border/50"
          )}
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      </div>
      <div className="space-y-1">
        <p className={cn(
          "text-4xl font-bold tracking-tight text-foreground/90",
          variant === "success" && "text-accent drop-shadow-[0_0_8px_rgba(0,255,65,0.3)]"
        )}>
          {value}
        </p>
        {delta && (
          <p className="text-xs font-medium text-muted-foreground/70 flex items-center gap-1">
            {delta}
          </p>
        )}
      </div>
    </div>
  );
}
