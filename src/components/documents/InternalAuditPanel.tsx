"use client";

import { useState } from "react";
import { Calculator, AlertTriangle, CheckCircle2, ClipboardList } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";

interface InternalAuditPanelProps {
  documentId: string;
  initialUf?: string;
}

export function InternalAuditPanel({ documentId, initialUf = "PE" }: InternalAuditPanelProps) {
  const [selectedUf, setSelectedUf] = useState(initialUf);
  const [loading, setLoading] = useState(false);
  const [auditData, setAuditData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const UF_LIST = [
    { value: "PE", label: "Pernambuco (PE) - 20.5%" },
    { value: "SP", label: "São Paulo (SP) - 18%" },
    { value: "RJ", label: "Rio de Janeiro (RJ) - 18%" },
    { value: "MG", label: "Minas Gerais (MG) - 18%" },
    { value: "CE", label: "Ceará (CE) - 18%" },
    { value: "BA", label: "Bahia (BA) - 18%" },
    { value: "SC", label: "Santa Catarina (SC) - 18%" },
    { value: "RS", label: "Rio Grande do Sul (RS) - 18%" },
    { value: "PR", label: "Paraná (PR) - 18%" },
  ];

  const handleAudit = async (uf: string) => {
    setSelectedUf(uf);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}/audit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uf }),
      });
      const data = await res.json();
      if (res.ok) {
        setAuditData(data);
      } else {
        setError(data.error || "Erro ao calcular auditoria");
      }
    } catch (err: any) {
      setError("Falha de conexão com o motor de cálculo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold flex items-center gap-2">
          <Calculator className="w-4 h-4 text-accent" /> Auditoria Fiscal Externa (TaaS)
        </h2>
        {auditData?.source && (
          <span className={cn(
            "text-[10px] px-2 py-0.5 rounded-full font-semibold border",
            auditData.source === 'INTERNAL_ENGINE' ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/30" : "bg-blue-500/10 text-blue-500 border-blue-500/30"
          )}>
            {auditData.source === 'INTERNAL_ENGINE' ? 'FALLBACK V7.0' : 'FONTE: SYSTAX'}
          </span>
        )}
      </div>
      
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Selecionar Estado (UF) de Destino</Label>
        <select
          value={selectedUf}
          onChange={(e) => handleAudit(e.target.value)}
          className="w-full flex h-10 items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:ring-1 focus:ring-accent outline-none"
        >
          <option value="" disabled>Selecione uma UF...</option>
          {UF_LIST.map((uf) => (
            <option key={uf.value} value={uf.value}>{uf.label}</option>
          ))}
        </select>
        <p className="text-[10px] text-muted-foreground mt-1">
          Ao selecionar, o motor recalculará os impostos automaticamente.
        </p>
      </div>

      {loading && (
        <div className="flex justify-center p-4">
          <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {error && (
        <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-lg border border-destructive/20">
          {error}
        </div>
      )}

      {!loading && auditData && (
        <div className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
          {auditData.needsContestation ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-orange-100 text-orange-700 border border-orange-200 dark:bg-orange-500/10 dark:text-orange-500 dark:border-orange-500/30">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div className="text-sm">
                  <span className="font-bold">Divergência superior a R$ 100,00 detectada.</span><br/>
                  Recomendamos pedir contestação para este documento.
                </div>
              </div>
              <Button asChild className="w-full bg-orange-500 hover:bg-orange-600 text-white border-none shadow-lg shadow-orange-500/20">
                <Link href="/contestacoes">
                  <ClipboardList className="w-4 h-4 mr-2" /> Pedir Contestação
                </Link>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-green-500/10 text-green-500 border border-green-500/30">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div className="text-sm">
                <span className="font-bold">Valores OK.</span> Nenhuma divergência significativa detectada.
              </div>
            </div>
          )}

          {auditData.source === 'INTERNAL_ENGINE' && (
            <div className="p-3 bg-yellow-500/10 text-yellow-700 dark:text-yellow-500 text-xs rounded-lg border border-yellow-500/30">
              <span className="font-bold">Aviso de Contingência:</span> O serviço principal (Systax) está indisponível. Os cálculos foram realizados utilizando o Motor Interno Cactos (v7.0) com base em tabelas parametrizadas localmente.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-background/50 border">
              <Label className="text-[10px] uppercase text-muted-foreground">Valor Cobrado (XML)</Label>
              <p className="text-lg font-bold mt-1">
                {formatMoney(Number(auditData.icmsXml || auditData.icmsDestacado) / 100)}
              </p>
            </div>
            
            <div className={cn(
              "p-3 rounded-lg border",
              auditData.needsContestation ? "bg-orange-500/5 border-orange-500/20" : "bg-accent/5 border-accent/20"
            )}>
              <Label className={cn(
                "text-[10px] uppercase font-bold",
                auditData.needsContestation ? "text-orange-500" : "text-accent"
              )}>Valor Calculado</Label>
              <p className={cn(
                "text-lg font-bold mt-1",
                auditData.needsContestation ? "text-orange-500" : "text-accent"
              )}>
                {formatMoney(Number(auditData.icmsCalculado) / 100)}
              </p>
            </div>
          </div>

          <div className="flex justify-between items-center px-1">
            <span className="text-xs text-muted-foreground">Diferença Encontrada:</span>
            <span className="text-sm font-bold">
              {formatMoney(Number(auditData.divergenciaCentavos) / 100)}
            </span>
          </div>

          {auditData.fundamentoLegal && (
            <div className="mt-3 p-3 bg-muted/30 rounded-lg text-xs text-muted-foreground border border-border/50">
              <span className="font-bold block mb-1">Fundamento Legal (Systax):</span>
              {auditData.fundamentoLegal}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
