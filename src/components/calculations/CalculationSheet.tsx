"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Calculator, Check, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/utils/money";

const schema = z.object({
  clientId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Selecione um cliente"),
  taxRuleVersionId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Selecione uma regra tributária"),
  competencia: z.string().min(1, "Informe a competência"),
  baseValue: z.number().positive("Valor base deve ser positivo"),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CalculationSheetProps {
  onSuccess?: () => void;
}

export function CalculationSheet({ onSuccess }: CalculationSheetProps) {
  const queryClient = useQueryClient();
  const [result, setResult] = useState<{
    id: string;
    calculatedTax: string; // BigInt centavos vem como string do JSON
    appliedFormula: { breakdown?: Record<string, string> };
  } | null>(null);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const { data: clients, isLoading: isLoadingClients } = useQuery<{ id: string; nomeRazaoSocial: string }[]>({
    queryKey: ["clients-select"],
    queryFn: async () => {
      const res = await fetch("/api/clients");
      if (!res.ok) throw new Error("Falha ao carregar clientes");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: taxRules, isLoading: isLoadingRules } = useQuery<{ id: string; ruleCode: string; name: string }[]>({
    queryKey: ["tax-rules"],
    queryFn: async () => {
      const res = await fetch("/api/tax-rules");
      if (!res.ok) throw new Error("Falha ao carregar regras");
      return res.json();
    },
    staleTime: 10 * 60 * 1000,
  });

  const selectedClientId = watch("clientId");

  const { data: leadData } = useQuery<{ isLead: boolean }>({
    queryKey: ["is-lead", selectedClientId],
    queryFn: () => fetch(`/api/rbac/check-lead?clientId=${selectedClientId}`).then((r) => r.json()),
    enabled: !!selectedClientId,
    staleTime: 5 * 60 * 1000,
  });

  const canApprove = leadData?.isLead ?? false;

  const createMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const res = await fetch("/api/calculations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          competencia: new Date(values.competencia + "-01"),
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao criar cálculo");
      }
      return res.json();
    },
    onSuccess: (data) => {
      setResult(data);
      toast.success("Cálculo realizado com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["calculations"] });
      onSuccess?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const approveMutation = useMutation({
    mutationFn: async (calcId: string) => {
      const res = await fetch(`/api/calculations/${calcId}/approve`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao aprovar");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Cálculo aprovado!");
      queryClient.invalidateQueries({ queryKey: ["calculations"] });
      setResult(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const breakdown = result?.appliedFormula?.breakdown;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="calc-client">Cliente *</Label>
            <Select onValueChange={(v: string | null) => v && setValue("clientId", v)}>
              <SelectTrigger id="calc-client" className="mt-1.5">
                <SelectValue placeholder="Selecionar cliente">
                  {(option) => {
                    if (!option) return "Selecionar cliente";
                    const client = clients?.find((c) => c.id === option.value);
                    return client ? client.nomeRazaoSocial : option.value;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {isLoadingClients ? (
                  <div className="p-2 text-xs text-muted-foreground animate-pulse">Carregando...</div>
                ) : Array.isArray(clients) ? (
                  clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nomeRazaoSocial}</SelectItem>
                  ))
                ) : (
                  <div className="p-2 text-xs text-destructive">Erro ao carregar lista</div>
                )}
              </SelectContent>
            </Select>
            {errors.clientId && <p className="text-xs text-destructive mt-1">{errors.clientId.message}</p>}
          </div>

          <div>
            <Label htmlFor="calc-rule">Regra Tributária *</Label>
            <Select onValueChange={(v: string | null) => v && setValue("taxRuleVersionId", v)}>
              <SelectTrigger id="calc-rule" className="mt-1.5">
                <SelectValue placeholder="Selecionar regra">
                  {(option) => {
                    if (!option) return "Selecionar regra";
                    const rule = taxRules?.find((r) => r.id === option.value);
                    return rule ? `${rule.name} (${rule.ruleCode})` : option.value;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {isLoadingRules ? (
                  <div className="p-2 text-xs text-muted-foreground animate-pulse">Carregando...</div>
                ) : Array.isArray(taxRules) ? (
                  taxRules.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name} <span className="text-muted-foreground ml-1 text-xs">({r.ruleCode})</span>
                    </SelectItem>
                  ))
                ) : (
                  <div className="p-2 text-xs text-destructive">Erro ao carregar lista</div>
                )}
              </SelectContent>
            </Select>
            {errors.taxRuleVersionId && <p className="text-xs text-destructive mt-1">{errors.taxRuleVersionId.message}</p>}
          </div>

          <div>
            <Label htmlFor="calc-comp">Competência *</Label>
            <Input
              id="calc-comp"
              type="month"
              {...register("competencia")}
              className="mt-1.5"
            />
            {errors.competencia && <p className="text-xs text-destructive mt-1">{errors.competencia.message}</p>}
          </div>

          <div>
            <Label htmlFor="calc-base">Valor Base (R$) *</Label>
            <Input
              id="calc-base"
              type="number"
              step="0.01"
              min="0.01"
              {...register("baseValue", { valueAsNumber: true })}
              className="mt-1.5"
            />
            {errors.baseValue && <p className="text-xs text-destructive mt-1">{errors.baseValue.message}</p>}
          </div>
        </div>

        <div>
          <Label htmlFor="calc-notes">Observações</Label>
          <textarea
            id="calc-notes"
            {...register("notes")}
            rows={2}
            className="mt-1.5 w-full px-3 py-2 rounded-lg border border-border bg-background text-sm resize-none focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <Button
          type="submit"
          disabled={createMutation.isPending}
          className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
        >
          {createMutation.isPending ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Calculando...</>
          ) : (
            <><Calculator className="w-4 h-4 mr-2" /> Calcular</>
          )}
        </Button>
      </form>

      {/* Resultado do Cálculo */}
      {result && (
        <div className="rounded-xl border border-accent/30 bg-accent/5 p-6 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300 neon-border">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-accent glow-sm">Resultado do Cálculo</h3>
            <div className="px-3 py-1 rounded-full bg-yellow-500/10 text-yellow-600 text-xs font-bold border border-yellow-500/20">
              RASCUNHO
            </div>
          </div>

          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground mb-1">Imposto Calculado</p>
            <p className="text-4xl font-bold text-accent drop-shadow-[0_0_12px_rgba(0,255,65,0.5)]">
              {formatMoney(BigInt(result.calculatedTax))}
            </p>
          </div>

          {breakdown && Object.keys(breakdown).length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-foreground/80">Decomposição:</p>
              <div className="grid grid-cols-1 gap-1">
                {Object.entries(breakdown).map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between text-sm py-1 px-2 rounded-lg hover:bg-accent/5 transition-colors">
                    <span className="text-muted-foreground capitalize">{key.replace(/_/g, " ")}</span>
                    <span className={cn("font-mono", BigInt(val) < 0n ? "text-destructive" : "text-foreground")}>
                      {formatMoney(BigInt(val))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-2">
            {canApprove ? (
              <Button
                onClick={() => approveMutation.mutate(result.id)}
                disabled={approveMutation.isPending}
                className="bg-accent text-[#1A1A1A] hover:bg-accent-dim flex-1"
              >
                {approveMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Aprovando...</>
                ) : (
                  <><Check className="w-4 h-4 mr-2" /> Aprovar</>
                )}
              </Button>
            ) : (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-600 dark:text-yellow-500 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Apenas o responsável (Lead) da carteira pode aprovar este cálculo.
              </div>
            )}
            <Button variant="outline" onClick={() => setResult(null)} className="flex-1">
              Novo Cálculo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
