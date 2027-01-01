"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  Users,
  Briefcase,
  Layers,
  ChevronRight,
  TrendingUp,
  ArrowLeft,
  Search,
  RefreshCw,
} from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import { canAccessPage } from "@/lib/permissions/page-access";
import { SectorPortfolioManager } from "@/components/sectors/SectorPortfolioManager";
import { SectorMemberManager } from "@/components/sectors/SectorMemberManager";

interface SectorSummary {
  id: string;
  name: string;
  isActive: boolean;
  _count: {
    users: number;
    portfolios: number;
  };
}

interface SectorDetails extends SectorSummary {
  portfolios: Array<{
    id: string;
    name: string;
    description: string | null;
    owner: { name: string };
    _count: { clients: number; members: number };
  }>;
}

export default function SetoresPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading: permissionsLoading,
    role,
  } = usePermissions();
  const canManageSectors = canAccessPage(role, "/setores");
  const [sectors, setSectors] = useState<SectorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newSectorName, setNewSectorName] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [selectedSector, setSelectedSector] = useState<SectorDetails | null>(
    null
  );
  const [viewMode, setViewMode] = useState<"list" | "details">("list");

  const fetchSectors = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/sectors");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível carregar os setores.");
      }
      if (!Array.isArray(data)) {
        throw new Error(
          "A resposta do servidor não contém uma lista de setores."
        );
      }
      setLoadError(null);
      setSectors(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Erro ao carregar setores.";
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const initData = useCallback(async () => {
    setLoading(true);
    await fetchSectors();
  }, [fetchSectors]);

  const handleGerenciar = useCallback(async (id: string) => {
    setDetailsLoading(true);
    try {
      const res = await fetch(`/api/admin/sectors/${id}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao carregar detalhes do setor.");
      }
      setSelectedSector(data);
      setViewMode("details");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Erro ao carregar detalhes do setor."
      );
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!permissionsLoading && !isAuthenticated) router.replace("/login");
    if (!permissionsLoading && isAuthenticated && !canManageSectors) {
      toast.error("Você não tem permissão para acessar esta página");
      router.replace("/dashboard");
    }
    if (!permissionsLoading && isAuthenticated && canManageSectors) {
      void fetchSectors();
    }
  }, [
    permissionsLoading,
    isAuthenticated,
    canManageSectors,
    router,
    fetchSectors,
  ]);

  const handleCreateSector = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const name = newSectorName.trim();
      if (!name) return;

      setIsCreating(true);
      try {
        const res = await fetch("/api/admin/sectors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });

        const result = await res.json();
        if (!res.ok) {
          throw new Error(result.error || "Erro ao criar setor.");
        }
        toast.success("Setor criado com sucesso!");
        setNewSectorName("");
        await fetchSectors();
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Erro ao criar setor."
        );
      } finally {
        setIsCreating(false);
      }
    },
    [newSectorName, fetchSectors]
  );

  const filteredSectors = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase("pt-BR");
    return sectors.filter((sector) =>
      sector.name.toLocaleLowerCase("pt-BR").includes(query)
    );
  }, [sectors, searchTerm]);

  const totalMembers = sectors.reduce(
    (total, sector) => total + sector._count.users,
    0
  );
  const totalPortfolios = sectors.reduce(
    (total, sector) => total + sector._count.portfolios,
    0
  );

  if (permissionsLoading || (!isAuthenticated && loading)) {
    return (
      <PageContainer
        title="Setores"
        description="Carregando estrutura organizacional..."
      >
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-accent" />
        </div>
      </PageContainer>
    );
  }

  if (!canManageSectors) return null;

  if (loading && sectors.length === 0) {
    return (
      <PageContainer
        title="Setores"
        description="Carregando estrutura organizacional..."
      >
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-accent" />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Gestão de Estrutura"
      description="Controle os setores operacionais, carteiras e membros da organização."
    >
      <div className="space-y-6">
        {viewMode === "list" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="border-border/50 bg-card/40">
                <CardContent className="flex items-center gap-3 p-4">
                  <Layers className="h-5 w-5 text-accent" />
                  <div>
                    <p className="text-xs text-muted-foreground">Setores</p>
                    <p className="text-xl font-semibold tabular-nums">
                      {sectors.length}
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-border/50 bg-card/40">
                <CardContent className="flex items-center gap-3 p-4">
                  <Users className="h-5 w-5 text-accent" />
                  <div>
                    <p className="text-xs text-muted-foreground">Membros</p>
                    <p className="text-xl font-semibold tabular-nums">
                      {totalMembers}
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-border/50 bg-card/40">
                <CardContent className="flex items-center gap-3 p-4">
                  <Briefcase className="h-5 w-5 text-accent" />
                  <div>
                    <p className="text-xs text-muted-foreground">Carteiras</p>
                    <p className="text-xl font-semibold tabular-nums">
                      {totalPortfolios}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="relative overflow-hidden border-border/50 bg-card/30 backdrop-blur-md">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-accent/5 to-transparent" />
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Plus className="h-5 w-5 text-accent" />
                  Novo setor
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleCreateSector}
                  className="flex flex-col gap-3 sm:flex-row"
                >
                  <Input
                    id="new-sector-name"
                    maxLength={100}
                    required
                    placeholder="Ex: Fiscal Pernambuco, Contábil Simples..."
                    value={newSectorName}
                    onChange={(e) => setNewSectorName(e.target.value)}
                    className="min-w-0 flex-1 bg-muted/50 transition-all focus:border-accent/50"
                  />
                  <Button
                    type="submit"
                    disabled={isCreating || !newSectorName.trim()}
                    className="min-h-10 min-w-32 bg-accent text-accent-foreground hover:bg-accent-dim"
                  >
                    {isCreating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Criar setor"
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Setores cadastrados</h2>
                <p className="text-sm text-muted-foreground">
                  {filteredSectors.length} de {sectors.length} setores
                </p>
              </div>
              <div className="flex w-full gap-2 sm:max-w-md">
                <div className="group relative min-w-0 flex-1">
                  <Search
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-accent"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    aria-label="Pesquisar setores"
                    placeholder="Pesquisar setor pelo nome..."
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    className="h-10 pl-9"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Atualizar setores"
                  title="Atualizar setores"
                  disabled={loading}
                  onClick={initData}
                >
                  <RefreshCw
                    className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"}
                  />
                </Button>
              </div>
            </div>

            {loadError && sectors.length === 0 ? (
              <Card className="border-destructive/30 bg-destructive/5">
                <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
                  <p className="text-sm text-destructive">{loadError}</p>
                  <Button type="button" variant="outline" onClick={initData}>
                    Tentar novamente
                  </Button>
                </CardContent>
              </Card>
            ) : filteredSectors.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredSectors.map((sector) => (
                  <Card
                    key={sector.id}
                    className="group border-border/40 bg-card/30 backdrop-blur-sm transition-colors hover:border-accent/30"
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">
                          <Layers className="h-5 w-5" />
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            sector.isActive
                              ? "border-accent/30 bg-accent/5 text-accent"
                              : "border-border/50 text-muted-foreground"
                          }
                        >
                          {sector.isActive ? "Ativo" : "Inativo"}
                        </Badge>
                      </div>
                      <CardTitle className="mt-3 break-words text-xl transition-colors group-hover:text-accent">
                        {sector.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Membros
                          </p>
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-accent/70" />
                            <span className="text-lg font-semibold tabular-nums">
                              {sector._count.users}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Carteiras
                          </p>
                          <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-accent/70" />
                            <span className="text-lg font-semibold tabular-nums">
                              {sector._count.portfolios}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="mt-5 flex items-center justify-between border-t border-border/30 pt-3">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                          <span>ID {sector.id.slice(0, 8)}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-9 gap-1 hover:bg-accent/10"
                          aria-label={`Gerenciar setor ${sector.name}`}
                          disabled={detailsLoading}
                          onClick={() => handleGerenciar(sector.id)}
                        >
                          {detailsLoading ? "Abrindo..." : "Gerenciar"}
                          <ChevronRight
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : sectors.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-border/40 py-12 text-center">
                <Layers className="mx-auto mb-4 h-12 w-12 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  Nenhum setor cadastrado ainda. Crie o primeiro acima.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-border/40 py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  Nenhum setor corresponde à pesquisa.
                </p>
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setSearchTerm("")}
                >
                  Limpar pesquisa
                </Button>
              </div>
            )}
          </>
        ) : selectedSector ? (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex flex-wrap items-center gap-4">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Voltar para setores"
                onClick={() => setViewMode("list")}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="min-w-0 flex-1">
                <h2 className="break-words text-2xl font-bold">
                  {selectedSector.name}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Gerencie carteiras e membros deste setor.
                </p>
              </div>
              <Badge
                variant="outline"
                className={
                  selectedSector.isActive
                    ? "border-accent/30 bg-accent/5 text-accent"
                    : "border-border/50 text-muted-foreground"
                }
              >
                {selectedSector.isActive ? "Ativo" : "Inativo"}
              </Badge>
            </div>

            {detailsLoading ? (
              <div className="flex justify-center p-8" role="status">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
              </div>
            ) : (
              <>
                <SectorPortfolioManager
                  sector={selectedSector}
                  onUpdate={() => handleGerenciar(selectedSector.id)}
                />
                <div className="border-t border-border/30 pt-6">
                  <SectorMemberManager
                    sectorId={selectedSector.id}
                    onUpdate={() => handleGerenciar(selectedSector.id)}
                  />
                </div>
              </>
            )}
          </div>
        ) : null}
      </div>
    </PageContainer>
  );
}
