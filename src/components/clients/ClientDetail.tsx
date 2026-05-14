import Link from "next/link";
import { Eye, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/documents/StatusBadge";
import { formatDate, formatCNPJ } from "@/lib/utils/formatters";
import type { Client, User, Document } from "@prisma/client";

import { AdaptiveText } from "@/components/ui/AdaptiveText";
import { A1CertificateManager } from "./A1CertificateManager";
import { NcmRulesManager } from "./NcmRulesManager";

type ClientWithRelations = Client & {
  responsibleUser: Pick<User, "id" | "name" | "role">;
  documents: Pick<Document, "id" | "fileName" | "documentType" | "status" | "dueDate" | "createdAt">[];
  digitalCertificate?: any;
  _count: { documents: number };
};

interface ClientDetailProps {
  client: ClientWithRelations;
}

export function ClientDetail({ client }: ClientDetailProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{client.nomeRazaoSocial}</h2>
          {client.nomeFantasia && (
            <p className="text-muted-foreground text-sm">{client.nomeFantasia}</p>
          )}
          <p className="text-sm font-mono text-muted-foreground mt-1">{formatCNPJ(client.cnpj)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={client.isActive ? "success" : "outline"}>
            {client.isActive ? "Ativo" : "Inativo"}
          </Badge>
          <Button variant="outline" size="sm" render={<Link href={`/clientes/${client.id}?edit=1`} />}>
            <Edit className="w-4 h-4 mr-1.5" aria-hidden="true" /> Editar
          </Button>
        </div>
      </div>

      {/* Info grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-xl border border-border bg-card">
        {client.email && (
          <div className="flex flex-col gap-0.5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">E-mail</p>
            <p className="text-sm font-medium break-all">{client.email}</p>
          </div>
        )}
        {client.telefone && (
          <div className="flex flex-col gap-0.5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Telefone</p>
            <p className="text-sm font-medium">{client.telefone}</p>
          </div>
        )}
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Contador responsável</p>
          <p className="text-sm font-medium">{client.responsibleUser.name}</p>
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Documentos</p>
          <p className="text-sm font-medium">{client._count.documents}</p>
        </div>
      </div>

      {/* A1 Certificate Management */}
      <A1CertificateManager clientId={client.id} certificate={client.digitalCertificate} />

      {/* Golden Rules (NCM Overrides) */}
      <NcmRulesManager clientId={client.id} />

      {/* Recent documents */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-base">Documentos recentes</h3>
          <Button variant="ghost" size="sm" render={<Link href={`/documentos?clientId=${client.id}`} />}>
            <Eye className="w-4 h-4 mr-1.5" aria-hidden="true" /> Ver todos
          </Button>
        </div>
        <ul className="space-y-2">
          {client.documents.map((doc) => (
            <li key={doc.id}>
              <Link
                href={`/documentos/${doc.id}`}
                className="flex items-center justify-between gap-4 p-3 rounded-lg border border-border hover:bg-muted transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <AdaptiveText
                    text={doc.fileName}
                    variant="middle"
                    tailChars={16}
                    bare
                    className="text-sm font-medium"
                  />
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {doc.documentType} · {formatDate(doc.dueDate)}
                  </p>
                </div>
                <StatusBadge status={doc.status} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
