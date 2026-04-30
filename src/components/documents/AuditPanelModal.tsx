import { Check, X, FileText, AlertTriangle, Calculator, FileSearch, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";

interface AuditPanelModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: 'pending' | 'running' | 'ok' | 'divergent' | 'error' | 'scrape_failed';
  icmsXml: number;
  icmsCalculado: number;
  divergencia: number;
  needsContestation: boolean;
  selectedUf: string;
  econetData?: {
    ncm: string;
    uf: string;
    fundamentoLegal?: string;
  };
  onStartContestation: () => void;
  onAcceptXml: () => void;
}

export function AuditPanelModal({
  open,
  onOpenChange,
  status,
  icmsXml,
  icmsCalculado,
  divergencia,
  needsContestation,
  selectedUf,
  econetData,
  onStartContestation,
  onAcceptXml
}: AuditPanelModalProps) {
  
  const isRunning = status === 'pending' || status === 'running';
  const isOk = status === 'ok';
  const isDivergent = status === 'divergent';
  const isCritical = isDivergent && divergencia > 50000; // R$ 500 em centavos

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl border-accent/20 bg-[#1A1A1A] p-0 overflow-hidden neon-border">
        <DialogHeader className="p-6 pb-0">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-accent/10">
              <FileSearch className="w-5 h-5 text-accent" />
            </div>
            <DialogTitle className="text-xl font-bold tracking-tight">Auditoria de ICMS</DialogTitle>
          </div>
          <p className="text-sm text-muted-foreground">
            Validação cruzada de alíquotas com base no portal Econet.
          </p>
        </DialogHeader>

        <div className="p-6 space-y-6">
          {isRunning && (
            <div className="flex items-center justify-center p-8 rounded-lg bg-muted/10 border border-muted/20">
              <div className="space-y-4 text-center">
                <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-sm text-muted-foreground animate-pulse">Verificando alíquotas no Econet...</p>
              </div>
            </div>
          )}

          {!isRunning && (
            <>
              {isOk && (
                <div className="flex items-center justify-between p-4 rounded-lg bg-green-500/10 border border-green-500/30">
                  <div className="flex items-center gap-3">
                    <Check className="w-5 h-5 text-green-500" />
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-green-500 uppercase tracking-wider">Valores Conferidos</p>
                      <p className="text-[11px] text-green-500/80">Nenhuma divergência identificada acima do limiar.</p>
                    </div>
                  </div>
                </div>
              )}

              {isDivergent && (
                <div className={cn(
                  "flex items-center justify-between p-4 rounded-lg border",
                  isCritical ? "bg-destructive/10 border-destructive/30" : "bg-orange-500/10 border-orange-500/30"
                )}>
                  <div className="flex items-center gap-3">
                    <AlertTriangle className={cn("w-5 h-5", isCritical ? "text-destructive" : "text-orange-500")} />
                    <div className="space-y-0.5">
                      <p className={cn("text-xs font-bold uppercase tracking-wider", isCritical ? "text-destructive" : "text-orange-500")}>
                        Divergência Identificada
                      </p>
                      <p className={cn("text-[11px]", isCritical ? "text-destructive/80" : "text-orange-500/80")}>
                        O valor calculado difere em {formatMoney(divergencia / 100)} do valor na NF. Recomendamos contestação.
                      </p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className={cn("border bg-transparent", isCritical ? "border-destructive text-destructive" : "border-orange-500 text-orange-500")} onClick={onStartContestation}>
                    Ver Rascunho
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 items-stretch mt-4">
                <div className="p-4 rounded-xl bg-background/50 border border-border">
                  <Label className="text-[10px] text-muted-foreground uppercase">Valor na NF (XML Original)</Label>
                  <p className="text-2xl font-bold mt-2">{formatMoney(icmsXml / 100)}</p>
                </div>

                <div className="p-4 rounded-xl bg-accent/5 border border-accent/20">
                  <Label className="text-[10px] text-accent font-bold uppercase tracking-wider flex items-center gap-2">
                    <Calculator className="w-3 h-3" /> Cálculo Cactos (Base: Econet)
                  </Label>
                  <p className="text-2xl font-bold text-accent mt-2">{formatMoney(icmsCalculado / 100)}</p>
                </div>
              </div>

              {econetData && (
                <div className="p-4 rounded-lg bg-muted/20 border border-muted/30 space-y-2 mt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Fonte: Econet</span>
                    <Badge variant="outline" className="text-xs">NCM {econetData.ncm}</Badge>
                    <Badge variant="outline" className="text-xs">UF {econetData.uf}</Badge>
                  </div>
                  {econetData.fundamentoLegal && (
                    <div className="pt-2 border-t border-border/50">
                      <p className="text-[11px] text-muted-foreground">Fundamento: {econetData.fundamentoLegal}</p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="bg-muted/30 p-4 border-t border-border">
          <div className="flex justify-between items-center w-full">
            <p className="text-[10px] text-muted-foreground">
              UF de Referência atual: {selectedUf}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onAcceptXml} className="text-muted-foreground hover:text-foreground">
                Aceitar Valor NF
              </Button>
              <Button 
                onClick={onStartContestation} 
                className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
                disabled={!needsContestation || isRunning}
              >
                <ArrowRight className="w-4 h-4 mr-2" />
                Iniciar Contestação
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
