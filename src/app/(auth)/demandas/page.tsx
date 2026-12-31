"use client";

import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, memo } from "react";
import { 
  ClipboardList, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  Search,
  Loader2,
  Filter,
  Paperclip,
  Sparkles,
  Plus
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { DemandDetailsModal } from "@/components/demands/DemandDetailsModal";
import { CreateDemandModal } from "@/components/demands/CreateDemandModal";
import { getStatusColor, getStatusLabel } from "@/lib/utils/demand-utils";

const DemandCard = memo(({ demand, onClick }: { demand: any, onClick: () => void }) => {
  return (
    <Card 
      className="group relative bg-card/30 backdrop-blur-md border-border/40 hover:border-accent/60 transition-all duration-500 cursor-pointer overflow-hidden hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-accent/10 active:scale-[0.98]"
      onClick={onClick}
    >
      <div className={cn(
        "h-1.5 w-full transition-all duration-500 group-hover:h-2",
        demand.status === 'ATRASADA' ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.4)]' : 
        demand.status === 'FINALIZADA' ? 'bg-green-500' : 'bg-accent/40'
      )} />
      
      <CardHeader className="pb-3 pt-5">
        <div className="flex justify-between items-start mb-3">
          <Badge variant="outline" className="text-[9px] font-black uppercase tracking-widest bg-accent/5 border-accent/20 text-accent/80 px-2 py-0.5 rounded-md">
            {demand.sector.name}
          </Badge>
          <Badge variant="outline" className={cn(
            "uppercase text-[9px] font-black tracking-widest px-2.5 py-1 border-none shadow-sm", 
            getStatusColor(demand.status),
            demand.status === 'ATRASADA' && "animate-pulse"
          )}>
            {getStatusLabel(demand.status)}
          </Badge>
        </div>
        <CardTitle className="text-lg font-black tracking-tight leading-snug group-hover:text-accent transition-colors">
          {demand.client.nomeRazaoSocial}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-5 pb-6">
        <p className="text-xs font-medium text-muted-foreground/80 line-clamp-2 min-h-[32px] leading-relaxed">
          {demand.description}
        </p>
        
        <div className="flex flex-col gap-3 pt-4 border-t border-white/5">
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground/60 uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-accent/60" />
              <span>Prazo</span>
            </div>
            <div className={cn(
              "text-[11px] font-black text-right tracking-tight",
              demand.status === 'ATRASADA' ? 'text-red-500' : 'text-foreground/90'
            )}>
              {new Date(demand.deadline).toLocaleDateString('pt-BR')}
            </div>
            
            <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground/60 uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5 opacity-40" />
              <span>Abertura</span>
            </div>
            <div className="text-[11px] font-bold text-right text-muted-foreground/80 tracking-tight">
              {new Date(demand.createdAt).toLocaleDateString('pt-BR')}
            </div>
          </div>

          {demand._count?.attachments > 0 && (
            <div className="flex items-center gap-4 pt-1">
              <div className="flex items-center gap-1.5 text-[10px] text-accent font-black uppercase tracking-[0.1em]">
                <Paperclip className="w-3 h-3" /> {demand._count.attachments}
              </div>
            </div>
          )}
        </div>
      </CardContent>

      {/* Decorative background flare */}
      <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-accent/5 rounded-full blur-2xl group-hover:bg-accent/10 transition-colors duration-700" />
    </Card>
  );
});
DemandCard.displayName = "DemandCard";

function UserDemandDashboardContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const [demands, setDemands] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDemandId, setSelectedDemandId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [sectors, setSectors] = useState<any[]>([]);

  useEffect(() => {
    const demandIdFromUrl = searchParams.get("demandId");
    if (demandIdFromUrl) {
      setSelectedDemandId(demandIdFromUrl);
    }
  }, [searchParams]);

  const fetchDemands = useCallback(async (silent = false) => {
    if (!session?.user?.id) return;
    if (!silent) setLoading(true);
    try {
      const isPrivileged = session.user.role === 'ADMIN' || session.user.role === 'MASTER';
      const url = isPrivileged 
        ? '/api/demands' 
        : `/api/demands?responsibleId=${session.user.id}`;
      
      const res = await fetch(url);
      if (res.ok) setDemands(await res.json());
    } catch (error) {
      toast.error("Erro ao carregar suas demandas");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [session?.user?.id]);

  const fetchSectors = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/sectors");
      if (res.ok) setSectors(await res.json());
    } catch (error) {
      console.error("Error fetching sectors", error);
    }
  }, []);

  useEffect(() => {
    fetchDemands();
    fetchSectors();
  }, [fetchDemands, fetchSectors]);

  const handleUpdate = useCallback(() => {
    fetchDemands(true);
  }, [fetchDemands]);

  const filteredDemands = demands.filter(d => 
    d.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.client.nomeRazaoSocial.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleOpenDetails = useCallback((demand: any) => {
    setSelectedDemandId(demand.id);
  }, []);

  const handleCloseDetails = useCallback(() => {
    setSelectedDemandId(null);
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-6">
        <div className="relative">
          <Loader2 className="w-12 h-12 animate-spin text-accent" />
          <div className="absolute inset-0 w-12 h-12 bg-accent/20 blur-xl animate-pulse" />
        </div>
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-accent animate-pulse">Sincronizando</p>
          <p className="text-xs text-muted-foreground/60 font-medium tracking-tight">Preparando seu ambiente de trabalho...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 p-4 animate-in fade-in slide-in-from-bottom-4 duration-700 sm:space-y-12 sm:p-6 lg:p-10">
      <header className="flex min-w-0 flex-col items-start justify-between gap-5 lg:flex-row lg:items-center lg:gap-8">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-accent/10 border border-accent/20">
              <ClipboardList className="w-8 h-8 text-accent" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tighter leading-none sm:text-4xl">
                Minhas <span className="text-accent">Demandas</span>
              </h1>
              <p className="text-muted-foreground/80 font-medium tracking-tight mt-1">
                Produtividade e foco • {session?.user?.name}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-80 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-accent transition-colors" />
            <Input 
              placeholder="Buscar tarefas ou clientes..." 
              className="pl-12 h-12 bg-card/40 border-border/40 focus:ring-accent/20 focus:border-accent/40 rounded-2xl transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button 
            variant="outline" 
            size="icon" 
            className="h-12 w-12 border-border/40 bg-card/40 rounded-2xl hover:bg-accent/10 hover:text-accent transition-all"
          >
            <Filter className="w-4 h-4" />
          </Button>

          <Button 
            onClick={() => setIsCreateModalOpen(true)}
            className="h-12 px-6 bg-accent text-accent-foreground hover:bg-accent/90 rounded-2xl shadow-lg shadow-accent/20 gap-2 font-black uppercase tracking-widest text-[10px] active:scale-95 transition-all ml-2"
          >
            <Plus className="w-4 h-4" /> Nova Demanda
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredDemands.map((demand) => (
          <DemandCard 
            key={demand.id} 
            demand={demand} 
            onClick={() => handleOpenDetails(demand)}
          />
        ))}

        {filteredDemands.length === 0 && (
          <div className="col-span-full py-32 text-center bg-card/10 rounded-[2.5rem] border-2 border-dashed border-border/20 backdrop-blur-sm group hover:border-accent/30 transition-all duration-500">
            <div className="relative mx-auto w-24 h-24 mb-6">
              <CheckCircle2 className="w-full h-full text-accent/10 group-hover:text-accent/20 transition-colors duration-500" />
              <Sparkles className="absolute -top-2 -right-2 w-8 h-8 text-accent/20 group-hover:animate-pulse" />
            </div>
            <h3 className="text-2xl font-black tracking-tight">Tudo em dia!</h3>
            <p className="text-muted-foreground/60 font-medium mt-2 max-w-xs mx-auto">
              Você não possui demandas pendentes que correspondam aos filtros atuais.
            </p>
          </div>
        )}
      </div>

      <DemandDetailsModal 
        demandId={selectedDemandId}
        isOpen={!!selectedDemandId}
        onClose={handleCloseDetails}
        onUpdate={handleUpdate}
      />

      <CreateDemandModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleUpdate}
        sectors={sectors}
      />
    </div>
  );
}

import { Suspense } from "react";

export default function UserDemandDashboard() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-6">
        <div className="relative">
          <Loader2 className="w-12 h-12 animate-spin text-accent" />
          <div className="absolute inset-0 w-12 h-12 bg-accent/20 blur-xl animate-pulse" />
        </div>
      </div>
    }>
      <UserDemandDashboardContent />
    </Suspense>
  );
}
