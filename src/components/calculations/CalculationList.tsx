"use client";

import { FileText, CheckCircle, Clock, XCircle, Loader2, FileDown } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";
import { usePermissions } from "@/hooks/usePermissions";

interface Calculation {
  id: string;
  competencia: string;
  baseValue: string;
  calculatedTax: string;
  status: "DRAFT" | "APPROVED" | "CANCELLED";
  createdAt: string;
  client: { id: string; nomeRazaoSocial: string };
  taxRuleVersion: { id: string; ruleCode: string; name: string };
  createdBy: { id: string; name: string };
  approvedBy?: { id: string; name: string } | null;
}

const STATUS_CONFIG = {
  DRAFT: { label: "Rascunho", icon: Clock, className: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
  APPROVED: { label: "Aprovado", icon: CheckCircle, className: "bg-accent/10 text-accent border-accent/20" },
  CANCELLED: { label: "Cancelado", icon: XCircle, className: "bg-destructive/10 text-destructive border-destructive/20" },
};

interface CalculationListProps {
  clientId?: string;
}

export function CalculationList({ clientId }: CalculationListProps) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const { data, isLoading } = useQuery<{ data: Calculation[] }>({
    queryKey: ["calculations", clientId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (clientId) params.set("clientId", clientId);
      const res = await fetch(`/api/calculations?${params}`);
      if (!res.ok) throw new Error("Falha ao carregar históricos");
      return res.json();
    },
    staleTime: 2 * 60 * 1000,
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/calculations/${id}/approve`, {
        method: "POST",
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Erro ao aprovar cálculo");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Cálculo aprovado com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["calculations"] });
    },
    onError: (error: any) => {
      toast.error(error.message);
    },
  });

  async function handleDownloadCSV(calcId: string) {
    try {
      const res = await fetch(`/api/calculations/${calcId}/export/csv`, { method: "GET" });
      if (!res.ok) throw new Error("Erro ao baixar dados");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Relatorio_Cactus_${calcId.slice(0, 8)}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error("Falha no download dos dados (CSV)");
    }
  }

  const { isManager } = usePermissions();
  const canApprove = isManager;

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  const calculations = data?.data ?? [];

  if (calculations.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Nenhum cálculo encontrado"
        description="Crie o primeiro cálculo tributário usando o formulário acima."
      />
    );
  }

  return (
    <div className="space-y-3">
      {calculations.map((calc) => {
        const statusConfig = STATUS_CONFIG[calc.status];
        const StatusIcon = statusConfig.icon;
        const date = new Date(calc.competencia);

        return (
          <div
            key={calc.id}
            className={cn(
              "flex items-center gap-4 p-4 rounded-xl border transition-all duration-200 interactive",
              "glass hover:border-accent/30 hover:shadow-[0_0_15px_rgba(0,255,65,0.05)]"
            )}
          >
            <div className={cn("flex items-center justify-center w-10 h-10 rounded-lg border", statusConfig.className)}>
              <StatusIcon className="w-5 h-5" aria-hidden="true" />
            </div>

            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <p className="text-sm font-medium truncate">{calc.client.nomeRazaoSocial}</p>
              <p className="text-xs text-muted-foreground truncate">
                {calc.taxRuleVersion.name} · {date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
              </p>
            </div>

            <div className="text-right shrink-0 flex flex-col gap-0.5">
              <p className="text-sm font-bold font-mono">
                {formatMoney(BigInt(calc.calculatedTax))}
              </p>
              <p className="text-xs text-muted-foreground">
                Base: {formatMoney(BigInt(calc.baseValue))}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <Badge variant="outline" className={cn("shrink-0", statusConfig.className)}>
                {statusConfig.label}
              </Badge>
              {calc.status === "APPROVED" && calc.approvedBy && (
                <p className="text-[10px] text-muted-foreground italic">
                  Aprovado por: {calc.approvedBy.name}
                </p>
              )}
            </div>

            {calc.status === "DRAFT" && canApprove && (
              <Button
                variant="outline"
                size="sm"
                className="ml-2 border-accent/50 text-accent hover:bg-accent/10 h-8"
                onClick={() => approveMutation.mutate(calc.id)}
                disabled={approveMutation.isPending}
              >
                {approveMutation.isPending && approveMutation.variables === calc.id ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  "Aprovar"
                )}
              </Button>
            )}

            {calc.status === "APPROVED" && (
              <Button
                variant="ghost"
                size="sm"
                className="ml-2 text-accent hover:bg-accent/10 h-8 gap-1"
                onClick={() => handleDownloadCSV(calc.id)}
              >
                <FileDown className="w-4 h-4" />
                CSV
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
