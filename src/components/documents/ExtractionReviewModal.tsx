"use client";

import { Check, X, FileSearch, AlertCircle, Info, Calculator, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";

interface ExtractedData {
  type: "NFe" | "NFSe";
  accessKey: string;
  emitente: { cnpj: string; nome: string };
  destinatario: { cnpj: string; nome: string };
  financials: {
    totalValue: number;
    icmsValue: number;
    ipiValue: number;
    issValue: number;
  };
  items_count: number;
}

interface ExtractionReviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: ExtractedData | null;
  onConfirm: () => void;
  status: "OK" | "METADATA_MISMATCH" | "DUPLICATE";
  expectedCnpj?: string;
  calculationPreview?: {
    calculatedTax: number;
    ruleName: string;
  } | null;
}

export function ExtractionReviewModal({ 
  open, 
  onOpenChange, 
  data, 
  onConfirm, 
  status, 
  expectedCnpj,
  calculationPreview
}: ExtractionReviewModalProps) {
  if (!data) return null;

  const isMismatch = status === "METADATA_MISMATCH";
  const isDuplicate = status === "DUPLICATE";
  const isBlocked = isMismatch || isDuplicate;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl border-accent/20 bg-[#1A1A1A] p-0 overflow-hidden neon-border">
        <DialogHeader className="p-6 pb-0">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-accent/10">
              <FileSearch className="w-5 h-5 text-accent" />
            </div>
            <DialogTitle className="text-xl font-bold tracking-tight">Revisão de Automação Fiscal</DialogTitle>
          </div>
          <p className="text-sm text-muted-foreground">
            Dados extraídos via XMLParser Engine v6.0. Verifique as informações antes de prosseguir.
          </p>
        </DialogHeader>

        <div className="p-6 space-y-6">
          {/* Status/Banner - Dinâmico para Divergência */}
          {isMismatch ? (
            <div className="flex items-center justify-between p-4 rounded-lg bg-destructive/10 border border-destructive/30 animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-destructive" />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-destructive uppercase tracking-wider">Erro de Conformidade: CNPJ Divergente</p>
                  <p className="text-[11px] text-destructive/80">O destinatário desta nota ({data.destinatario.cnpj}) não coincide com o cliente selecionado ({expectedCnpj}).</p>
                </div>
              </div>
              <Badge variant="outline" className="bg-destructive/20 text-destructive border-destructive/40">BLOQUEADO</Badge>
            </div>
          ) : isDuplicate ? (
            <div className="flex items-center justify-between p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/30 animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-yellow-500" />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-yellow-500 uppercase tracking-wider">Documento Duplicado</p>
                  <p className="text-[11px] text-yellow-500/80">Esta chave de acesso já existe no sistema.</p>
                </div>
              </div>
              <Badge variant="outline" className="bg-yellow-500/20 text-yellow-500 border-yellow-500/40">DUPLICADO</Badge>
            </div>
          ) : (
            <div className="flex items-center justify-between p-3 rounded-lg bg-accent/5 border border-accent/20">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-accent/10 text-accent border-accent/30">
                  {data.type === "NFe" ? "NFe DETECTADA" : "NFSe DETECTADA"}
                </Badge>
                <span className="text-xs font-mono text-muted-foreground">{data.accessKey}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-accent">
                <Check className="w-3.5 h-3.5" />
                Conformidade Fiscal OK
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-8">
            {/* Col 1: XML Source */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Fonte: XML Original</h4>
              
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground uppercase">Emitente</Label>
                  <p className="text-sm font-medium truncate">{data.emitente.nome}</p>
                  <p className="text-xs font-mono text-muted-foreground">{data.emitente.cnpj}</p>
                </div>

                <div className={cn(
                  "space-y-2 p-2 rounded-lg border",
                  isMismatch ? "bg-destructive/5 border-destructive/20" : "bg-background/40 border-border"
                )}>
                  <Label className={cn("text-[10px] uppercase", isMismatch ? "text-destructive" : "text-muted-foreground")}>
                    Destinatário no XML
                  </Label>
                  <p className="text-sm font-medium truncate">{data.destinatario.nome}</p>
                  <p className={cn("text-xs font-mono", isMismatch ? "text-destructive font-bold" : "text-muted-foreground")}>
                    {data.destinatario.cnpj}
                  </p>
                </div>

                <div className="pt-2">
                  <div className="flex justify-between items-center text-xs py-1">
                    <span className="text-muted-foreground">Itens extraídos:</span>
                    <span className="font-bold text-accent">{data.items_count}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Col 2: Result Calculation */}
            <div className={cn(
              "space-y-4 p-4 rounded-xl border transition-colors",
              isBlocked ? "bg-muted/10 border-destructive/20 grayscale-[0.5]" : "bg-muted/30 border-border/50"
            )}>
              <h4 className="text-xs font-bold uppercase tracking-widest text-accent flex items-center gap-2">
                <Calculator className="w-3 h-3" />
                {isBlocked ? "Processamento Bloqueado" : "Auto-Draft Gerado"}
              </h4>

              <div className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground uppercase">Valor Base (Total)</Label>
                  <p className={cn("text-2xl font-bold", isBlocked ? "text-muted-foreground" : "text-foreground")}>
                    {formatMoney(data.financials.totalValue)}
                  </p>
                </div>

                {calculationPreview && !isBlocked && (
                  <div className="p-3 rounded-lg bg-accent/10 border border-accent/20 animate-in zoom-in-95 duration-300">
                    <Label className="text-[9px] text-accent font-bold uppercase tracking-wider">{calculationPreview.ruleName}</Label>
                    <p className="text-xl font-bold text-accent">{formatMoney(calculationPreview.calculatedTax)}</p>
                    <p className="text-[9px] text-muted-foreground mt-1">Estimativa baseada em guia tributária detectada.</p>
                  </div>
                )}

                <div className={cn(
                  "flex items-start gap-2 p-2 rounded-lg text-[10px] border",
                  isBlocked ? "bg-destructive/5 border-destructive/10 text-destructive" : "bg-yellow-500/5 border-yellow-500/20 text-yellow-500"
                )}>
                  {isBlocked ? <AlertCircle className="w-3 h-3 mt-0.5 shrink-0" /> : <Info className="w-3 h-3 mt-0.5 shrink-0" />}
                  <span>{isBlocked ? "Corrija o arquivo ou selecione o cliente correto antes de confirmar." : "A guia de imposto será calculada automaticamente após a confirmação."}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="bg-muted/30 p-4 border-t border-border">
          <div className="flex justify-between items-center w-full">
            <p className="text-[10px] text-muted-foreground max-w-[200px]">
              {isBlocked ? "Processamento interrompido devido à falha de segurança." : "Ao confirmar, os metadados serão vinculados e a rotina fiscal iniciada."}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-muted-foreground">
                <X className="w-4 h-4 mr-2" />
                {isBlocked ? "Fechar" : "Descartar"}
              </Button>
              <Button 
                onClick={onConfirm} 
                className={cn(
                  "bg-accent text-[#1A1A1A] hover:bg-accent-dim",
                  isBlocked && "opacity-50 cursor-not-allowed bg-muted text-muted-foreground hover:bg-muted"
                )}
                disabled={isBlocked}
              >
                <Check className="w-4 h-4 mr-2" />
                Confirmar Extração
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
