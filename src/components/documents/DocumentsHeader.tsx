"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Search, X, SlidersHorizontal, RefreshCw, Activity, 
  AlertCircle, CheckCircle2, Calendar as CalendarIcon,
  Briefcase, Filter, ShieldCheck, Zap
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useFiltersStore } from "@/store/filters.store";
import { useDebounce } from "@/hooks/useDebounce";
import { CategoryTreeSelect } from "@/components/categories/CategoryTreeSelect";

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
  const { data: clients } = useQuery<any[]>({
    queryKey: ["clients-select"],
    queryFn: async () => {
      const res = await fetch("/api/clients");
      if (!res.ok) throw new Error("Erro ao buscar clientes");
      const json = await res.json();
      return Array.isArray(json) ? json : (json.data || []);
    },
  });

  const { data: portfolios } = useQuery<any[]>({
    queryKey: ["portfolios-select"],
    queryFn: async () => {
      const res = await fetch("/api/portfolios");
      if (!res.ok) throw new Error("Falha ao carregar carteiras");
      return res.json();
    },
  });

  const { data: sefazStatus, isLoading: isCheckingStatus, refetch: checkStatus } = useQuery({
    queryKey: ["sefaz-status", filters.clientId],
    queryFn: async () => {
      if (!filters.clientId) return null;
      const res = await fetch(`/api/sefaz/status?clientId=${filters.clientId}`);
      if (!res.ok) throw new Error("Falha ao checar status Sefaz");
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
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Erro na sincronização");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Sincronização concluída! ${data.documentsSynced} documentos importados.`);
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (e: Error) => {
      toast.error(e.message);
    },
  });

  const hasActiveFilters =
    filters.clientId || filters.status || filters.search || filters.categoryId || filters.portfolioId;

  return (
    <div className="space-y-6 mb-8">
      {/* Search Bar - Hero Position */}
      <div className="relative group">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
        <Input
          placeholder="Buscar por nome do arquivo, CNPJ, categoria ou status..."
          className="h-14 pl-12 pr-4 bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 rounded-2xl text-lg shadow-sm focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all"
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
        />
        {localSearch && (
          <button 
            onClick={() => setLocalSearch("")}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full text-gray-400"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <Card className="p-1 border-gray-200 dark:border-gray-800 bg-white/50 dark:bg-gray-900/50 backdrop-blur-xl shadow-xl shadow-gray-200/20 overflow-hidden rounded-3xl">
        <div className="p-6 space-y-6">
          {/* Main Controls Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Client Select */}
            <div className="md:col-span-4 space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">Cliente / Empresa</label>
              <Select value={filters.clientId || "ALL"} onValueChange={(val) => setClientId(val === "ALL" ? null : val)}>
                <SelectTrigger className="h-12 bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-800 rounded-xl">
                  <SelectValue placeholder="Todos os clientes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os clientes</SelectItem>
                  {clients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="font-medium">{c.nomeRazaoSocial}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{c.cnpj}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Portfolio Select */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">Carteira</label>
              <Select value={filters.portfolioId || "ALL"} onValueChange={(val) => setPortfolioId(val === "ALL" ? null : val)}>
                <SelectTrigger className="h-12 bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-800 rounded-xl">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-emerald-600" />
                    <SelectValue placeholder="Carteira" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas</SelectItem>
                  {portfolios?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Select */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">Status</label>
              <Select value={filters.status || "ALL"} onValueChange={(val) => setStatus(val === "ALL" ? null : val as any)}>
                <SelectTrigger className="h-12 bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-800 rounded-xl">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  <SelectItem value="PENDENTE">Pendente</SelectItem>
                  <SelectItem value="PROCESSANDO">Processando</SelectItem>
                  <SelectItem value="CONCLUIDO">Concluído</SelectItem>
                  <SelectItem value="VENCIDO">Vencido</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Category Tree */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">Categoria</label>
              <CategoryTreeSelect
                value={filters.categoryId || ""}
                onChange={(id) => setCategoryId(id || null)}
                className="h-12 rounded-xl"
              />
            </div>

            {/* Reset Button */}
            <div className="md:col-span-2 flex items-end">
              <Button
                variant="ghost"
                onClick={() => { resetFilters(); setLocalSearch(""); }}
                className={cn(
                  "h-12 w-full rounded-xl transition-all",
                  hasActiveFilters ? "text-orange-600 hover:bg-orange-50" : "text-muted-foreground opacity-50"
                )}
                disabled={!hasActiveFilters}
              >
                <X className="w-4 h-4 mr-2" />
                Limpar Filtros
              </Button>
            </div>
          </div>

          {/* Sefaz Sync & Heartbeat Row */}
          <div className="pt-6 border-t border-gray-100 dark:border-gray-800 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <div className={cn(
                  "w-2.5 h-2.5 rounded-full",
                  filters.clientId ? (sefazStatus?.status === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-red-500') : 'bg-gray-300'
                )} />
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Status SEFAZ:</span>
                <span className={cn(
                  "text-sm font-bold",
                  filters.clientId ? (sefazStatus?.status === 'connected' ? 'text-emerald-600' : 'text-red-600') : 'text-gray-400'
                )}>
                  {filters.clientId ? (isCheckingStatus ? "Verificando..." : sefazStatus?.status === 'connected' ? "Operante" : sefazStatus?.message || "Desconectado") : "Selecione um cliente"}
                </span>
              </div>

              {filters.clientId && (
                <Button variant="ghost" size="sm" onClick={() => checkStatus()} className="h-8 text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50">
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  Testar Conexão
                </Button>
              )}
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
                <Popover>
                  <PopoverTrigger 
                    render={
                      <Button variant="outline" className="h-11 bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-800 rounded-xl px-4">
                        <CalendarIcon className="w-4 h-4 mr-2 text-emerald-600" />
                        <span className="text-sm font-medium">{format(syncDate, "MMM / yyyy", { locale: ptBR })}</span>
                      </Button>
                    }
                  />
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar mode="single" selected={syncDate} onSelect={(d) => d && setSyncDate(d)} />
                </PopoverContent>
                </Popover>

              <Button
                onClick={() => syncMutation.mutate()}
                disabled={!filters.clientId || syncMutation.isPending}
                className="h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-6 glow-sm disabled:opacity-50"
                id="sync-sefaz-btn"
              >
                {syncMutation.isPending ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4 mr-2 fill-current" />
                )}
                Sincronizar SEFAZ
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
