"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
} from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import { DemandList } from "@/components/demands/DemandList";
import { CreateDemandModal } from "@/components/demands/CreateDemandModal";
import { DemandDetailsModal } from "@/components/demands/DemandDetailsModal";
import { SectorPortfolioManager } from "@/components/sectors/SectorPortfolioManager";
import { SectorMemberManager } from "@/components/sectors/SectorMemberManager";

export default function SetoresPage() {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  const [sectors, setSectors] = useState<any[]>([]);
  const [demands, setDemands] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newSectorName, setNewSectorName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isDemandModalOpen, setIsDemandModalOpen] = useState(false);
  const [selectedDemandId, setSelectedDemandId] = useState<string | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedSector, setSelectedSector] = useState<any | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "details">("list");

  const fetchSectors = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/sectors");
      const data = await res.json();
      if (res.ok) setSectors(data);
    } catch (error) {
      toast.error("Erro ao carregar setores");
    }
  }, []);

  const fetchDemands = useCallback(async () => {
    try {
      const res = await fetch("/api/demands");
      const data = await res.json();
      if (res.ok) setDemands(data);
    } catch (error) {
      toast.error("Erro ao carregar demandas");
    }
  }, []);

  const initData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchSectors(), fetchDemands()]);
    setLoading(false);
  }, [fetchSectors, fetchDemands]);

  const handleGerenciar = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/sectors/${id}`);
      const data = await res.json();
      if (res.ok) {
        setSelectedSector(data);
        setViewMode("details");
      } else {
        toast.error("Erro ao carregar detalhes do setor");
      }
    } catch (error) {
      toast.error("Erro ao carregar detalhes do setor");
    } finally {
      setLoading(false);
    }
  }, []);

  const { isAdmin, status: permissionStatus } = usePermissions();
  
  useEffect(() => {
    if (sessionStatus === "unauthenticated") router.push("/login");
    if (permissionStatus === "authenticated" && !isAdmin) {
      toast.error("Você não tem permissão para acessar esta página");
      router.push("/dashboard");
    }
    if (sessionStatus === "authenticated" && isAdmin) initData();
  }, [sessionStatus, permissionStatus, isAdmin, router, initData]);

  const handleCreateSector = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectorName.trim()) return;

    setIsCreating(true);
    try {
      const res = await fetch("/api/admin/sectors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSectorName }),
      });

      if (res.ok) {
        toast.success("Setor criado com sucesso!");
        setNewSectorName("");
        fetchSectors();
      } else {
        throw new Error();
      }
    } catch (error) {
      toast.error("Erro ao criar setor");
    } finally {
      setIsCreating(false);
    }
  }, [newSectorName, fetchSectors]);

  const handleViewDetails = useCallback((id: string) => {
    setSelectedDemandId(id);
    setIsDetailsOpen(true);
  }, []);

  if (loading && sectors.length === 0) {
    return (
      <PageContainer title="Setores" description="Carregando estrutura organizacional...">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Gestão de Setores & Demandas"
      description="Controle a estrutura organizacional e o fluxo de trabalho dos clientes."
    >
      <Tabs defaultValue="setores" className="space-y-6">
        <TabsList className="bg-card/30 border-border/40 p-1">
          <TabsTrigger value="setores" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <Layers className="w-4 h-4 mr-2" />
            Setores
          </TabsTrigger>
          <TabsTrigger value="demandas" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <Briefcase className="w-4 h-4 mr-2" />
            Demandas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="setores" className="space-y-6">
          {viewMode === "list" ? (
            <>
              <Card className="bg-card/30 backdrop-blur-md border-border/50 overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-accent/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Plus className="w-5 h-5 text-accent" />
                    Novo Setor
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateSector} className="flex gap-3">
                    <Input
                      placeholder="Ex: Fiscal Pernambuco, Contábil Simples..."
                      value={newSectorName}
                      onChange={(e) => setNewSectorName(e.target.value)}
                      className="bg-muted/50 border-input focus:border-accent/50 transition-all"
                    />
                    <Button 
                      type="submit" 
                      disabled={isCreating || !newSectorName.trim()}
                      className="bg-accent text-accent-foreground hover:bg-accent-dim min-w-[120px]"
                    >
                      {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar Setor"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sectors.map((sector) => (
                  <Card 
                    key={sector.id} 
                    className="bg-card/20 backdrop-blur-sm border-border/40 hover:border-accent/30 transition-all group cursor-pointer"
                  >
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div className="p-2 rounded-lg bg-accent/10 text-accent group-hover:bg-accent group-hover:text-accent-foreground transition-all">
                          <Layers className="w-5 h-5" />
                        </div>
                        <Badge variant="outline" className="bg-muted/50 border-border/30 text-[10px]">
                          ID: {sector.id.slice(0, 8)}
                        </Badge>
                      </div>
                      <CardTitle className="mt-4 text-xl group-hover:text-accent transition-colors">
                        {sector.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4 mt-2">
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Usuários</p>
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-accent/70" />
                            <span className="text-lg font-semibold">{sector._count?.users || 0}</span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Carteiras</p>
                          <div className="flex items-center gap-2">
                            <Briefcase className="w-4 h-4 text-accent/70" />
                            <span className="text-lg font-semibold">{sector._count?.portfolios || 0}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="mt-6 flex items-center justify-between pt-4 border-t border-border/20">
                        <div className="flex items-center gap-1 text-xs text-success">
                          <TrendingUp className="w-3 h-3" />
                          <span>Ativo</span>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-8 text-xs gap-1 hover:bg-accent/10"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGerenciar(sector.id);
                          }}
                        >
                          Gerenciar <ChevronRight className="w-3 h-3" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                
                {sectors.length === 0 && !loading && (
                  <div className="col-span-full py-12 text-center border-2 border-dashed border-border/30 rounded-xl">
                    <Layers className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                    <p className="text-muted-foreground text-sm">Nenhum setor cadastrado ainda.</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center gap-4">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setViewMode("list")}
                  className="hover:bg-accent/10"
                >
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                  <h2 className="text-2xl font-bold">{selectedSector?.name}</h2>
                  <p className="text-sm text-muted-foreground">Gestão de carteiras e membros do setor</p>
                </div>
              </div>

              <SectorPortfolioManager 
                sector={selectedSector} 
                onUpdate={() => handleGerenciar(selectedSector.id)} 
              />

              <div className="pt-6 border-t border-border/20">
                <SectorMemberManager 
                  sectorId={selectedSector.id}
                  onUpdate={() => handleGerenciar(selectedSector.id)}
                />
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="demandas" className="space-y-6">
          <div className="flex justify-between items-center">
            <div className="space-y-1">
              <h3 className="text-xl font-bold">Fluxo de Demandas</h3>
              <p className="text-sm text-muted-foreground">Gerencie as tarefas e prazos dos seus setores.</p>
            </div>
            <Button 
              onClick={() => setIsDemandModalOpen(true)}
              className="bg-accent text-accent-foreground hover:bg-accent/80 gap-2"
            >
              <Plus className="w-4 h-4" /> Nova Demanda
            </Button>
          </div>

          <DemandList 
            demands={demands} 
            onViewDetails={handleViewDetails} 
          />
        </TabsContent>
      </Tabs>

      <CreateDemandModal 
        isOpen={isDemandModalOpen}
        onClose={() => setIsDemandModalOpen(false)}
        onSuccess={fetchDemands}
        sectors={sectors}
      />

      <DemandDetailsModal
        demandId={selectedDemandId}
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        onUpdate={fetchDemands}
      />
    </PageContainer>
  );
}

