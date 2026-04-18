"use client";

import Link from "next/link";
import { Edit, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatCNPJ } from "@/lib/utils/formatters";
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

export function ClientList({ clients, isLoading }: ClientListProps) {
  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Carregando clientes...">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (clients.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Nenhum cliente encontrado"
        description="Cadastre o primeiro cliente para começar."
      />
    );
  }

  return (
    <div className="rounded-xl glass border-border/50 overflow-hidden shadow-sm">
      <ul role="list" className="divide-y divide-border/50">
        {clients.map((client) => (
          <li
            key={client.id}
            className="group flex items-center justify-between gap-4 px-5 py-4 hover:bg-accent/[0.03] transition-all duration-300 interactive"
          >
            <div className="flex items-start gap-4 min-w-0">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent/10 border border-accent/20 shrink-0 text-accent font-bold text-sm glow-sm transition-transform group-hover:scale-110">
                {client.nomeRazaoSocial.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate text-foreground/90 group-hover:text-accent transition-colors">
                  {client.nomeRazaoSocial}
                </p>
                <p className="text-xs font-mono text-muted-foreground/80 mt-0.5">{formatCNPJ(client.cnpj)}</p>
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-border" />
                  {client.responsibleUser.name}
                  {client._count !== undefined && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-border" />
                      {client._count.documents} documentos
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
              <Badge variant={client.isActive ? "success" : "outline"} className={client.isActive ? "bg-accent/20 text-accent border-accent/30" : ""}>
                {client.isActive ? "Ativo" : "Inativo"}
              </Badge>
              <Button variant="ghost" size="sm" render={<Link href={`/clientes/${client.id}`} />} className="h-8 hover:bg-accent/10 hover:text-accent" aria-label={`Ver ${client.nomeRazaoSocial}`}>
                <Eye className="w-4 h-4 mr-1.5" aria-hidden="true" /> Ver
              </Button>
              <Button variant="ghost" size="sm" render={<Link href={`/clientes/${client.id}?edit=1`} />} className="h-8 hover:bg-accent/10 hover:text-accent" aria-label={`Editar ${client.nomeRazaoSocial}`}>
                <Edit className="w-4 h-4 mr-1.5" aria-hidden="true" /> Editar
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
