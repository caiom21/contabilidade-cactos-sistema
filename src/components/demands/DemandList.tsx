import { useState, useMemo, memo, useCallback } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Search, 
  Eye, 
  Calendar,
  User,
  AlertCircle,
  Filter,
  Paperclip
} from "lucide-react";
import { DemandStatus } from "@prisma/client";
import { formatDemandCode, getStatusColor, getStatusLabel } from "@/lib/utils/demand-utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface DemandListProps {
  demands: any[];
  onViewDetails: (id: string) => void;
}

const DemandRow = memo(({ demand, onViewDetails }: { demand: any, onViewDetails: (id: string) => void }) => {
  return (
    <TableRow className="border-border/40 hover:bg-white/5 transition-all duration-300 group">
      <TableCell className="font-mono text-[11px] font-black text-accent/80 tracking-wider">
        {formatDemandCode(demand.code)}
      </TableCell>
      <TableCell className="py-3">
        <div className="space-y-1">
          <p className="font-bold text-sm leading-none tracking-tight group-hover:text-accent transition-colors">
            {demand.client.nomeRazaoSocial}
          </p>
          <p className="text-[11px] text-muted-foreground/80 line-clamp-1">
            {demand.description}
          </p>
          {demand._count?.attachments > 0 && (
            <div className="flex items-center gap-3 mt-1.5">
              <span className="flex items-center gap-1 text-[10px] text-accent font-black uppercase tracking-widest" title="Anexos">
                <Paperclip className="w-3 h-3" /> {demand._count.attachments}
              </span>
            </div>
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex -space-x-2">
          {demand.assignees?.map((assignment: any) => (
            <div 
              key={assignment.id} 
              className={cn(
                "w-7 h-7 rounded-full border-2 border-background flex items-center justify-center ring-1 ring-white/5",
                assignment.acceptedAt ? "bg-green-500/10 text-green-500" : "bg-accent/10 text-accent"
              )}
              title={`${assignment.user.name} (${assignment.acceptedAt ? 'Aceito' : 'Pendente'})`}
            >
              <User className="w-3 h-3" />
            </div>
          ))}
          {(!demand.assignees || demand.assignees.length === 0) && (
            <span className="text-[10px] text-muted-foreground/60 italic font-medium">Sem atribuição</span>
          )}
        </div>
      </TableCell>
      <TableCell className="text-center">
        <Badge 
          variant="outline" 
          className={cn(
            "uppercase text-[9px] font-black tracking-[0.12em] px-2.5 py-0.5 border-none shadow-sm", 
            getStatusColor(demand.status),
            demand.status === 'ATRASADA' && "animate-pulse"
          )}
        >
          {getStatusLabel(demand.status)}
        </Badge>
      </TableCell>
      <TableCell className="text-center">
        <div className={cn(
          "flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-tight",
          demand.status === 'ATRASADA' ? "text-red-500" : "text-muted-foreground/80"
        )}>
          <Calendar className="w-3.5 h-3.5 opacity-70" />
          {format(new Date(demand.deadline), "dd/MM/yy", { locale: ptBR })}
        </div>
      </TableCell>
      <TableCell className="text-right">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => onViewDetails(demand.id)}
          className="h-8 w-8 p-0 hover:bg-accent/15 hover:text-accent rounded-full transition-all duration-300"
        >
          <Eye className="w-4 h-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
});

DemandRow.displayName = "DemandRow";

export function DemandList({ demands, onViewDetails }: DemandListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const handleViewDetails = useCallback((id: string) => {
    onViewDetails(id);
  }, [onViewDetails]);

  const filteredDemands = useMemo(() => {
    return demands.filter((demand) => {
      const matchesSearch = 
        demand.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        demand.client.nomeRazaoSocial.toLowerCase().includes(searchTerm.toLowerCase()) ||
        formatDemandCode(demand.code).includes(searchTerm);
      
      const matchesStatus = statusFilter === "ALL" || demand.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
  }, [demands, searchTerm, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between px-1">
        <div className="relative flex-1 w-full max-w-md group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-accent transition-colors" />
          <Input
            placeholder="Buscar por cliente ou descrição..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-11 bg-card/40 border-border/40 focus:border-accent/40 focus:ring-accent/10 transition-all rounded-xl h-11"
          />
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 px-3 py-2 bg-card/40 border border-border/40 rounded-xl">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-xs font-bold uppercase tracking-wider outline-none cursor-pointer pr-2"
            >
              <option value="ALL">Todos os Status</option>
              {Object.values(DemandStatus).map((status) => (
                <option key={status} value={status} className="bg-card text-foreground">
                  {getStatusLabel(status)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="border border-border/40 rounded-2xl overflow-hidden bg-card/30 backdrop-blur-md shadow-2xl shadow-black/5">
        <Table>
          <TableHeader className="bg-white/[0.02]">
            <TableRow className="hover:bg-transparent border-border/40 h-12">
              <TableHead className="w-[110px] font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70 pl-6">Cód.</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Cliente / Descrição</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Responsáveis</TableHead>
              <TableHead className="text-center font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Status</TableHead>
              <TableHead className="text-center font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Prazo</TableHead>
              <TableHead className="text-right font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70 pr-6">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDemands.map((demand) => (
              <DemandRow 
                key={demand.id} 
                demand={demand} 
                onViewDetails={handleViewDetails} 
              />
            ))}
            {filteredDemands.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="h-48 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-3 animate-in fade-in zoom-in-95 duration-500">
                    <div className="w-16 h-16 rounded-full bg-accent/5 flex items-center justify-center mb-2">
                      <AlertCircle className="w-8 h-8 opacity-20 text-accent" />
                    </div>
                    <p className="text-sm font-medium">Nenhuma demanda encontrada.</p>
                    <p className="text-xs opacity-60">Ajuste seus filtros ou busque por outro termo.</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
