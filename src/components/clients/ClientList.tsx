"use client";

import { memo } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle } from "lucide-react";
import { ClientRow } from "./ClientRow";

interface ClientListProps {
  clients: any[];
  isLoading?: boolean;
}

export function ClientList({ clients, isLoading }: ClientListProps) {
  if (isLoading) {
    return (
      <div className="border border-border/40 rounded-2xl overflow-hidden bg-card/30 backdrop-blur-md">
        <div className="p-8 space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="border border-border/40 rounded-2xl overflow-hidden bg-card/30 backdrop-blur-md shadow-2xl shadow-black/5 animate-in fade-in duration-500">
      <Table>
        <TableHeader className="bg-white/[0.02]">
          <TableRow className="hover:bg-transparent border-border/40 h-12">
            <TableHead className="pl-6 font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Cliente</TableHead>
            <TableHead className="font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Responsável</TableHead>
            <TableHead className="text-center font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Documentos</TableHead>
            <TableHead className="text-center font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Status</TableHead>
            <TableHead className="text-right pr-6 font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client) => (
            <ClientRow key={client.id} client={client} />
          ))}
          
          {clients.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="h-48 text-center text-muted-foreground">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 rounded-full bg-accent/5 flex items-center justify-center mb-2">
                    <AlertCircle className="w-8 h-8 opacity-20 text-accent" />
                  </div>
                  <p className="text-sm font-bold tracking-tight">Nenhum cliente encontrado.</p>
                  <p className="text-xs opacity-60">Ajuste seus filtros ou cadastre um novo cliente.</p>
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export const MemoizedClientList = memo(ClientList);
