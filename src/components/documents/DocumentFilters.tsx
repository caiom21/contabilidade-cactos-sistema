"use client";

import { useQuery } from "@tanstack/react-query";
import { Search, X, SlidersHorizontal, BookOpen, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFiltersStore } from "@/store/filters.store";
import { useDebounce } from "@/hooks/useDebounce";
import { useEffect, useState } from "react";
import { CategoryTreeSelect } from "@/components/categories/CategoryTreeSelect";
import { cn } from "@/lib/utils";

export function DocumentFilters() {
  const {
    filters,
    setSearch,
    setClientId,
    setStatus,
    resetFilters,
  } = useFiltersStore();

  const [localSearch, setLocalSearch] = useState(filters.search);
  const debouncedSearch = useDebounce(localSearch, 300);

  // v5.0 — Estados locais para novos filtros se não estiverem no store
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [portfolioId, setPortfolioId] = useState<string | null>(null);

  useEffect(() => {
    setSearch(debouncedSearch);
  }, [debouncedSearch, setSearch]);

  const { data: clients, isLoading: isLoadingClients } = useQuery<{ id: string; nomeRazaoSocial: string }[]>({
    queryKey: ["clients-select"],
    queryFn: async () => {
      const res = await fetch("/api/clients");
      if (!res.ok) throw new Error("Falha ao carregar clientes");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: portfolios, isLoading: isLoadingPortfolios } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["portfolios-select"],
    queryFn: async () => {
      const res = await fetch("/api/portfolios");
      if (!res.ok) throw new Error("Falha ao carregar carteiras");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const hasActiveFilters =
    filters.clientId || filters.status || filters.search || categoryId || portfolioId;

  return (
    <div className="space-y-4">
      {/* Search & Meta Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="doc-search"
            placeholder="Buscar documento, cliente, tag..."
            className="pl-9 bg-background/50 border-border/50 focus:neon-border"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            aria-label="Buscar documentos"
          />
        </div>

        {/* v5.0 — Categoria Hierárquica */}
        <div className="w-full md:w-64">
          <CategoryTreeSelect
            value={categoryId || ""}
            onChange={(id) => setCategoryId(id || null)}
            className="h-10"
          />
        </div>
      </div>

      {/* Secondary Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Client filter */}
        <Select
          value={filters.clientId ?? "ALL"}
          onValueChange={(v: string | null) => setClientId(v === "ALL" ? null : v)}
        >
          <SelectTrigger className="w-[200px] border-border/50 bg-background/50" id="filter-client">
            <SelectValue placeholder="Filtrar por Cliente" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os clientes</SelectItem>
            {isLoadingClients ? (
              <div className="p-2 text-xs text-muted-foreground animate-pulse">Carregando...</div>
            ) : Array.isArray(clients) ? (
              clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.nomeRazaoSocial}</SelectItem>
              ))
            ) : (
              <div className="p-2 text-xs text-destructive">Erro ao carregar</div>
            )}
          </SelectContent>
        </Select>

        {/* v5.0 — Portfolio filter */}
        <Select
          value={portfolioId ?? "ALL"}
          onValueChange={(v: string | null) => setPortfolioId(v === "ALL" ? null : v)}
        >
          <SelectTrigger className="w-[180px] border-border/50 bg-background/50" id="filter-portfolio">
            <div className="flex items-center gap-2">
              <Briefcase className="w-3.5 h-3.5 text-muted-foreground" />
              <SelectValue placeholder="Carteira" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas as carteiras</SelectItem>
            {isLoadingPortfolios ? (
              <div className="p-2 text-xs text-muted-foreground animate-pulse">Carregando...</div>
            ) : Array.isArray(portfolios) ? (
              portfolios.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))
            ) : (
              <div className="p-2 text-xs text-destructive">Erro ao carregar</div>
            )}
          </SelectContent>
        </Select>

        {/* Status filter */}
        <Select
          value={filters.status ?? "ALL"}
          onValueChange={(v: string | null) => setStatus(v === "ALL" ? null : v as any)}
        >
          <SelectTrigger className="w-[140px] border-border/50 bg-background/50" id="filter-status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os status</SelectItem>
            <SelectItem value="PENDENTE">Pendente</SelectItem>
            <SelectItem value="PROCESSANDO">Processando</SelectItem>
            <SelectItem value="CONCLUIDO">Concluído</SelectItem>
            <SelectItem value="VENCIDO">Vencido</SelectItem>
          </SelectContent>
        </Select>

        {/* Clear filters */}
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetFilters();
              setLocalSearch("");
              setCategoryId(null);
              setPortfolioId(null);
            }}
            className="text-muted-foreground hover:text-accent gap-1.5"
            id="clear-filters-btn"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Limpar Filtros
          </Button>
        )}
      </div>
    </div>
  );
}
