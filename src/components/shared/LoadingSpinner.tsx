import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
  fullPage?: boolean;
}

const sizeClasses = {
  sm: "w-4 h-4",
  md: "w-6 h-6",
  lg: "w-10 h-10",
};

export function LoadingSpinner({
  size = "md",
  label = "Carregando...",
  className,
  fullPage = false,
}: LoadingSpinnerProps) {
  const spinner = (
    <div
      className={cn("flex flex-col items-center gap-2", className)}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      <Loader2 className={cn("animate-spin text-accent", sizeClasses[size])} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );

  if (fullPage) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        {spinner}
      </div>
    );
  }

  return spinner;
}
