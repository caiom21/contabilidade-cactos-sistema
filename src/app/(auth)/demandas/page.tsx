"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { DemandStatus, Role } from "@prisma/client";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateDemandModal } from "@/components/demands/CreateDemandModal";
import { DemandDetailsModal } from "@/components/demands/DemandDetailsModal";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  getStatusColor,
  getStatusLabel,
  formatDemandCode,
} from "@/lib/utils/demand-utils";
import { usePermissions } from "@/hooks/usePermissions";

type StatusFilter = DemandStatus | "ALL";

interface DemandListItem {
  id: string;
  code: number;
  description: string;
  status: DemandStatus;
  deadline: string;
  isPastDue?: boolean;
  createdAt: string;
  client: {
    id: string;
    nomeRazaoSocial: string;
  };
  sector: {
    id: string;
    name: string;
  };
  assignees?: Array<{
    id: string;
    acceptedAt: string | null;
    user: {
      id: string;
      name: string;
    };
  }>;
  _count?: {
    attachments: number;
  };
}

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "Todas" },
  { value: DemandStatus.NOVA, label: getStatusLabel(DemandStatus.NOVA) },
  {
    value: DemandStatus.EM_ANDAMENTO,
    label: getStatusLabel(DemandStatus.EM_ANDAMENTO),
  },
  {
    value: DemandStatus.AGUARDANDO,
    label: getStatusLabel(DemandStatus.AGUARDANDO),
  },
  {
    value: DemandStatus.ATRASADA,
    label: getStatusLabel(DemandStatus.ATRASADA),
  },
  {
    value: DemandStatus.FINALIZADA,
    label: getStatusLabel(DemandStatus.FINALIZADA),
  },
  {
    value: DemandStatus.CANCELADA,
    label: getStatusLabel(DemandStatus.CANCELADA),
  },
];

const deadlineFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDeadline(value: string) {
  return deadlineFormatter.format(new Date(value)).replace(".", "");
}

function DemandCard({
  demand,
  onOpen,
}: {
  demand: DemandListItem;
  onOpen: () => void;
}) {
  const isPastDue =
    demand.status === DemandStatus.ATRASADA || Boolean(demand.isPastDue);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Abrir demanda ${formatDemandCode(demand.code)}: ${demand.client.nomeRazaoSocial}. ${getStatusLabel(demand.status)}. Prazo ${formatDeadline(demand.deadline)}.`}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className="group flex min-w-0 cursor-pointer flex-col rounded-2xl border border-border/60 bg-card p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="font-mono text-xs font-semibold tracking-wide text-muted-foreground">
          {formatDemandCode(demand.code)}
        </span>
        <Badge
          variant="outline"
          className={cn("shrink-0 border", getStatusColor(demand.status))}
        >
          {getStatusLabel(demand.status)}
        </Badge>
      </div>

      <h2 className="line-clamp-2 text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-accent">
        {demand.client.nomeRazaoSocial}
      </h2>
      <p className="mt-2 line-clamp-3 min-h-[3.75rem] text-sm leading-relaxed text-muted-foreground">
        {demand.description}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/50 pt-4 text-xs text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span className="truncate">{demand.sector.name}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ClipboardList className="h-3.5 w-3.5 shrink-0 text-accent" />
          {demand.assignees?.length ?? 0} responsáveis
        </span>
        {(demand._count?.attachments ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-accent" />
            {demand._count?.attachments} anexos
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarDays className="h-4 w-4" />
          Prazo
        </span>
        <span
          className={cn(
            "text-sm font-semibold",
            isPastDue ? "text-destructive" : "text-foreground"
          )}
        >
          {formatDeadline(demand.deadline)}
          {isPastDue && (
            <span className="ml-1.5 text-xs font-medium">· vencido</span>
          )}
        </span>
      </div>
    </div>
  );
}

function DemandPageSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6"
      role="status"
      aria-label="Carregando demandas"
    >
      <span className="sr-only">Carregando demandas...</span>
      <div className="h-10 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-2xl bg-muted/70"
          />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-56 animate-pulse rounded-2xl bg-muted/50"
          />
        ))}
      </div>
    </div>
  );
}

function UserDemandDashboardContent() {
  const { data: session, status: sessionStatus } = useSession();
  const { can } = usePermissions();
  const searchParams = useSearchParams();
  const [demands, setDemands] = useState<DemandListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sectorFilter, setSectorFilter] = useState("ALL");
  const [selectedDemandId, setSelectedDemandId] = useState<string | null>(() =>
    searchParams.get("demandId")
  );
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [sectors, setSectors] = useState<Array<{ id: string; name: string }>>(
    []
  );

  const userId = session?.user?.id;
  const userRole = session?.user?.role;
  const canCreateDemand = can("CREATE", "DEMANDS");
  const isPrivileged = userRole === Role.ADMIN || userRole === Role.MASTER;

  const fetchDemands = useCallback(async () => {
    if (!userId) return;

    try {
      const params = new URLSearchParams();
      if (!isPrivileged) params.set("responsibleId", userId);
      const query = params.toString();
      const response = await fetch(
        query ? `/api/demands?${query}` : "/api/demands"
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Não foi possível carregar as demandas."
        );
      }
      if (!Array.isArray(result)) {
        throw new Error(
          "A resposta do servidor não contém uma lista de demandas."
        );
      }

      const now = Date.now();
      setLoadError(null);
      setDemands(
        result.map((demand) => ({
          ...demand,
          isPastDue:
            demand.status !== DemandStatus.FINALIZADA &&
            demand.status !== DemandStatus.CANCELADA &&
            new Date(demand.deadline).getTime() < now,
        }))
      );
    } catch (error) {
      console.error("Erro ao carregar demandas:", error);
      const message =
        error instanceof Error
          ? error.message
          : "Não foi possível carregar as demandas.";
      setLoadError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isPrivileged, userId]);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (!userId) return;
    // Load server data once the authenticated user is available.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchDemands();
  }, [fetchDemands, sessionStatus, userId]);

  const fetchSectors = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/sectors");
      const result = await response.json();
      if (!response.ok) {
        throw new Error(
          result.error || "Não foi possível carregar os setores."
        );
      }
      if (!Array.isArray(result)) {
        throw new Error(
          "A resposta do servidor não contém uma lista de setores."
        );
      }
      setSectors(result);
    } catch (error) {
      console.error("Erro ao carregar setores:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar os setores."
      );
    }
  }, []);

  const handleOpenCreateModal = useCallback(() => {
    if (canCreateDemand) void fetchSectors();
    setIsCreateModalOpen(true);
  }, [canCreateDemand, fetchSectors]);

  const handleUpdate = useCallback(() => {
    setRefreshing(true);
    void fetchDemands();
  }, [fetchDemands]);

  const handleRetry = useCallback(() => {
    setLoadError(null);
    if (demands.length === 0) setLoading(true);
    else setRefreshing(true);
    void fetchDemands();
  }, [demands.length, fetchDemands]);

  const sectorOptions = useMemo(() => {
    const byId = new Map<string, string>();
    demands.forEach((demand) => byId.set(demand.sector.id, demand.sector.name));
    return Array.from(byId, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR")
    );
  }, [demands]);

  const filteredDemands = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase("pt-BR");

    return demands
      .filter((demand) => {
        const matchesStatus =
          statusFilter === "ALL" || demand.status === statusFilter;
        const matchesSector =
          sectorFilter === "ALL" || demand.sector.id === sectorFilter;
        const searchableText = [
          formatDemandCode(demand.code),
          demand.description,
          demand.client.nomeRazaoSocial,
          demand.sector.name,
          ...(demand.assignees?.map((assignment) => assignment.user.name) ??
            []),
        ]
          .join(" ")
          .toLocaleLowerCase("pt-BR");

        return (
          matchesStatus &&
          matchesSector &&
          (!query || searchableText.includes(query))
        );
      })
      .sort(
        (a, b) =>
          new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
      );
  }, [demands, searchTerm, sectorFilter, statusFilter]);

  const summary = useMemo(
    () => ({
      total: demands.length,
      new: demands.filter((demand) => demand.status === DemandStatus.NOVA)
        .length,
      inProgress: demands.filter(
        (demand) => demand.status === DemandStatus.EM_ANDAMENTO
      ).length,
      overdue: demands.filter(
        (demand) => demand.status === DemandStatus.ATRASADA
      ).length,
    }),
    [demands]
  );

  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    statusFilter !== "ALL" ||
    sectorFilter !== "ALL";

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setSectorFilter("ALL");
  };

  if (sessionStatus === "loading" || (userId && loading)) {
    return <DemandPageSkeleton />;
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl space-y-7 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-4">
          <div className="rounded-2xl border border-accent/20 bg-accent/10 p-3 text-accent">
            <ClipboardList className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Demandas
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Acompanhe tarefas, responsáveis e prazos no seu escopo de acesso.
            </p>
          </div>
        </div>

        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={handleUpdate}
            disabled={refreshing}
            aria-label="Atualizar demandas"
            className="min-h-11"
          >
            <RefreshCw
              className={cn("mr-2 h-4 w-4", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            Atualizar
          </Button>
          {canCreateDemand && (
            <Button
              type="button"
              onClick={handleOpenCreateModal}
              className="min-h-11 flex-1 sm:flex-none"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Nova demanda
            </Button>
          )}
        </div>
      </header>

      {loadError && demands.length > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-destructive"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold">
                Falha ao carregar demandas
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleRetry}
            className="sm:shrink-0"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      <section
        aria-label="Resumo das demandas"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <SummaryCard
          label="No seu escopo"
          value={summary.total}
          icon={ClipboardList}
          iconClassName="text-accent"
        />
        <SummaryCard
          label="Novas"
          value={summary.new}
          icon={Clock3}
          iconClassName="text-blue-500"
        />
        <SummaryCard
          label="Em andamento"
          value={summary.inProgress}
          icon={CheckCircle2}
          iconClassName="text-amber-500"
        />
        <SummaryCard
          label="Atrasadas"
          value={summary.overdue}
          icon={AlertCircle}
          iconClassName="text-destructive"
        />
      </section>

      <section aria-label="Filtros de demandas" className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Buscar demandas"
              placeholder="Buscar por código, cliente, descrição ou responsável"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="h-11 pl-10 pr-10"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {sectorOptions.length > 1 && (
            <label className="flex min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3 md:w-64">
              <Building2
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="sr-only">Filtrar por setor</span>
              <select
                aria-label="Filtrar por setor"
                value={sectorFilter}
                onChange={(event) => setSectorFilter(event.target.value)}
                className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
              >
                <option value="ALL">Todos os setores</option>
                {sectorOptions.map((sector) => (
                  <option key={sector.id} value={sector.id}>
                    {sector.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-col gap-3 border-b border-border/50 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="group"
            aria-label="Filtrar por status"
          >
            {STATUS_FILTERS.map((filter) => {
              const active = statusFilter === filter.value;
              const count =
                filter.value === "ALL"
                  ? demands.length
                  : demands.filter((demand) => demand.status === filter.value)
                      .length;

              return (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(filter.value)}
                  className={cn(
                    "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    active
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-accent/50 hover:text-foreground"
                  )}
                >
                  {filter.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                      active ? "bg-black/10" : "bg-muted"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {filteredDemands.length} de {demands.length} demandas
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="shrink-0"
              >
                Limpar filtros
              </Button>
            )}
          </div>
        </div>
      </section>

      {filteredDemands.length > 0 ? (
        <section
          aria-label="Lista de demandas"
          className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredDemands.map((demand) => (
            <DemandCard
              key={demand.id}
              demand={demand}
              onOpen={() => setSelectedDemandId(demand.id)}
            />
          ))}
        </section>
      ) : (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
          {loadError && demands.length === 0 ? (
            <>
              <AlertCircle
                className="mb-4 h-10 w-10 text-destructive"
                aria-hidden="true"
              />
              <h2 className="text-lg font-semibold">Demandas indisponíveis</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Não foi possível consultar os dados. Tente novamente.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleRetry}
                className="mt-5"
              >
                Tentar novamente
              </Button>
            </>
          ) : hasActiveFilters ? (
            <>
              <Search
                className="mb-4 h-10 w-10 text-muted-foreground/60"
                aria-hidden="true"
              />
              <h2 className="text-lg font-semibold">Nenhum resultado</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Não encontramos demandas com esses filtros. Ajuste a busca ou
                limpe os filtros para ver tudo.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={clearFilters}
                className="mt-5"
              >
                Limpar filtros
              </Button>
            </>
          ) : (
            <>
              <ClipboardList
                className="mb-4 h-10 w-10 text-muted-foreground/60"
                aria-hidden="true"
              />
              <h2 className="text-lg font-semibold">
                Nenhuma demanda neste escopo
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Novas demandas aparecerão aqui quando forem criadas ou
                atribuídas à sua equipe.
              </p>
              {canCreateDemand && (
                <Button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="mt-5"
                >
                  <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                  Criar demanda
                </Button>
              )}
            </>
          )}
        </section>
      )}

      <DemandDetailsModal
        demandId={selectedDemandId}
        isOpen={!!selectedDemandId}
        onClose={() => setSelectedDemandId(null)}
        onUpdate={handleUpdate}
      />

      {canCreateDemand && (
        <CreateDemandModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={handleUpdate}
          sectors={sectors}
        />
      )}
    </main>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  iconClassName,
}: {
  label: string;
  value: number;
  icon: typeof ClipboardList;
  iconClassName: string;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground sm:text-sm">
          {label}
        </p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      </div>
      <Icon
        className={cn("h-5 w-5 shrink-0 sm:h-6 sm:w-6", iconClassName)}
        aria-hidden="true"
      />
    </div>
  );
}

export default function UserDemandDashboard() {
  return (
    <Suspense fallback={<DemandPageSkeleton />}>
      <UserDemandDashboardContent />
    </Suspense>
  );
}
