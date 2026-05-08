"use client";

import { memo } from "react";
import Link from "next/link";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Edit, User, FileText } from "lucide-react";
import { formatCNPJ } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils";

interface ClientRowProps {
  client: any;
}

export const ClientRow = memo(({ client }: ClientRowProps) => {
  return (
    <TableRow className="border-border/40 hover:bg-white/5 transition-all duration-300 group">
      <TableCell className="pl-6 py-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 text-accent font-black text-xs shrink-0 transition-transform group-hover:rotate-6 shadow-lg shadow-accent/5">
            {client.nomeRazaoSocial.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="font-bold text-sm tracking-tight truncate text-foreground group-hover:text-accent transition-colors">
              {client.nomeRazaoSocial}
            </p>
            <p className="text-[10px] font-black font-mono text-muted-foreground/60 uppercase tracking-widest">
              {formatCNPJ(client.cnpj)}
            </p>
          </div>
        </div>
      </TableCell>
      
      <TableCell>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
            <User className="w-3.5 h-3.5 text-muted-foreground/70" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold tracking-tight">{client.responsibleUser?.name || "Sem responsável"}</span>
            <span className="text-[9px] font-black uppercase tracking-wider text-muted-foreground/40">Responsável</span>
          </div>
        </div>
      </TableCell>

      <TableCell className="text-center">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10">
          <FileText className="w-3 h-3 text-accent/60" />
          <span className="text-[10px] font-black text-muted-foreground/80">{client._count?.documents ?? 0}</span>
        </div>
      </TableCell>

      <TableCell className="text-center">
        <Badge 
          variant="outline" 
          className={cn(
            "uppercase text-[9px] font-black tracking-[0.12em] px-2.5 py-0.5 border-none shadow-sm", 
            client.isActive 
              ? "bg-emerald-500/10 text-emerald-500" 
              : "bg-muted/10 text-muted-foreground/60"
          )}
        >
          {client.isActive ? "Ativo" : "Inativo"}
        </Badge>
      </TableCell>

      <TableCell className="text-right pr-6">
        <div className="flex items-center justify-end gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            render={<Link href={`/clientes/${client.id}`} />}
            className="h-8 w-8 rounded-full hover:bg-accent/15 hover:text-accent transition-all"
          >
            <Eye className="w-4 h-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            render={<Link href={`/clientes/${client.id}?edit=1`} />}
            className="h-8 w-8 rounded-full hover:bg-accent/15 hover:text-accent transition-all"
          >
            <Edit className="w-4 h-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
});

ClientRow.displayName = "ClientRow";
