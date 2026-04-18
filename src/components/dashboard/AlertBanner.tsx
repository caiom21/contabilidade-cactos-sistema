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
      className="flex items-center justify-between gap-4 px-5 py-3 rounded-xl glass border-yellow-500/30 shadow-[0_4px_15px_-5px_rgba(234,179,8,0.2)] animate-in fade-in slide-in-from-top-2 duration-500"
      role="alert"
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-yellow-500/10 shrink-0">
          <AlertTriangle className="w-5 h-5 text-yellow-500" aria-hidden="true" />
        </div>
        <span className="text-sm font-semibold tracking-tight text-foreground/90">
          {count === 1
            ? "1 documento vence em menos de 7 dias"
            : `${count} documentos vencem em menos de 7 dias`}
        </span>
      </div>
      <Button 
        variant="outline" 
        size="sm" 
        render={<Link href="/documentos?status=PENDENTE" />} 
        className="h-8 border-yellow-500/20 text-yellow-600 dark:text-yellow-500 hover:bg-yellow-500/10 hover:border-yellow-500/50 transition-all font-medium"
      >
        Ver documentos
      </Button>
    </div>
  );
}
