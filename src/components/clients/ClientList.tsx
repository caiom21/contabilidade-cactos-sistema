"use client";

import Link from "next/link";
import { Edit, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatCNPJ } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils";
import { Users } from "lucide-react";
import type { Client, User } from "@prisma/client";

type ClientWithUser = Client & {
  responsibleUser: Pick<User, "id" | "name">;
  _count?: { documents: number };
};

interface ClientListProps {
  clients: ClientWithUser[];
  isLoading?: boolean;
}

import { AdaptiveTable } from "@/components/ui/adaptive-table";

export function ClientList({ clients, isLoading }: ClientListProps) {
  const columns = [
    {
      header: "Cliente",
      accessorKey: "nomeRazaoSocial",
      cell: (client: ClientWithUser) => (
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 text-primary font-bold text-xs shrink-0 transition-transform hover:rotate-6">
            {client.nomeRazaoSocial.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate text-foreground group-hover:text-primary transition-colors">
              {client.nomeRazaoSocial}
            </p>
            <p className="text-[10px] font-mono text-muted-foreground uppercase">{formatCNPJ(client.cnpj)}</p>
          </div>
        </div>
      ),
    },
    {
      header: "Responsável",
      accessorKey: "responsibleUser.name",
      cell: (client: ClientWithUser) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium truncate">{client.responsibleUser.name}</span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-tight">Atribuído</span>
        </div>
      ),
    },
    {
      header: "Contagem",
      accessorKey: "_count.documents",
      cell: (client: ClientWithUser) => (
        <Badge variant="outline" className="bg-muted/30 border-border/10 text-[10px] py-0 h-5">
          {client._count?.documents ?? 0} Docs
        </Badge>
      ),
    },
    {
      header: "Status",
      accessorKey: "isActive",
      cell: (client: ClientWithUser) => (
        <Badge 
          variant={client.isActive ? "success" : "outline"} 
          className={cn(
            "text-[10px] h-5",
            client.isActive ? "bg-primary/20 text-primary border-primary/30" : "bg-muted/50"
          )}
        >
          {client.isActive ? "ATIVO" : "INATIVO"}
        </Badge>
      ),
    },
    {
      header: "Ações",
      accessorKey: "actions",
      className: "text-right",
      cell: (client: ClientWithUser) => (
        <div className="flex items-center justify-end gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            render={<Link href={`/clientes/${client.id}`} />} 
            className="h-8 w-8 hover:bg-primary/10 hover:text-primary transition-colors interactive"
            aria-label={`Ver ${client.nomeRazaoSocial}`}
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            render={<Link href={`/clientes/${client.id}?edit=1`} />} 
            className="h-8 w-8 hover:bg-primary/10 hover:text-primary transition-colors interactive"
            aria-label={`Editar ${client.nomeRazaoSocial}`}
          >
            <Edit className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdaptiveTable
      data={clients}
      columns={columns}
      isLoading={isLoading}
      onRowClick={(client) => {/* Optional navigation */}}
      emptyMessage="Nenhum cliente encontrado."
    />
  );
}
