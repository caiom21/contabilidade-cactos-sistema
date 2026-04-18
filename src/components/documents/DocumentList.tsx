"use client";

import Link from "next/link";
import { Eye, Download, Trash2, FileText, Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "./StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatFileSize } from "@/lib/utils/formatters";
import type { Document, Client, User, DocumentType, DocumentStatus } from "@prisma/client";

type DocumentWithRelations = Document & {
  client: Pick<Client, "id" | "nomeRazaoSocial" | "cnpj">;
  uploadedBy: Pick<User, "id" | "name">;
  category?: { id: string; code: string; name: string; level: number } | null;
};

interface DocumentListProps {
  documents: DocumentWithRelations[];
  isLoading?: boolean;
  selected: string[];
  onToggleSelect: (id: string) => void;
  onToggleAll: () => void;
  onDelete?: (id: string) => void;
}

export function DocumentList({
  documents,
  isLoading,
  selected,
  onToggleSelect,
  onToggleAll,
  onDelete,
}: DocumentListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Carregando documentos...">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Nenhum documento encontrado"
        description="Tente ajustar os filtros ou faça o upload de um novo documento."
      />
    );
  }

  const allSelected = documents.length > 0 && selected.length === documents.length;

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <Table role="grid">
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <Checkbox
                checked={allSelected}
                onCheckedChange={onToggleAll}
                aria-label="Selecionar todos"
              />
            </TableHead>
            <TableHead scope="col">Documento</TableHead>
            <TableHead scope="col">Cliente</TableHead>
            <TableHead scope="col">Categoria</TableHead>
            <TableHead scope="col">Vencimento</TableHead>
            <TableHead scope="col">Status</TableHead>
            <TableHead scope="col" className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((doc) => (
            <TableRow key={doc.id} data-selected={selected.includes(doc.id)}>
              <TableCell>
                <Checkbox
                  checked={selected.includes(doc.id)}
                  onCheckedChange={() => onToggleSelect(doc.id)}
                  aria-label={`Selecionar ${doc.fileName}`}
                />
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <div>
                    <p className="text-sm font-medium truncate max-w-[200px]">{doc.fileName}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(doc.fileSize)}</p>
                  </div>
                  {doc.archived && (
                    <Badge variant="outline" className="text-xs bg-muted/50 shrink-0">
                      <Archive className="w-3 h-3 mr-1" aria-hidden="true" />
                      Arquivado
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <div>
                  <p className="text-sm truncate max-w-[160px]">{doc.client.nomeRazaoSocial}</p>
                  <p className="text-xs text-muted-foreground font-mono">{doc.client.cnpj}</p>
                </div>
              </TableCell>
              <TableCell>
                {doc.category ? (
                  <div>
                    <p className="text-sm">{doc.category.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{doc.category.code}</p>
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell>
                <span className="text-sm">{formatDate(doc.dueDate)}</span>
              </TableCell>
              <TableCell>
                <StatusBadge status={doc.status} />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-1">
                  <Button variant="ghost" size="icon" render={<Link href={`/documentos/${doc.id}`} />} aria-label={`Ver ${doc.fileName}`}>
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Baixar ${doc.fileName}`}>
                    <Download className="w-4 h-4" aria-hidden="true" />
                  </Button>
                  {onDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      aria-label={`Excluir ${doc.fileName}`}
                      onClick={() => onDelete(doc.id)}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
