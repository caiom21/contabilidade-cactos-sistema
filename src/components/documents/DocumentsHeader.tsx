"use client";

import { useState, useEffect, memo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Search, X, RefreshCw, Briefcase, Zap, ShieldCheck,
  Calendar as CalendarIcon, Filter
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useFiltersStore } from "@/store/filters.store";
import { useDebounce } from "@/hooks/useDebounce";
import { CategoryTreeSelect } from "@/components/categories/CategoryTreeSelect";

const FilterLabel = memo(({ children }: { children: React.ReactNode }) => (
  <label className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/50 ml-1 mb-2 block">
    {children}
  </label>
));
FilterLabel.displayName = "FilterLabel";

export function DocumentsHeader() {
  const {
    filters,
    setSearch,
    setClientId,
    setStatus,
    setCategoryId,
    setPortfolioId,
    resetFilters,
  } = useFiltersStore();

  const queryClient = useQueryClient();

  const [localSearch, setLocalSearch] = useState(filters.search);
  const debouncedSearch = useDebounce(localSearch, 300);
  const [syncDate, setSyncDate] = useState<Date>(new Date());

  useEffect(() => {
    setSearch(debouncedSearch);
  }, [debouncedSearch, setSearch]);

  // Data Fetching
  const { data: syncConfig, refetch: refetchSyncConfig } = useQuery({
    queryKey: ["sync-config"],
    queryFn: async () => {
      const res = await fetch("/api/sync-config");
      const json = await res.json();
      return json.data || null;
    },
  });

  const [localPathInput, setLocalPathInput] = useState("");

  useEffect(() => {
    if (syncConfig?.localPath) {
      setLocalPathInput(syncConfig.localPath);
    }
  }, [syncConfig]);

  const saveConfigMutation = useMutation({
    mutationFn: async (path: string) => {
      const res = await fetch("/api/sync-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ localPath: path, deviceOs: navigator.platform }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar config");
      return data;
    },
    onSuccess: () => {
      toast.success("Pasta local configurada com sucesso!");
      refetchSyncConfig();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { data: clients } = useQuery<any[]>({
    queryKey: ["clients-select"],
    queryFn: async () => {
      const res = await fetch("/api/clients");
      const json = await res.json();
      return Array.isArray(json) ? json : (json.data || []);
    },
  });
  const { data: portfolios } = useQuery<any[]>({
    queryKey: ["portfolios-select"],
    queryFn: async () => {
      const res = await fetch("/api/portfolios");
      return res.json();
    },
  });

  const { data: sefazStatus, isLoading: isCheckingStatus, refetch: checkStatus } = useQuery({
    queryKey: ["sefaz-status", filters.clientId],
    queryFn: async () => {
      if (!filters.clientId) return null;
      const res = await fetch(`/api/sefaz/status?clientId=${filters.clientId}`);
      return res.json();
    },
    enabled: !!filters.clientId,
    refetchInterval: 60000,
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      if (!filters.clientId) throw new Error("Selecione um cliente primeiro.");
      const res = await fetch("/api/sefaz/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: filters.clientId,
          targetDate: syncDate.toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro na sincronização");
      return data;
    },
    onSuccess: (data) => {
      const { downloaded, skipped, auditedAuto, errors } = data;
      const stats = `${downloaded} baixadas, ${skipped} ignoradas, ${auditedAuto} auditadas`;
      toast.success(`Sincronização concluída! ${stats}`, {
        description: errors > 0 ? `Aviso: ${errors} falhas no processamento.` : undefined,
        duration: 5000,
      });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const nfseSyncMutation = useMutation({
    mutationFn: async () => {
      if (!filters.clientId) throw new Error("Selecione um cliente primeiro.");
      const res = await fetch("/api/nfse/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: filters.clientId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro na sincronização");
      return data;
    },
    onSuccess: (data) => {
      const { downloaded, skipped, errors } = data;
      const stats = `${downloaded} baixadas, ${skipped} ignoradas`;
      toast.success(`Sincronização NFS-e concluída! ${stats}`, {
        description: errors > 0 ? `Aviso: ${errors} falhas no processamento.` : undefined,
        duration: 5000,
      });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const hasActiveFilters = filters.clientId || filters.status || filters.search || filters.categoryId || filters.portfolioId;

  return (
    <div className="space-y-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-700">
      {/* Search Bar - Premium Hero */}
      <div className="relative group max-w-3xl">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground group-focus-within:text-accent transition-colors" />
        <Input
          placeholder="Buscar por arquivo, CNPJ, categoria ou valor..."
          className="h-14 pl-12 pr-4 bg-background/50 backdrop-blur-md border-border/40 rounded-2xl text-lg font-medium shadow-2xl shadow-black/5 focus:border-accent/40 focus:ring-accent/5 transition-all"
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
        />
        {localSearch && (
          <button 
            onClick={() => setLocalSearch("")}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 hover:bg-white/10 rounded-full text-muted-foreground/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <Card className="p-0 border-border/20 bg-card/40 backdrop-blur-2xl shadow-2xl shadow-black/10 rounded-[2.5rem] overflow-hidden">
        <div className="p-8 space-y-8">
          {/* Main Controls Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Client Select */}
            <div className="lg:col-span-4 space-y-1">
              <FilterLabel>Cliente / Empresa</FilterLabel>
              <Select value={filters.clientId || "ALL"} onValueChange={(val) => setClientId(val === "ALL" ? null : val)}>
                <SelectTrigger className="h-12 bg-background border border-input rounded-xl focus:ring-accent/20 w-full shadow-sm hover:bg-accent/5 transition-all text-foreground">
                  <SelectValue placeholder="Todos os clientes">
                    {(option) => {
                      if (!option || option.value === "ALL") return "Todos os clientes";
                      const client = clients?.find((c) => c.id === option.value);
                      return client ? client.nomeRazaoSocial : "Todos os clientes";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-popover backdrop-blur-xl border-border shadow-md">
                  <SelectItem value="ALL">Todos os clientes</SelectItem>
                  {Array.isArray(clients) && clients.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="focus:bg-accent focus:text-accent-foreground text-foreground cursor-pointer py-2">
                      {c.nomeRazaoSocial}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Portfolio Select */}
            <div className="lg:col-span-2 space-y-1">
              <FilterLabel>Carteira</FilterLabel>
              <Select value={filters.portfolioId || "ALL"} onValueChange={(val) => setPortfolioId(val === "ALL" ? null : val)}>
              <SelectTrigger className="h-12 bg-background border border-input rounded-xl w-full shadow-sm hover:bg-accent/5 transition-all text-foreground flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-accent shrink-0" />
                <SelectValue placeholder="Carteira">
                  {(option) => {
                    if (!option || option.value === "ALL") return "Todas";
                    const portfolio = portfolios?.find((p) => p.id === option.value);
                    return portfolio ? portfolio.name : "Todas";
                  }}
                </SelectValue>
              </SelectTrigger>
                <SelectContent className="bg-popover backdrop-blur-xl border-border shadow-md">
                  <SelectItem value="ALL" className="text-foreground">Todas</SelectItem>
                  {Array.isArray(portfolios) && portfolios.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="focus:bg-accent focus:text-accent-foreground text-foreground cursor-pointer py-2">{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Select */}
            <div className="lg:col-span-2 space-y-1">
              <FilterLabel>Status</FilterLabel>
              <Select value={filters.status || "ALL"} onValueChange={(val) => setStatus(val === "ALL" ? null : val as any)}>
              <SelectTrigger className="h-12 bg-background border border-input rounded-xl w-full shadow-sm hover:bg-accent/5 transition-all text-foreground">
                <SelectValue placeholder="Status">
                  {(option) => {
                    if (!option || option.value === "ALL") return "Todos";
                    const statusLabels: Record<string, string> = {
                      PENDENTE: "Pendente",
                      PROCESSANDO: "Processando",
                      CONCLUIDO: "Concluído",
                      VENCIDO: "Vencido"
                    };
                    return statusLabels[option.value] ?? option.value;
                  }}
                </SelectValue>
              </SelectTrigger>
                <SelectContent className="bg-popover backdrop-blur-xl border-border shadow-md">
                  <SelectItem value="ALL" className="text-foreground cursor-pointer">Todos</SelectItem>
                  <SelectItem value="PENDENTE" className="text-foreground cursor-pointer">Pendente</SelectItem>
                  <SelectItem value="PROCESSANDO" className="text-foreground cursor-pointer">Processando</SelectItem>
                  <SelectItem value="CONCLUIDO" className="text-foreground cursor-pointer">Concluído</SelectItem>
                  <SelectItem value="VENCIDO" className="text-foreground cursor-pointer">Vencido</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Category Tree */}
            <div className="lg:col-span-2 space-y-1">
              <FilterLabel>Categoria</FilterLabel>
              <CategoryTreeSelect
                value={filters.categoryId || ""}
                onChange={(id) => setCategoryId(id || null)}
                className="h-12 rounded-xl bg-background border border-input shadow-sm text-foreground hover:bg-accent/5 transition-all"
              />
            </div>

            {/* Reset Button */}
            <div className="lg:col-span-2 flex items-end">
              <Button
                variant="ghost"
                onClick={() => { resetFilters(); setLocalSearch(""); }}
                className={cn(
                  "h-12 w-full rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all",
                  hasActiveFilters ? "text-orange-500 hover:bg-orange-500/10" : "text-muted-foreground/30 opacity-50"
                )}
                disabled={!hasActiveFilters}
              >
                <X className="w-4 h-4 mr-2" />
                Limpar
              </Button>
            </div>
          </div>

          {/* Local Sync Folder Config Row */}
          <div className="pt-6 border-t border-white/5">
            <FilterLabel>Pasta de Sincronização Local (Agent)</FilterLabel>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 max-w-2xl">
              <Input
                placeholder="Ex: C:\Notas_Fiscais ou /Users/caio/XMLs"
                value={localPathInput}
                onChange={(e) => setLocalPathInput(e.target.value)}
                className="h-12 bg-background border border-input rounded-xl focus:ring-accent/20 flex-1 shadow-sm transition-all text-foreground w-full"
              />
              <Button
                onClick={() => saveConfigMutation.mutate(localPathInput)}
                disabled={saveConfigMutation.isPending || !localPathInput || localPathInput === syncConfig?.localPath}
                variant="outline"
                className="h-12 bg-accent/10 border-accent/30 text-accent hover:bg-accent/20 rounded-xl px-6 font-black uppercase tracking-widest transition-all w-full sm:w-auto"
              >
                {saveConfigMutation.isPending ? "Salvando..." : "Salvar Endereço"}
              </Button>
            </div>
          </div>

          {/* Sefaz Sync & Heartbeat Row */}
          <div className="pt-6 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-8">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-3 h-3 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.3)] shrink-0",
                  filters.clientId 
                    ? (sefazStatus?.status === 'connected' ? 'bg-accent animate-pulse' : 'bg-red-500') 
                    : 'bg-muted-foreground/30'
                )} />
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">Status SEFAZ</span>
                  <span className={cn(
                    "text-xs font-bold tracking-tight",
                    filters.clientId 
                      ? (sefazStatus?.status === 'connected' ? 'text-accent' : 'text-red-500') 
                      : 'text-muted-foreground/20'
                  )}>
                    {filters.clientId 
                      ? (isCheckingStatus ? "Validando canal..." : sefazStatus?.status === 'connected' ? "Conectado e Operante" : sefazStatus?.message || "Serviço Indisponível") 
                      : "Aguardando Cliente"}
                  </span>
                </div>
              </div>

              {filters.clientId && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => checkStatus()} 
                  className="h-9 px-4 text-[10px] font-black uppercase tracking-widest text-accent/60 hover:text-accent hover:bg-accent/10 rounded-xl transition-all"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5 mr-2", isCheckingStatus && "animate-spin")} />
                  Revalidar
                </Button>
              )}
            </div>

            <div className="flex items-center gap-4 w-full md:w-auto">
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="h-12 bg-background border border-input shadow-sm rounded-xl px-5 group hover:border-accent/40 hover:bg-accent/5 transition-all text-foreground">
                      <CalendarIcon className="w-4 h-4 mr-3 text-accent transition-transform group-hover:scale-110" />
                      <span className="text-[11px] font-black uppercase tracking-widest">{format(syncDate, "MMMM / yyyy", { locale: ptBR })}</span>
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0 bg-popover backdrop-blur-2xl border-border shadow-2xl" align="end">
                    <Calendar mode="single" selected={syncDate} onSelect={(d) => d && setSyncDate(d)} />
                  </PopoverContent>
                </Popover>

              <Button
                onClick={() => syncMutation.mutate()}
                disabled={!filters.clientId || syncMutation.isPending || sefazStatus?.canSync === false}
                className="h-12 flex-1 md:flex-none bg-accent text-accent-foreground hover:bg-accent/90 rounded-xl px-6 text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-accent/10 transition-all active:scale-95 group disabled:opacity-50"
              >
                {syncMutation.isPending ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4 mr-2 fill-current transition-transform group-hover:scale-110" />
                )}
                Sincronizar SEFAZ
              </Button>

              <Button
                onClick={() => nfseSyncMutation.mutate()}
                disabled={!filters.clientId || nfseSyncMutation.isPending}
                className="h-12 flex-1 md:flex-none bg-background border border-input shadow-sm text-foreground hover:bg-accent/10 hover:border-accent/30 rounded-xl px-6 text-[10px] font-black uppercase tracking-[0.2em] transition-all active:scale-95 group disabled:opacity-50"
              >
                {nfseSyncMutation.isPending ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 mr-2 text-accent group-hover:scale-110 transition-transform" />
                )}
                NFS-e Nacional
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
