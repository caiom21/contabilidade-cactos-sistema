"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText, CheckCircle, Clock, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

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
  const { data, isLoading } = useQuery<{ data: Calculation[] }>({
    queryKey: ["calculations", clientId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (clientId) params.set("clientId", clientId);
      return fetch(`/api/calculations?${params}`).then((r) => r.json());
    },
    staleTime: 2 * 60 * 1000,
  });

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

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{calc.client.nomeRazaoSocial}</p>
              <p className="text-xs text-muted-foreground">
                {calc.taxRuleVersion.name} · {date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
              </p>
            </div>

            <div className="text-right shrink-0">
              <p className="text-sm font-bold font-mono">
                R$ {Number(calc.calculatedTax).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                Base: R$ {Number(calc.baseValue).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
            </div>

            <Badge variant="outline" className={cn("shrink-0", statusConfig.className)}>
              {statusConfig.label}
            </Badge>
          </div>
        );
      })}
    </div>
  );
}
