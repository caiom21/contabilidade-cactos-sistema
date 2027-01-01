"use client";

import { useState, memo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  X,
  RefreshCw,
  Briefcase,
  Zap,
  ShieldCheck,
  Calendar as CalendarIcon,
  Filter,
  ChevronDown,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { DocumentStatus, DocumentType } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useFiltersStore } from "@/store/filters.store";
import { CategoryTreeSelect } from "@/components/categories/CategoryTreeSelect";

const FilterLabel = memo(({ children }: { children: React.ReactNode }) => (
  <span className="ml-1 mb-2 block text-xs font-medium text-muted-foreground">
    {children}
  </span>
));
FilterLabel.displayName = "FilterLabel";

interface ClientOption {
  id: string;
  nomeRazaoSocial: string;
  nomeFantasia?: string | null;
}

interface PortfolioOption {
  id: string;
  name: string;
}

export function DocumentsHeader() {
  const {
    filters,
    setSearch,
    setClientId,
    setDocumentType,
    setStatus,
    setCategoryId,
    setPortfolioId,
    setDateRange,
    resetFilters,
  } = useFiltersStore();

  const queryClient = useQueryClient();

  const [syncDate, setSyncDate] = useState<Date>(new Date());
  const [clientSearch, setClientSearch] = useState("");
  const [clientPickerOpen, setClientPickerOpen] = useState(false);

  // Data Fetching
  const {
    data: syncConfig,
    isError: isSyncConfigError,
    refetch: refetchSyncConfig,
  } = useQuery({
    queryKey: ["sync-config"],
    queryFn: async () => {
      const res = await fetch("/api/sync-config");
      if (!res.ok)
        throw new Error("Falha ao carregar configuração de sincronização");
      const json = await res.json();
      return json.data || null;
    },
  });

  const [localPathDraft, setLocalPathDraft] = useState<string | null>(null);
  const localPathInput = localPathDraft ?? syncConfig?.localPath ?? "";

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
    onSuccess: (_data, path) => {
      setLocalPathDraft(path);
      toast.success("Pasta local configurada com sucesso!");
      refetchSyncConfig();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const {
    data: clients,
    isLoading: isLoadingClients,
    isError: clientsError,
  } = useQuery<ClientOption[]>({
    queryKey: ["clients-select"],
    queryFn: async () => {
      const res = await fetch("/api/clients");
      if (!res.ok) throw new Error("Falha ao carregar clientes");
      const json = await res.json();
      return Array.isArray(json) ? json : json.data || [];
    },
  });
  const { data: portfolios, isError: portfoliosError } = useQuery<
    PortfolioOption[]
  >({
    queryKey: ["portfolios-select"],
    queryFn: async () => {
      const res = await fetch("/api/portfolios");
      if (!res.ok) throw new Error("Falha ao carregar carteiras");
      return res.json();
    },
  });

  const {
    data: sefazStatus,
    isLoading: isCheckingStatus,
    isError: isStatusError,
    refetch: checkStatus,
  } = useQuery({
    queryKey: ["sefaz-status", filters.clientId],
    queryFn: async () => {
      if (!filters.clientId) return null;
      const res = await fetch(`/api/sefaz/status?clientId=${filters.clientId}`);
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Falha ao consultar o status SEFAZ");
      return data;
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
        description:
          errors > 0 ? `Aviso: ${errors} falhas no processamento.` : undefined,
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
        description:
          errors > 0 ? `Aviso: ${errors} falhas no processamento.` : undefined,
        duration: 5000,
      });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const hasActiveFilters = Boolean(
    filters.clientId ||
    filters.documentType ||
    filters.status ||
    filters.search ||
    filters.categoryId ||
    filters.portfolioId ||
    filters.dueDateFrom ||
    filters.dueDateTo
  );
  const advancedFilterCount = [
    filters.documentType,
    filters.dueDateFrom,
    filters.dueDateTo,
  ].filter(Boolean).length;
  const selectedClient = clients?.find(
    (client) => client.id === filters.clientId
  );
  const filteredClients = (clients ?? []).filter((client) => {
    const query = clientSearch.trim().toLocaleLowerCase("pt-BR");
    return (
      !query ||
      `${client.nomeRazaoSocial} ${client.nomeFantasia || ""}`
        .toLocaleLowerCase("pt-BR")
        .includes(query)
    );
  });

  const selectClient = (clientId: string | null) => {
    setClientId(clientId);
    setClientSearch("");
    setClientPickerOpen(false);
  };

  return (
    <div className="mb-6 space-y-4">
      <div className="group relative">
        <Search
          className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-accent"
          aria-hidden="true"
        />
        <Input
          placeholder="Buscar por arquivo, cliente, CNPJ, categoria ou chave de acesso..."
          aria-label="Buscar documentos"
          className="h-12 rounded-xl border-border/50 bg-background pl-12 pr-12 text-base shadow-sm transition-all focus:border-accent/50 sm:h-14 sm:rounded-2xl sm:text-lg"
          value={filters.search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {filters.search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Limpar busca"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <Card className="overflow-hidden rounded-2xl border-border/40 bg-card/40 shadow-lg shadow-black/5 sm:rounded-3xl">
        <div className="space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Filtrar documentos</h2>
              <p className="text-sm text-muted-foreground">
                Combine os filtros para localizar documentos.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className={cn(
                "h-10 rounded-xl px-3",
                hasActiveFilters
                  ? "text-orange-600 hover:bg-orange-500/10 hover:text-orange-600"
                  : "text-muted-foreground"
              )}
            >
              <X className="mr-2 h-4 w-4" aria-hidden="true" />
              Limpar filtros
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12">
            <div className="space-y-1 xl:col-span-3">
              <FilterLabel>Cliente / Empresa</FilterLabel>
              <div
                className="relative"
                onBlur={(event) => {
                  if (
                    !(event.relatedTarget instanceof Node) ||
                    !event.currentTarget.contains(event.relatedTarget)
                  ) {
                    setClientPickerOpen(false);
                  }
                }}
              >
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="documents-client-search"
                  type="search"
                  role="combobox"
                  aria-label="Pesquisar e filtrar por empresa"
                  aria-autocomplete="list"
                  aria-expanded={clientPickerOpen}
                  aria-controls="documents-client-options"
                  autoComplete="off"
                  placeholder="Todos os clientes — pesquisar empresa..."
                  value={
                    clientPickerOpen
                      ? clientSearch
                      : selectedClient?.nomeRazaoSocial || ""
                  }
                  onFocus={() => {
                    setClientSearch(selectedClient?.nomeRazaoSocial || "");
                    setClientPickerOpen(true);
                  }}
                  onChange={(event) => {
                    setClientSearch(event.target.value);
                    setClientId(null);
                    setClientPickerOpen(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setClientPickerOpen(false);
                    } else if (
                      event.key === "Enter" &&
                      clientPickerOpen &&
                      filteredClients.length === 1
                    ) {
                      event.preventDefault();
                      selectClient(filteredClients[0].id);
                    }
                  }}
                  className="h-11 w-full rounded-xl bg-background pl-9 text-foreground"
                />
                {clientPickerOpen && (
                  <div
                    id="documents-client-options"
                    role="listbox"
                    aria-label="Empresas cadastradas"
                    className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border border-border/50 bg-popover p-1 text-popover-foreground shadow-xl"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={!filters.clientId}
                      onClick={() => selectClient(null)}
                      className="w-full rounded-lg px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-accent/10 hover:text-foreground"
                    >
                      Todos os clientes
                    </button>
                    {isLoadingClients ? (
                      <p
                        className="px-3 py-3 text-sm text-muted-foreground"
                        role="status"
                      >
                        Carregando empresas...
                      </p>
                    ) : clientsError ? (
                      <p
                        className="px-3 py-3 text-sm text-destructive"
                        role="alert"
                      >
                        Falha ao carregar empresas.
                      </p>
                    ) : filteredClients.length === 0 ? (
                      <p className="px-3 py-3 text-sm text-muted-foreground">
                        Nenhuma empresa corresponde à pesquisa.
                      </p>
                    ) : (
                      filteredClients.map((client) => (
                        <button
                          key={client.id}
                          type="button"
                          role="option"
                          aria-selected={filters.clientId === client.id}
                          onClick={() => selectClient(client.id)}
                          className="w-full rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent/10"
                        >
                          <span className="block truncate font-medium">
                            {client.nomeRazaoSocial}
                          </span>
                          {client.nomeFantasia && (
                            <span className="block truncate text-xs text-muted-foreground">
                              {client.nomeFantasia}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1 xl:col-span-3">
              <FilterLabel>Categoria</FilterLabel>
              <CategoryTreeSelect
                value={filters.categoryId || ""}
                onChange={(id) => setCategoryId(id || null)}
                ariaLabel="Filtrar por categoria"
                className="h-11 w-full rounded-xl bg-background text-foreground"
              />
            </div>

            <div className="space-y-1 xl:col-span-2">
              <FilterLabel>Carteira</FilterLabel>
              <Select
                value={filters.portfolioId || "ALL"}
                onValueChange={(value) =>
                  setPortfolioId(value === "ALL" ? null : value)
                }
              >
                <SelectTrigger
                  aria-label="Filtrar por carteira"
                  className="h-11 w-full rounded-xl bg-background text-foreground"
                >
                  <Briefcase
                    className="h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas</SelectItem>
                  {portfoliosError && (
                    <SelectItem value="PORTFOLIOS_ERROR" disabled>
                      Falha ao carregar carteiras
                    </SelectItem>
                  )}
                  {Array.isArray(portfolios) &&
                    portfolios.map((portfolio) => (
                      <SelectItem key={portfolio.id} value={portfolio.id}>
                        {portfolio.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 xl:col-span-2">
              <FilterLabel>Status</FilterLabel>
              <Select
                value={filters.status || "ALL"}
                onValueChange={(value) =>
                  setStatus(value === "ALL" ? null : (value as DocumentStatus))
                }
              >
                <SelectTrigger
                  aria-label="Filtrar por status"
                  className="h-11 w-full rounded-xl bg-background text-foreground"
                >
                  <SelectValue placeholder="Todos os status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  <SelectItem value="PENDENTE">Pendente</SelectItem>
                  <SelectItem value="PROCESSANDO">Processando</SelectItem>
                  <SelectItem value="CONCLUIDO">Concluído</SelectItem>
                  <SelectItem value="VENCIDO">Vencido</SelectItem>
                  <SelectItem value="SCANNING">Em verificação</SelectItem>
                  <SelectItem value="VIRUS_DETECTED">
                    Arquivo bloqueado
                  </SelectItem>
                  <SelectItem value="METADATA_MISMATCH">
                    Dados divergentes
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 xl:col-span-2">
              <FilterLabel>Tipo</FilterLabel>
              <Select
                value={filters.documentType || "ALL"}
                onValueChange={(value) =>
                  setDocumentType(
                    value === "ALL" ? null : (value as DocumentType)
                  )
                }
              >
                <SelectTrigger
                  aria-label="Filtrar por tipo de documento"
                  className="h-11 w-full rounded-xl bg-background text-foreground"
                >
                  <SelectValue placeholder="Todos os tipos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os tipos</SelectItem>
                  <SelectItem value="NF">Nota fiscal</SelectItem>
                  <SelectItem value="FGTS">FGTS</SelectItem>
                  <SelectItem value="ICMS">ICMS</SelectItem>
                  <SelectItem value="CERT">Certidão</SelectItem>
                  <SelectItem value="OUTROS">Outros</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <details className="group rounded-xl border border-border/50 bg-background/40 p-3">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
              <Filter className="h-4 w-4 text-accent" aria-hidden="true" />
              Filtros avançados
              {advancedFilterCount > 0 && (
                <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent">
                  {advancedFilterCount} ativo
                  {advancedFilterCount > 1 ? "s" : ""}
                </span>
              )}
              <ChevronDown
                className="ml-auto h-4 w-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-border/40 pt-4 sm:grid-cols-2">
              <div className="space-y-1">
                <FilterLabel>Vencimento a partir de</FilterLabel>
                <Input
                  type="date"
                  aria-label="Vencimento a partir de"
                  value={filters.dueDateFrom?.toISOString().slice(0, 10) || ""}
                  max={filters.dueDateTo?.toISOString().slice(0, 10)}
                  onChange={(event) =>
                    setDateRange(
                      event.target.value
                        ? new Date(`${event.target.value}T00:00:00.000Z`)
                        : null,
                      filters.dueDateTo
                    )
                  }
                  className="h-11 rounded-xl bg-background"
                />
              </div>
              <div className="space-y-1">
                <FilterLabel>Vencimento até</FilterLabel>
                <Input
                  type="date"
                  aria-label="Vencimento até"
                  value={filters.dueDateTo?.toISOString().slice(0, 10) || ""}
                  min={filters.dueDateFrom?.toISOString().slice(0, 10)}
                  onChange={(event) =>
                    setDateRange(
                      filters.dueDateFrom,
                      event.target.value
                        ? new Date(`${event.target.value}T00:00:00.000Z`)
                        : null
                    )
                  }
                  className="h-11 rounded-xl bg-background"
                />
              </div>
            </div>
          </details>

          <details className="group rounded-xl border border-border/50 bg-background/40 p-3">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
              <Zap className="h-4 w-4 text-accent" aria-hidden="true" />
              Integrações e sincronização
              <span className="text-xs font-normal text-muted-foreground">
                {filters.clientId
                  ? "Cliente selecionado"
                  : "Selecione um cliente"}
              </span>
              <ChevronDown
                className="ml-auto h-4 w-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="mt-4 space-y-5 border-t border-border/40 pt-4">
              <div className="space-y-2">
                <FilterLabel>Pasta local do Agent</FilterLabel>
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
                  <Input
                    placeholder="Caminho da pasta de XMLs"
                    aria-label="Pasta local do Agent"
                    value={localPathInput}
                    onChange={(event) => setLocalPathDraft(event.target.value)}
                    className="h-11 min-w-0 flex-1 rounded-xl bg-background"
                  />
                  <Button
                    type="button"
                    onClick={() =>
                      saveConfigMutation.mutate(localPathInput.trim())
                    }
                    disabled={
                      saveConfigMutation.isPending ||
                      !localPathInput.trim() ||
                      localPathInput === syncConfig?.localPath
                    }
                    variant="outline"
                    className="h-11 w-full rounded-xl sm:w-auto"
                  >
                    {saveConfigMutation.isPending
                      ? "Salvando..."
                      : "Salvar caminho"}
                  </Button>
                </div>
                {isSyncConfigError && (
                  <p role="alert" className="text-sm text-destructive">
                    Não foi possível carregar a configuração salva da pasta.
                  </p>
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-4 border-t border-border/40 pt-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={cn(
                      "h-2.5 w-2.5 shrink-0 rounded-full",
                      !filters.clientId
                        ? "bg-muted-foreground/40"
                        : sefazStatus?.status === "connected"
                          ? "bg-accent"
                          : "bg-destructive"
                    )}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold">Status SEFAZ</p>
                    <p
                      className={cn(
                        "text-sm",
                        sefazStatus?.status === "connected"
                          ? "text-accent"
                          : "text-muted-foreground"
                      )}
                    >
                      {!filters.clientId
                        ? "Aguardando seleção de cliente"
                        : isCheckingStatus
                          ? "Consultando conexão..."
                          : isStatusError
                            ? "Falha ao consultar o serviço"
                            : sefazStatus?.status === "connected"
                              ? "Conectado"
                              : sefazStatus?.message || "Serviço indisponível"}
                    </p>
                  </div>
                  {filters.clientId && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => checkStatus()}
                      disabled={isCheckingStatus}
                      className="h-9"
                    >
                      <RefreshCw
                        className={cn(
                          "mr-2 h-4 w-4",
                          isCheckingStatus && "animate-spin"
                        )}
                        aria-hidden="true"
                      />
                      Revalidar
                    </Button>
                  )}
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 xl:flex">
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11 w-full rounded-xl xl:w-auto"
                        >
                          <CalendarIcon
                            className="mr-2 h-4 w-4 text-accent"
                            aria-hidden="true"
                          />
                          {format(syncDate, "dd MMM yyyy", { locale: ptBR })}
                        </Button>
                      }
                    />
                    <PopoverContent className="w-auto p-0" align="end">
                      <Calendar
                        mode="single"
                        locale={ptBR}
                        selected={syncDate}
                        onSelect={(date) => date && setSyncDate(date)}
                      />
                    </PopoverContent>
                  </Popover>

                  <Button
                    type="button"
                    onClick={() => syncMutation.mutate()}
                    disabled={
                      !filters.clientId ||
                      syncMutation.isPending ||
                      isCheckingStatus ||
                      isStatusError ||
                      sefazStatus?.canSync === false
                    }
                    className="h-11 w-full rounded-xl xl:w-auto"
                  >
                    {syncMutation.isPending ? (
                      <RefreshCw
                        className="mr-2 h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Zap className="mr-2 h-4 w-4" aria-hidden="true" />
                    )}
                    Sincronizar SEFAZ
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => nfseSyncMutation.mutate()}
                    disabled={!filters.clientId || nfseSyncMutation.isPending}
                    className="h-11 w-full rounded-xl xl:w-auto"
                  >
                    {nfseSyncMutation.isPending ? (
                      <RefreshCw
                        className="mr-2 h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldCheck
                        className="mr-2 h-4 w-4 text-accent"
                        aria-hidden="true"
                      />
                    )}
                    NFS-e Nacional
                  </Button>
                </div>
              </div>
            </div>
          </details>
        </div>
      </Card>
    </div>
  );
}
