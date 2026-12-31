/**
 * @since v4.1 — ConferenceReportStatus Overlay Component
 * Premium non-blocking toast overlay showing progress, failure logs, and download links
 * for active conference report operations.
 *
 * Designed with dynamic gradients, HSL harmonious colors, dark-glassmorphism,
 * and responsive enter/exit micro-animations.
 * Language: English.
 */

import { memo } from "react";
import { Loader2, CheckCircle2, AlertTriangle, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ConferenceReportStatusProps {
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "IDLE";
  pdfUrl: string | null;
  errorMessage: string | null;
  totalXmls: number;
  onClose: () => void;
}

export const ConferenceReportStatus = memo(({
  status,
  pdfUrl,
  errorMessage,
  totalXmls,
  onClose,
}: ConferenceReportStatusProps) => {
  if (status === "IDLE") return null;

  const isWorking = status === "PENDING" || status === "PROCESSING";
  const isSuccess = status === "COMPLETED";
  const isFailure = status === "FAILED";

  return (
    <div className="fixed bottom-32 left-3 right-3 z-50 w-auto max-w-sm animate-in slide-in-from-bottom-5 fade-in duration-500 sm:bottom-6 sm:left-auto sm:right-6">
      <Card className={cn(
        "relative overflow-hidden p-5 shadow-2xl backdrop-blur-3xl border transition-all duration-300 rounded-[1.5rem]",
        isWorking && "bg-slate-950/90 border-accent/30 shadow-accent/10",
        isSuccess && "bg-emerald-950/90 border-emerald-500/30 shadow-emerald-500/10",
        isFailure && "bg-rose-950/90 border-rose-500/30 shadow-rose-500/10"
      )}>
        {/* Glow effect */}
        <div className={cn(
          "absolute -top-10 -right-10 w-24 h-24 rounded-full blur-3xl opacity-20 pointer-events-none",
          isWorking && "bg-accent",
          isSuccess && "bg-emerald-400",
          isFailure && "bg-rose-400"
        )} />

        {/* Close Button */}
        {!isWorking && (
          <button 
            onClick={onClose}
            aria-label="Fechar status do relatório"
            className="absolute top-4 right-4 p-1 rounded-full text-muted-foreground/50 hover:bg-white/10 hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="flex gap-4">
          {/* Icon Section */}
          <div className={cn(
            "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg",
            isWorking && "bg-accent/10 text-accent shadow-accent/5",
            isSuccess && "bg-emerald-500/10 text-emerald-400 shadow-emerald-500/5",
            isFailure && "bg-rose-500/10 text-rose-400 shadow-rose-500/5"
          )}>
            {isWorking && <Loader2 className="w-6 h-6 animate-spin" />}
            {isSuccess && <CheckCircle2 className="w-6 h-6 animate-bounce" />}
            {isFailure && <AlertTriangle className="w-6 h-6 animate-pulse" />}
          </div>

          {/* Details Section */}
          <div className="flex-1 space-y-1">
            <h4 className="text-sm font-black uppercase tracking-wider text-foreground">
              {isWorking && "Compilando Relatório"}
              {isSuccess && "Relatório Concluído"}
              {isFailure && "Falha na Geração"}
            </h4>
            
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isWorking && `Consolidando blocos tributários para ${totalXmls} XML${totalXmls > 1 ? "s" : ""}...`}
              {isSuccess && `O relatório consolidado de conferência fiscal com ${totalXmls} XML${totalXmls > 1 ? "s" : ""} está pronto!`}
              {isFailure && (errorMessage || "Ocorreu um erro inesperado no processador tributário.")}
            </p>

            {/* Dynamic Interactive Action Buttons */}
            {isSuccess && pdfUrl && (
              <div className="pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = pdfUrl;
                    a.target = "_blank";
                    a.download = `relatorio-conferencia.pdf`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                  }}
                  className="h-9 px-4 rounded-xl border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar Relatório
                </Button>
              </div>
            )}

            {isWorking && (
              <div className="pt-2 flex items-center gap-2">
                <span className="text-[9px] font-black uppercase tracking-widest text-accent animate-pulse">
                  {status === "PENDING" ? "Enfileirando fila assíncrona..." : "Processando em lote..."}
                </span>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
});

ConferenceReportStatus.displayName = "ConferenceReportStatus";
