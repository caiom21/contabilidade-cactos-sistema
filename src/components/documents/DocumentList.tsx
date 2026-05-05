"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, Download, Trash2, Zap, ShieldCheck, Calculator, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "./StatusBadge";
import { toast } from "sonner";
import { formatDate, formatFileSize } from "@/lib/utils/formatters";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { ExtractionReviewModal, type ExtractedData } from "./ExtractionReviewModal";
import type { Document, Client, User } from "@prisma/client";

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
import { AdaptiveText } from "@/components/ui/AdaptiveText";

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
  const [reviewData, setReviewData] = useState<ExtractedData | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"OK" | "METADATA_MISMATCH" | "DUPLICATE">("OK");
  const [expectedCnpj, setExpectedCnpj] = useState<string>("");

  const allSelected = documents.length > 0 && selected.length === documents.length;

  const columns = [
    {
      header: (
        <Checkbox
          checked={allSelected}
          onCheckedChange={() => onToggleAll()}
          aria-label="Selecionar todos"
        />
      ),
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
        <div className="flex items-center gap-2 min-w-0 max-w-[200px]">
          <AdaptiveText
            text={doc.fileName}
            variant="middle"
            tailChars={16}
            bare
            metadata={formatFileSize(doc.fileSize)}
            className="text-sm font-semibold hover:text-primary transition-colors cursor-pointer"
          />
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
        <div className="max-w-[150px] min-w-0">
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
          <div className="flex flex-col gap-0.5">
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
      header: "Auditoria",
      accessorKey: "divergenceValue",
      cell: (doc: DocumentWithRelations) => {
        const divergence = doc.divergenceValue ?? 0n;
        const hasDivergence = divergence !== 0n;
        const isUnderpaid = divergence > 0n;
        const isAudited = !!doc.auditedAt;

        if (!isAudited) {
          return (
            <div className="flex items-center gap-2 text-muted-foreground/50 opacity-50">
              <Calculator className="w-3.5 h-3.5" />
              <span className="text-[10px] uppercase font-black tracking-widest">Pendente</span>
            </div>
          );
        }

        return (
          <div className="flex flex-col gap-0.5 min-w-[120px] group">
            <div className="flex items-center gap-1.5">
              {!hasDivergence ? (
                <ShieldCheck className="w-3.5 h-3.5 text-green-500" />
              ) : isUnderpaid ? (
                <AlertTriangle className="w-3.5 h-3.5 text-destructive" />
              ) : (
                <Zap className="w-3.5 h-3.5 text-blue-500 fill-current" />
              )}
              <span className={cn(
                "text-sm font-black font-mono tracking-tighter",
                !hasDivergence ? "text-green-500" : isUnderpaid ? "text-destructive" : "text-blue-500"
              )}>
                {!hasDivergence ? "R$ 0,00" : (divergence > 0n ? "+" : "") + formatMoney(divergence)}
              </span>
            </div>
            <span className={cn(
              "text-[9px] uppercase tracking-widest font-black opacity-80 pl-5",
              !hasDivergence ? "text-green-500/80" : isUnderpaid ? "text-destructive/80" : "text-blue-500/80"
            )}>
              {!hasDivergence ? "Conforme" : isUnderpaid ? "Diferença" : "Oportunidade"}
            </span>
          </div>
        );
      },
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
            onClick={(e) => e.stopPropagation()}
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Baixar ${doc.fileName}`}
            className="h-8 w-8 hover:bg-primary/10 hover:text-primary interactive"
            onClick={(e) => e.stopPropagation()}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
          </Button>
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
        onRowClick={(doc) => onToggleSelect(doc.id)}
        getRowClassName={(doc) => 
          selected.includes(doc.id) 
            ? "bg-primary/5 border-l-4 border-primary !hover:bg-primary/10 transition-all duration-300" 
            : "border-l-4 border-transparent"
        }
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
