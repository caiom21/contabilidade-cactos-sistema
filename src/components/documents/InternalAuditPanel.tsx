"use client";

import { useState } from "react";
import { Calculator, AlertTriangle, CheckCircle2, ClipboardList, RefreshCw, Zap, ShieldCheck } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface InternalAuditPanelProps {
  documentId: string;
  initialCalculation?: any;
  auditStatus?: string | null;
}

export function InternalAuditPanel({ documentId, initialCalculation, auditStatus }: InternalAuditPanelProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleReprocess = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/process`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Documento enviado para a fila de processamento.");
        router.refresh();
      } else {
        toast.error(data.error || "Erro ao reprocessar");
      }
    } catch (err: any) {
      toast.error("Falha ao conectar com o serviço de fila.");
    } finally {
      setLoading(false);
    }
  };

  const calc = initialCalculation;
  const isAwaiting = auditStatus === 'awaiting_full_xml';
  const isProcessing = auditStatus === 'processando';

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold flex items-center gap-2">
          <Zap className="w-4 h-4 text-accent fill-current" /> Despachante Inteligente
        </h2>
        {calc && (
          <div className={cn(
            "text-[10px] px-2 py-0.5 rounded-full font-black border uppercase tracking-widest",
            calc.confidenceScore >= 90 ? "bg-accent/10 text-accent border-accent/30" : "bg-orange-500/10 text-orange-600 border-orange-500/30"
          )}>
            Confiança: {calc.confidenceScore}%
          </div>
        )}
      </div>

      {isAwaiting && (
        <div className="p-4 rounded-xl bg-orange-500/5 border border-orange-500/20 space-y-3">
          <div className="flex items-center gap-3 text-orange-500">
            <RefreshCw className="w-5 h-5 animate-spin" />
            <span className="text-sm font-bold">Aguardando XML Completo</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            O sistema já manifestou esta nota na SEFAZ. O download do XML completo ocorrerá automaticamente assim que liberado pelo governo.
          </p>
        </div>
      )}

      {isProcessing && (
        <div className="p-4 rounded-xl bg-accent/5 border border-accent/20 flex items-center gap-3 text-accent">
          <RefreshCw className="w-5 h-5 animate-spin" />
          <span className="text-sm font-bold">Processando na fila...</span>
        </div>
      )}
      
      {!calc && !isAwaiting && !isProcessing && (
        <div className="text-center py-4 space-y-3">
          <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mx-auto">
            <ClipboardList className="w-6 h-6 text-muted-foreground/30" />
          </div>
          <p className="text-xs text-muted-foreground">Nenhum cálculo automático realizado ainda.</p>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleReprocess} 
            disabled={loading}
            className="w-full rounded-xl text-[10px] font-black uppercase tracking-widest"
          >
            {loading ? <RefreshCw className="w-3 h-3 animate-spin mr-2" /> : <Calculator className="w-3 h-3 mr-2" />}
            Disparar Despachante
          </Button>
        </div>
      )}

      {calc && (
        <div className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
          <div className={cn(
            "flex items-center gap-3 p-3 rounded-lg border",
            !calc.reviewRequired 
              ? "bg-emerald-500/5 text-emerald-500 border-emerald-500/30" 
              : "bg-red-500/5 text-red-500 border-red-500/30"
          )}>
            {!calc.reviewRequired ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            <div className="text-xs">
              <span className="font-bold">{!calc.reviewRequired ? "Cálculo Aprovado" : "Revisão Necessária"}</span>
              <p className="opacity-80">{calc.scenarioType} — v{calc.calculatedByVer}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-background/50 border">
              <Label className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">Calculado</Label>
              <p className="text-lg font-black mt-1">
                {formatMoney(Number(calc.icmsCalculado) / 100)}
              </p>
            </div>
            
            <div className="p-3 rounded-lg bg-accent/5 border border-accent/20">
              <Label className="text-[10px] uppercase text-accent font-black tracking-widest">Cenário</Label>
              <p className="text-xs font-bold mt-1 text-accent uppercase">
                {calc.scenarioType.replace('_', ' ')}
              </p>
              <p className="text-[9px] text-muted-foreground mt-0.5">Alíq: {Number(calc.aliquotaInterna)/100}%</p>
            </div>
          </div>

          {calc.reviewReason && (
            <div className="p-3 bg-red-500/5 text-red-600 text-[11px] rounded-lg border border-red-500/10 italic">
              <span className="font-bold not-italic">Motivo:</span> {calc.reviewReason}
            </div>
          )}

          <div className="pt-2 border-t border-border/40 flex justify-between gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleReprocess}
              disabled={loading}
              className="h-9 px-3 rounded-xl text-[9px] font-black uppercase tracking-widest text-muted-foreground hover:text-accent"
            >
              <RefreshCw className={cn("w-3 h-3 mr-1.5", loading && "animate-spin")} />
              Reprocessar
            </Button>
            
            {calc.reviewRequired && (
              <Button 
                size="sm" 
                className="h-9 px-4 rounded-xl text-[9px] font-black uppercase tracking-widest bg-accent text-accent-foreground"
              >
                Ajustar Manualmente
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
