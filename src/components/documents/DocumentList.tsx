"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, Download, Trash2, FileText, Archive, Zap, ShieldCheck } from "lucide-react";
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
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "./StatusBadge";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatFileSize } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils";
import { ExtractionReviewModal } from "./ExtractionReviewModal";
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

import { AdaptiveTable } from "@/components/ui/adaptive-table";

export function DocumentList({
  documents,
  isLoading,
  selected,
  onToggleSelect,
  onToggleAll,
  onDelete,
}: DocumentListProps) {
  const queryClient = useQueryClient();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewData, setReviewData] = useState<any>(null);
  const [reviewStatus, setReviewStatus] = useState<"OK" | "METADATA_MISMATCH" | "DUPLICATE">("OK");
  const [expectedCnpj, setExpectedCnpj] = useState<string>("");

  const allSelected = documents.length > 0 && selected.length === documents.length;

  const columns = [
    {
      header: "",
      accessorKey: "select",
      className: "w-10",
      cell: (doc: DocumentWithRelations) => (
        <Checkbox
          checked={selected.includes(doc.id)}
          onCheckedChange={() => onToggleSelect(doc.id)}
          aria-label={`Selecionar ${doc.fileName}`}
          id={`select-${doc.id}`}
        />
      ),
    },
    {
      header: "Documento",
      accessorKey: "fileName",
      cell: (doc: DocumentWithRelations) => (
        <div className="flex items-center gap-2 max-w-[200px]">
          <div className="flex flex-col min-w-0">
            <p className="text-sm font-semibold truncate hover:text-primary transition-colors cursor-pointer">
              {doc.fileName}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-tight">
              {formatFileSize(doc.fileSize)}
            </p>
          </div>
          {doc.archived && (
            <Badge variant="outline" className="text-[10px] py-0 h-4 bg-muted/50 border-border/10">
              ARQ
            </Badge>
          )}
        </div>
      ),
    },
    {
      header: "Cliente",
      accessorKey: "client.nomeRazaoSocial",
      cell: (doc: DocumentWithRelations) => (
        <div className="max-w-[150px]">
          <p className="text-sm font-medium truncate">{doc.client.nomeRazaoSocial}</p>
          <p className="text-[10px] text-muted-foreground font-mono">{doc.client.cnpj}</p>
        </div>
      ),
    },
    {
      header: "Categoria",
      accessorKey: "category.name",
      cell: (doc: DocumentWithRelations) => (
        doc.category ? (
          <div>
            <p className="text-sm font-medium">{doc.category.name}</p>
            <p className="text-[10px] text-muted-foreground font-mono">{doc.category.code}</p>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )
      ),
    },
    {
      header: "Vencimento",
      accessorKey: "dueDate",
      cell: (doc: DocumentWithRelations) => (
        <span className={cn(
          "text-sm font-mono",
          doc.dueDate && new Date(doc.dueDate) < new Date() ? "text-destructive font-bold" : "text-foreground"
        )}>
          {formatDate(doc.dueDate)}
        </span>
      ),
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: (doc: DocumentWithRelations) => (
        <StatusBadge status={doc.status} />
      ),
    },
    {
      header: "Ações",
      accessorKey: "actions",
      className: "text-right",
      cell: (doc: DocumentWithRelations) => (
        <div className="flex items-center justify-end gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            render={<Link href={`/documentos/${doc.id}`} />} 
            aria-label={`Ver ${doc.fileName}`}
            className="h-8 w-8 hover:bg-primary/10 hover:text-primary interactive"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            aria-label={`Baixar ${doc.fileName}`}
            className="h-8 w-8 hover:bg-primary/10 hover:text-primary interactive"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
          </Button>
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 interactive"
              aria-label={`Excluir ${doc.fileName}`}
              onClick={() => onDelete(doc.id)}
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </Button>
          )}
          {doc.status === "SCANNING" && (
            <Button
              variant="ghost"
              size="icon"
              onClick={async () => {
                const promise = fetch(`/api/documents/${doc.id}/process`, { method: "POST" });
                toast.promise(promise, {
                  loading: "Escaneando e verificando integridade...",
                  success: async (res) => {
                    const data = await res.json();
                    queryClient.invalidateQueries({ queryKey: ["documents"] });
                    
                    if (data.reviewData) {
                      setReviewData(data.reviewData);
                      setReviewStatus(data.status);
                      setExpectedCnpj(data.expectedCnpj);
                      setReviewOpen(true);
                    }
                    
                    return "Escaneamento concluído!";
                  },
                  error: (err) => `Erro: ${err.message || "Falha no escaneamento"}`,
                });
              }}
              className="h-8 w-8 hover:bg-accent/10 hover:text-accent animate-pulse interactive"
              title="Escanear e Processar Arquivo"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </Button>
          )}
          {(doc.fileName.toLowerCase().endsWith(".xml") || doc.mimeType.includes("xml")) && doc.status !== "SCANNING" && (
            <Button
              variant="ghost"
              size="icon"
              onClick={async () => {
                const promise = fetch(`/api/documents/${doc.id}/sync`, { method: "POST" });
                toast.promise(promise, {
                  loading: "Sincronizando inteligência...",
                  success: "Cálculo sincronizado!",
                  error: (err) => `Erro: ${err.message || "Falha na sincronização"}`,
                });
              }}
              className="h-8 w-8 hover:bg-primary/10 hover:text-primary animate-pulse-subtle interactive"
              title="Sincronizar Inteligência Contábil"
            >
              <Zap className="w-4 h-4 fill-primary/20" aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <AdaptiveTable
        data={documents}
        columns={columns}
        isLoading={isLoading}
        onRowClick={(doc) => {/* Navigation or detail logic */}}
        emptyMessage="Nenhum documento encontrado."
      />

      <ExtractionReviewModal
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        data={reviewData}
        status={reviewStatus}
        expectedCnpj={expectedCnpj}
        onConfirm={() => {
          setReviewOpen(false);
          toast.success("Extração confirmada pelo contador.");
        }}
      />
    </div>
  );
}
