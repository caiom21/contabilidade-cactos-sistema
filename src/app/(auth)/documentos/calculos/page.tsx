"use client";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Calculator, Play, CheckCircle2, AlertTriangle, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { formatMoney } from "@/lib/utils/money";
import { useUIStore } from "@/store/ui.store";
import { cn } from "@/lib/utils";

type DocStatus = "pending" | "processing" | "completed" | "failed";

interface DocResult {
  id: string;
  fileName: string;
  status: DocStatus;
  calculatedValue?: bigint;
  vIcms?: bigint;
  divergence?: bigint;
  error?: string;
  vIcmsSt?: bigint;
  vIpi?: bigint;
}

export default function DocumentosCalculosPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const idsParam = searchParams.get("ids");
  const { setSelectionModeActive } = useUIStore();
  
  const docIds = useMemo(() => idsParam ? idsParam.split(",") : [], [idsParam]);
  
  const [step, setStep] = useState<"config" | "execution" | "summary">("config");
  const [config, setConfig] = useState({
    regime: "SIMPLES",
    destino: "REVENDA",
    tipo: "DIFAL",
  });
  
  const [results, setResults] = useState<DocResult[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);

  // Sync selection mode off when entering this flow (it's a dedicated page)
  useEffect(() => {
    setSelectionModeActive(false);
  }, [setSelectionModeActive]);

  const { data: docsData, isLoading: isLoadingDocs } = useQuery<DocResult[]>({
    queryKey: ["batch-docs", docIds],
    queryFn: async () => {
      const promises = docIds.map(id => 
        fetch(`/api/documents/${id}`)
          .then(async r => {
            if (!r.ok) throw new Error(`Erro ao buscar documento ${id}`);
            return r.json();
          })
      );
      return Promise.all(promises);
    },
    enabled: docIds.length > 0,
  });

  useEffect(() => {
    if (docsData) {
      setResults((docsData as any[]).map(d => ({
        id: d.id,
        fileName: d.fileName,
        status: "pending",
        vIcms: d.vIcms ? BigInt(d.vIcms) : 0n,
      })));
    }
  }, [docsData]);

  async function runExecution() {
    if (results.length === 0) return;
    
    setStep("execution");
    setCurrentIndex(0);
    
    for (let i = 0; i < results.length; i++) {
      setCurrentIndex(i);
      setResults(prev => prev.map((r, idx) => idx === i ? { ...r, status: "processing" } : r));
      
      try {
        const res = await fetch(`/api/documents/${results[i].id}/audit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        });
        
        const data = await res.json();
        
        if (!res.ok) {
          throw new Error(data.error || "Erro no processamento");
        }
        
        setResults(prev => prev.map((r, idx) => idx === i ? { 
          ...r, 
          status: "completed", 
          vIcms: BigInt(data.icmsXml || 0),
          calculatedValue: BigInt(data.icmsCalculado || 0),
          divergence: BigInt(data.divergenciaCentavos || 0)
        } : r));
      } catch (err: any) {
        console.error("Audit error:", err);
        setResults(prev => prev.map((r, idx) => idx === i ? { 
          ...r, 
          status: "failed", 
          error: err.message || "Falha ao calcular" 
        } : r));
      }
      
      // Artificial delay for better UX
      await new Promise(r => setTimeout(r, 400));
    }
    
    setStep("summary");
    toast.success("Processamento em lote concluído!");
  }

  if (!idsParam || docIds.length === 0) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <AlertTriangle className="w-12 h-12 text-yellow-500 mb-4" />
          <h2 className="text-xl font-bold">Nenhum documento selecionado</h2>
          <p className="text-muted-foreground mt-2">Volte para a lista de documentos e selecione os itens que deseja calcular.</p>
          <Button variant="outline" className="mt-6" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
          </Button>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Cálculo em Lote</h1>
              <p className="text-sm text-muted-foreground">Configuração e execução de {docIds.length} documento(s)</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
             <div className={`w-3 h-3 rounded-full ${step === 'config' ? 'bg-primary' : 'bg-muted'}`} />
             <div className={`w-3 h-3 rounded-full ${step === 'execution' ? 'bg-primary' : 'bg-muted'}`} />
             <div className={`w-3 h-3 rounded-full ${step === 'summary' ? 'bg-primary' : 'bg-muted'}`} />
          </div>
        </div>

        {step === "config" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label>Regime Tributário</Label>
                <Select value={config.regime} onValueChange={(v) => setConfig(prev => ({ ...prev, regime: v as string }))}>
                  <SelectTrigger>
                    <SelectValue>
                      {(option) => {
                        if (!option) return "Selecione o regime";
                        const regimeLabels: Record<string, string> = {
                          SIMPLES: "Simples Nacional",
                          NORMAL: "Regime Normal"
                        };
                        return regimeLabels[option.value] ?? option.value;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SIMPLES">Simples Nacional</SelectItem>
                    <SelectItem value="NORMAL">Regime Normal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Destino da Mercadoria</Label>
                <Select value={config.destino} onValueChange={(v) => setConfig(prev => ({ ...prev, destino: v as string }))}>
                  <SelectTrigger>
                    <SelectValue>
                      {(option) => {
                        if (!option) return "Selecione o destino";
                        const destinoLabels: Record<string, string> = {
                          REVENDA: "Revenda / Indústria",
                          USO: "Uso / Consumo / Ativo"
                        };
                        return destinoLabels[option.value] ?? option.value;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="REVENDA">Revenda / Indústria</SelectItem>
                    <SelectItem value="USO">Uso / Consumo / Ativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tipo de Cálculo</Label>
                <Select value={config.tipo} onValueChange={(v) => setConfig(prev => ({ ...prev, tipo: v as string }))}>
                  <SelectTrigger>
                    <SelectValue>
                      {(option) => {
                        if (!option) return "Selecione o tipo";
                        const tipoLabels: Record<string, string> = {
                          DIFAL: "DIFAL (Base Dupla)",
                          ANTECIPACAO: "Antecipação Parcial",
                          ST: "Substituição Tributária"
                        };
                        return tipoLabels[option.value] ?? option.value;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DIFAL">DIFAL (Base Dupla)</SelectItem>
                    <SelectItem value="ANTECIPACAO">Antecipação Parcial</SelectItem>
                    <SelectItem value="ST">Substituição Tributária</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-xl border border-border glass p-6 overflow-hidden">
               <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                 <CheckCircle2 className="w-4 h-4 text-primary" /> Documentos Selecionados
               </h3>
               <div className="max-h-[300px] overflow-auto custom-scrollbar space-y-2">
                 {results.map(r => (
                   <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-background/50 border text-xs">
                     <span className="font-medium truncate max-w-[400px]">{r.fileName}</span>
                     <span className="text-muted-foreground uppercase">{r.id.split("-")[0]}</span>
                   </div>
                 ))}
               </div>
            </div>

            <Button onClick={runExecution} size="lg" className="w-full bg-primary text-primary-foreground glow-md">
              <Play className="w-4 h-4 mr-2 fill-current" /> Iniciar Processamento
            </Button>
          </div>
        )}

        {step === "execution" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Parâmetros (Coluna Esquerda) */}
            <div className="space-y-6">
              <div className="glass p-6 rounded-2xl border border-border/50">
                <h3 className="font-bold text-sm mb-4 flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-primary" />
                  Parâmetros do Motor
                </h3>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground">Regime Tributário</p>
                    <p className="text-sm font-medium">{config.regime === "SIMPLES" ? "Simples Nacional" : "Regime Normal"}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground">Destino</p>
                    <p className="text-sm font-medium">{config.destino === "REVENDA" ? "Revenda / Indústria" : "Uso / Consumo"}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground">Tipo de Auditoria</p>
                    <p className="text-sm font-medium">{config.tipo}</p>
                  </div>
                </div>
              </div>
              
              <Button 
                variant="outline" 
                className="w-full border-dashed"
                onClick={() => setStep("config")}
              >
                Pausar e Ajustar
              </Button>
            </div>

            {/* Execução (Coluna Direita) */}
            <div className="md:col-span-2 glass p-8 rounded-2xl border border-border/50 flex flex-col justify-between min-h-[400px]">
              <div className="space-y-6">
                <div className="flex justify-between items-end">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">Processando Lote...</h2>
                    <p className="text-sm text-muted-foreground">Documento {currentIndex + 1} de {results.length}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-3xl font-mono font-bold text-primary">
                      {Math.round(((currentIndex + 1) / results.length) * 100)}%
                    </span>
                  </div>
                </div>

                <div className="h-2.5 bg-muted/30 rounded-full overflow-hidden border border-border/10">
                  <div 
                    className="h-full bg-primary transition-all duration-500 ease-out shadow-[0_0_15px_rgba(var(--primary-rgb),0.3)]" 
                    style={{ width: `${((currentIndex + 1) / results.length) * 100}%` }}
                  />
                </div>

                <div className="space-y-2 max-h-[200px] overflow-auto custom-scrollbar pr-2">
                  {results.slice(0, currentIndex + 1).reverse().map(r => (
                    <div 
                      key={r.id} 
                      className={cn(
                        "flex items-center justify-between p-3 rounded-xl border transition-all duration-300",
                        r.status === 'processing' ? "bg-primary/5 border-primary/20 animate-pulse" : "bg-background/40 border-border/10"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {r.status === 'processing' ? (
                          <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-primary" />
                        )}
                        <span className="text-xs font-medium truncate">{r.fileName}</span>
                      </div>
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-wider ml-4 px-2 py-0.5 rounded",
                        r.status === 'completed' ? "bg-primary/10 text-primary" : "text-muted-foreground"
                      )}>
                        {r.status === 'completed' ? "Concluído" : r.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-border/20 flex gap-4">
                 <div className="flex-1 text-xs text-muted-foreground flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                    Auditor Fiscal Cactos v11.2 Ativo
                 </div>
                 <Button disabled className="bg-primary/50 cursor-not-allowed">
                    Finalizar
                 </Button>
              </div>
            </div>
          </div>
        )}

        {step === "summary" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="p-8 rounded-2xl bg-green-500/10 border border-green-500/20 text-center space-y-2">
               <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-2" />
               <h2 className="text-2xl font-bold text-green-500">Processamento Concluído</h2>
               <p className="text-muted-foreground">Todos os documentos foram auditados com a configuração aplicada.</p>
            </div>

            <div className="rounded-xl border border-border overflow-hidden bg-background/50">
               <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-sm">
                   <thead className="bg-muted/50 border-b sticky top-0 z-10">
                     <tr>
                       <th className="text-left p-4 font-bold">Documento</th>
                       <th className="text-right p-4 font-bold">Valor XML</th>
                       <th className="text-right p-4 font-bold">Valor Calculado</th>
                       <th className="text-right p-4 font-bold">Divergência</th>
                       <th className="text-center p-4 font-bold">Status</th>
                     </tr>
                   </thead>
                   <tbody>
                     {results.map(r => (
                       <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                         <td className="p-4 min-w-0 max-w-[300px]">
                            <div className="flex items-center gap-2">
                               <div className="w-2 h-8 rounded-full bg-primary/20 shrink-0" />
                               <span className="font-medium truncate" title={r.fileName}>{r.fileName}</span>
                            </div>
                         </td>
                         <td className="p-4 text-right font-mono">{formatMoney(BigInt(r.vIcms || 0n))}</td>
                         <td className="p-4 text-right font-mono text-primary font-bold">
                           {r.calculatedValue !== undefined ? formatMoney(BigInt(r.calculatedValue)) : "—"}
                         </td>
                         <td className="p-4 text-right font-mono">
                            {r.divergence !== undefined ? (
                               <span className={cn(
                                 "text-xs font-bold",
                                 r.divergence === 0n ? "text-muted-foreground" : r.divergence > 0n ? "text-destructive" : "text-blue-500"
                               )}>
                                 {r.divergence > 0n ? "+" : ""}{formatMoney(r.divergence)}
                               </span>
                            ) : "—"}
                         </td>
                         <td className="p-4">
                            <div className="flex justify-center">
                              {r.status === 'completed' ? (
                                <div className="px-2 py-0.5 rounded bg-primary/20 text-primary text-[10px] font-bold uppercase">OK</div>
                              ) : (
                                <div className="px-2 py-0.5 rounded bg-destructive/20 text-destructive text-[10px] font-bold uppercase">Erro</div>
                              )}
                            </div>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                </table>
               </div>
            </div>

            <div className="flex gap-4">
               <Button variant="outline" className="flex-1" onClick={() => router.push("/documentos")}>
                 Voltar para Documentos
               </Button>
               <Button className="flex-1 bg-primary text-primary-foreground" onClick={() => setStep("config")}>
                 Novo Processamento
               </Button>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
