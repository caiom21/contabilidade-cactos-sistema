"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Calendar as CalendarIcon, RefreshCw, Activity, AlertCircle, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useFiltersStore } from "@/store/filters.store";

export function ControlTower() {
  const { filters, setClientId } = useFiltersStore();
  const [date, setDate] = useState<Date>(new Date());

  // Fetch clients for the selector
  const { data: clients } = useQuery({
    queryKey: ["clients-select"],
    queryFn: async () => {
      const res = await fetch("/api/clients");
      if (!res.ok) throw new Error("Erro ao buscar clientes");
      const json = await res.json();
      return json.data || [];
    },
  });

  // Heartbeat status for the selected client
  const { data: sefazStatus, isLoading: isCheckingStatus, refetch: checkStatus } = useQuery({
    queryKey: ["sefaz-status", filters.clientId],
    queryFn: async () => {
      if (!filters.clientId) return null;
      const res = await fetch(`/api/sefaz/status?clientId=${filters.clientId}`);
      if (!res.ok) throw new Error("Falha ao checar status Sefaz");
      return res.json();
    },
    enabled: !!filters.clientId,
    refetchInterval: 60000, // Check every minute
  });

  // Sync Mutation
  const syncMutation = useMutation({
    mutationFn: async () => {
      if (!filters.clientId) throw new Error("Selecione um cliente primeiro.");
      const res = await fetch("/api/sefaz/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: filters.clientId,
          targetDate: date.toISOString(),
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Erro na sincronização");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Sincronização concluída! ${data.documentsSynced} documentos importados.`);
      // Optionally invalidate document list
    },
    onError: (e: Error) => {
      toast.error(e.message);
    },
  });

  const handleSync = () => {
    if (!filters.clientId) {
      toast.warning("Por favor, selecione um cliente na Torre de Controle.");
      return;
    }
    syncMutation.mutate();
  };

  return (
    <Card className="p-6 border-accent/20 bg-card/40 backdrop-blur-md mb-8">
      <div className="flex flex-col md:flex-row gap-6 items-start md:items-end">
        {/* Client Selection */}
        <div className="flex-1 space-y-2 w-full">
          <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <BuildingIcon /> Cliente / Empresa
          </label>
          <Select value={filters.clientId || ""} onValueChange={(val) => setClientId(val)}>
            <SelectTrigger className="w-full h-12 bg-background">
              <SelectValue placeholder="Selecione um cliente para auditar..." />
            </SelectTrigger>
            <SelectContent>
              {clients?.map((c: any) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.nomeRazaoSocial} ({c.cnpj})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date Selection */}
        <div className="space-y-2 w-full md:w-auto">
          <label className="text-sm font-medium text-muted-foreground">Data Base</label>
          <Popover>
            <PopoverTrigger
              className={cn(
                "inline-flex h-12 w-full md:w-[240px] items-center justify-start whitespace-nowrap rounded-md border border-input bg-background px-4 py-2 text-sm font-normal ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
                !date && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {date ? format(date, "PPP", { locale: ptBR }) : <span>Selecione a data</span>}
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(d) => d && setDate(d)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Sync Action */}
        <Button
          onClick={handleSync}
          disabled={!filters.clientId || syncMutation.isPending}
          className="h-12 px-8 bg-accent text-[#1A1A1A] hover:bg-accent-dim w-full md:w-auto font-bold"
        >
          {syncMutation.isPending ? (
            <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-5 w-5" />
          )}
          {syncMutation.isPending ? "Sincronizando..." : "Sincronizar SEFAZ"}
        </Button>
      </div>

      {/* Heartbeat Status Bar */}
      {filters.clientId && (
        <div className="mt-6 pt-4 border-t border-border/50 flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">Heartbeat SEFAZ-PE:</span>
            
            {isCheckingStatus ? (
              <span className="text-muted-foreground animate-pulse">Verificando...</span>
            ) : sefazStatus?.status === "connected" ? (
              <span className="text-emerald-500 flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-4 h-4" /> Operante (Certificado Válido)
              </span>
            ) : sefazStatus?.status === "error" ? (
              <span className="text-red-500 flex items-center gap-1 font-medium">
                <AlertCircle className="w-4 h-4" /> {sefazStatus.message || "Erro de Conexão"}
              </span>
            ) : (
              <span className="text-yellow-500 flex items-center gap-1 font-medium">
                <AlertCircle className="w-4 h-4" /> Pendente de Configuração
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {(sefazStatus?.status === "error" || sefazStatus?.status === "warning") && (
              <Button variant="outline" size="sm" className="h-8 border-destructive/50 text-destructive hover:bg-destructive/10" render={<Link href={`/clientes/${filters.clientId}`} />}>
                Configurar A1
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => checkStatus()} className="h-8">
              Testar Conexão
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function BuildingIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="16" height="20" x="4" y="2" rx="2" ry="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01" />
      <path d="M16 6h.01" />
      <path d="M12 6h.01" />
      <path d="M12 10h.01" />
      <path d="M12 14h.01" />
      <path d="M16 10h.01" />
      <path d="M16 14h.01" />
      <path d="M8 10h.01" />
      <path d="M8 14h.01" />
    </svg>
  );
}
