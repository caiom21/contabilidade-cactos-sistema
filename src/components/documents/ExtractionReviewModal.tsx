"use client";

import { Check, X, FileSearch, AlertCircle, Info, Calculator, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ContestationDraftModal } from "./ContestationDraftModal";
import { AdaptiveText } from "@/components/ui/AdaptiveText";

export interface ExtractedData {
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
  // Audit Props
  auditData?: {
    status: 'pending' | 'running' | 'ok' | 'divergent' | 'error' | 'scrape_failed';
    icmsCalculado: number;
    divergencia: number;
    needsContestation: boolean;
    econetData?: {
      ncm: string;
      uf: string;
      fundamentoLegal?: string;
    };
    draftText?: string;
  };
  onStartAudit?: (uf: string) => void;
}

export function ExtractionReviewModal({ 
  open, 
  onOpenChange, 
  data, 
  onConfirm, 
  status, 
  expectedCnpj,
  calculationPreview,
  auditData,
  onStartAudit
}: ExtractionReviewModalProps) {
  const [activeTab, setActiveTab] = useState<"dados" | "auditoria">("dados");
  const [selectedUf, setSelectedUf] = useState("PE");
  const [showContestation, setShowContestation] = useState(false);

  if (!data) return null;

  const isMismatch = status === "METADATA_MISMATCH";
  const isDuplicate = status === "DUPLICATE";
  const isBlocked = isMismatch || isDuplicate;

  const handleStartAudit = () => {
    if (onStartAudit) {
      onStartAudit(selectedUf);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl border-accent/20 bg-[#1A1A1A] p-0 overflow-hidden neon-border">
          <DialogHeader className="p-6 pb-0">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-accent/10">
                <FileSearch className="w-5 h-5 text-accent" />
              </div>
              <DialogTitle className="text-xl font-bold tracking-tight">Revisão de Automação Fiscal</DialogTitle>
            </div>
            
            <div className="flex space-x-4 border-b border-border mt-4">
              <button 
                onClick={() => setActiveTab("dados")}
                className={cn("pb-2 text-sm font-medium transition-colors border-b-2", activeTab === "dados" ? "border-accent text-accent" : "border-transparent text-muted-foreground")}
              >
                Dados da NF
              </button>
              <button 
                onClick={() => setActiveTab("auditoria")}
                className={cn("pb-2 text-sm font-medium transition-colors border-b-2", activeTab === "auditoria" ? "border-accent text-accent" : "border-transparent text-muted-foreground")}
              >
                Auditoria
              </button>
            </div>
          </DialogHeader>

          {activeTab === "dados" ? (
            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto scrollbar-thin scrollbar-thumb-accent/20 scrollbar-track-transparent">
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
                    <AdaptiveText
                      text={data.accessKey}
                      variant="middle"
                      tailChars={16}
                      className="bg-transparent border-none p-0 text-xs text-muted-foreground w-48"
                    />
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
          ) : (
            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto scrollbar-thin scrollbar-thumb-accent/20 scrollbar-track-transparent">
              <div className="flex items-end gap-4 mb-4">
                <div className="space-y-2 flex-1">
                  <Label>UF de Referência</Label>
                  <select 
                    value={selectedUf} 
                    onChange={(e) => setSelectedUf(e.target.value)}
                    className="w-full flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                  >
                    <option value="PE">Pernambuco (PE)</option>
                    <option value="SP">São Paulo (SP)</option>
                    <option value="RJ">Rio de Janeiro (RJ)</option>
                  </select>
                </div>
                <Button onClick={handleStartAudit} disabled={!data || isBlocked} className="bg-accent text-[#1A1A1A] hover:bg-accent-dim">
                  <Calculator className="w-4 h-4 mr-2" /> Recalcular Auditoria
                </Button>
              </div>

              {auditData ? (
                <div className="space-y-4">
                  {auditData.status === 'running' && (
                    <div className="flex items-center gap-2 text-muted-foreground p-4 bg-muted/20 rounded-lg">
                      <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                      Auditoria em andamento...
                    </div>
                  )}

                  {auditData.status === 'divergent' && (
                    <div className="p-4 bg-orange-500/10 border border-orange-500/30 rounded-lg">
                      <div className="flex items-center gap-2 text-orange-500 font-bold mb-2">
                        <AlertTriangle className="w-4 h-4" /> DIVERGÊNCIA IDENTIFICADA
                      </div>
                      <p className="text-sm text-orange-500/80 mb-4">
                        O valor calculado difere em {formatMoney(auditData.divergencia / 100)} do valor na NF. Recomendamos iniciar contestação.
                      </p>
                      <Button onClick={() => setShowContestation(true)} variant="outline" className="border-orange-500 text-orange-500">
                        Ver Rascunho
                      </Button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-background/50 border rounded-lg">
                      <Label className="text-[10px] text-muted-foreground uppercase">Valor NF (XML Original)</Label>
                      <p className="text-xl font-bold mt-1">{formatMoney(data.financials.icmsValue)}</p>
                    </div>
                    <div className="p-4 bg-accent/5 border border-accent/20 rounded-lg">
                      <Label className="text-[10px] text-accent uppercase font-bold tracking-wider">Cálculo Cactos</Label>
                      <p className="text-xl font-bold text-accent mt-1">{formatMoney(auditData.icmsCalculado / 100)}</p>
                    </div>
                  </div>

                  {auditData.econetData && (
                    <div className="p-3 bg-muted/10 rounded-lg text-xs text-muted-foreground">
                      Fonte: Econet · NCM {auditData.econetData.ncm} · {auditData.econetData.uf} <br />
                      Fundamento: {auditData.econetData.fundamentoLegal}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center p-8 text-muted-foreground bg-muted/10 rounded-lg border border-dashed border-border/50">
                  <p>Inicie a auditoria para comparar os valores do XML com a legislação vigente via Econet.</p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="bg-muted/30 p-4 border-t border-border">
            <div className="flex justify-between items-center w-full">
              <p className="text-[10px] text-muted-foreground max-w-[200px]">
                {activeTab === "dados" ? 
                  (isBlocked ? "Processamento interrompido devido à falha de segurança." : "Ao confirmar, os metadados serão vinculados.") 
                  : "Revise a auditoria fiscal."}
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-muted-foreground">
                  <X className="w-4 h-4 mr-2" />
                  {isBlocked ? "Fechar" : "Descartar"}
                </Button>
                {activeTab === "dados" ? (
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
                ) : (
                  <Button 
                    onClick={() => setShowContestation(true)} 
                    className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
                    disabled={!auditData?.needsContestation}
                  >
                    Iniciar Contestação
                  </Button>
                )}
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rascunho Modal */}
      {showContestation && auditData?.draftText && (
        <ContestationDraftModal 
          open={showContestation} 
          onOpenChange={setShowContestation} 
          draftText={auditData.draftText}
          onSend={(text) => {
            console.log("Enviando...", text);
            // Integração com envio de email/pdf
          }}
        />
      )}
    </>
  );
}
