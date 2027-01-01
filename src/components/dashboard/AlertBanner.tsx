import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface AlertBannerProps {
  count: number;
}

export function AlertBanner({ count }: AlertBannerProps) {
  if (count === 0) return null;

  return (
    <div
      className="flex flex-col gap-3 rounded-xl border border-yellow-500/30 bg-yellow-500/5 px-4 py-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-500 sm:flex-row sm:items-center sm:justify-between sm:px-5"
      role="alert"
      aria-live="polite"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-yellow-500/10 shrink-0">
          <AlertTriangle
            className="w-5 h-5 text-yellow-500"
            aria-hidden="true"
          />
        </div>
        <span className="min-w-0 text-sm font-semibold tracking-tight text-foreground/90">
          {count === 1
            ? "1 documento vence em menos de 7 dias"
            : `${count} documentos vencem em menos de 7 dias`}
        </span>
      </div>
      <Button
        variant="outline"
        size="sm"
        render={<Link href="/documentos?status=PENDENTE" />}
        className="h-9 shrink-0 border-yellow-500/20 text-yellow-600 dark:text-yellow-500 hover:bg-yellow-500/10 hover:border-yellow-500/50 transition-all font-medium"
      >
        Ver documentos
      </Button>
    </div>
  );
}
