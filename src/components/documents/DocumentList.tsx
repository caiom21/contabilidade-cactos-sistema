"use client";

import { memo, useCallback } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, FileText } from "lucide-react";
import { toast } from "sonner";
import { DocumentRow, type DocumentListItem } from "./DocumentRow";
import { DocumentActions } from "./DocumentActions";
import { StatusBadge } from "./StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatFileSize } from "@/lib/utils/formatters";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";

interface DocumentListProps {
  documents: DocumentListItem[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  selected: string[];
  onToggleSelect: (id: string) => void;
  onToggleAll: () => void;
  onDelete?: (id: string) => void;
  hasFilters?: boolean;
  onClearFilters?: () => void;
  onUpload?: () => void;
}

export function DocumentList({
  documents,
  isLoading,
  isError = false,
  errorMessage,
  onRetry,
  selected,
  onToggleSelect,
  onToggleAll,
  onDelete,
  hasFilters = false,
  onClearFilters,
  onUpload,
}: DocumentListProps) {
  const queryClient = useQueryClient();

  const allSelected =
    documents.length > 0 && documents.every((doc) => selected.includes(doc.id));

  const handleProcess = useCallback(
    async (id: string) => {
      const promise = fetch(`/api/documents/${id}/process`, {
        method: "POST",
      }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Falha ao processar o documento");
        }
        return result;
      });
      toast.promise(promise, {
        loading: "Escaneando e verificando integridade...",
        success: (data) => {
          queryClient.invalidateQueries({ queryKey: ["documents"] });
          return data.message || "Documento enviado para processamento.";
        },
        error: (err) => `Erro: ${err.message || "Falha no escaneamento"}`,
      });
    },
    [queryClient]
  );

  if (isLoading) {
    return (
      <div className="border border-border/40 rounded-2xl overflow-hidden bg-card/30 backdrop-blur-md">
        <div className="p-8 space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl bg-muted/50" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center"
      >
        <AlertCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
        <div>
          <p className="font-semibold">
            Não foi possível carregar os documentos.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {errorMessage || "Verifique sua conexão e tente novamente."}
          </p>
        </div>
        {onRetry && (
          <Button type="button" variant="outline" onClick={onRetry}>
            Tentar novamente
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {documents.length > 0 && (
        <label className="inline-flex min-h-10 items-center gap-2 text-sm text-muted-foreground lg:hidden">
          <Checkbox
            checked={allSelected}
            onCheckedChange={onToggleAll}
            aria-label="Selecionar todos os documentos desta página"
          />
          Selecionar todos desta página
        </label>
      )}

      <div className="hidden overflow-hidden rounded-2xl border border-border/40 bg-card/30 shadow-xl shadow-black/5 animate-in fade-in duration-500 lg:block">
        <Table className="min-w-[980px]">
          <TableHeader className="bg-muted/10">
            <TableRow className="h-14 border-border/40 hover:bg-transparent">
              <TableHead className="w-10 pl-6">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={onToggleAll}
                  aria-label="Selecionar todos os documentos desta página"
                />
              </TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Cliente / CNPJ</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead className="text-center">Prazo</TableHead>
              <TableHead>Auditoria Fiscal</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="pr-6 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => (
              <DocumentRow
                key={doc.id}
                doc={doc}
                selected={selected.includes(doc.id)}
                onToggleSelect={onToggleSelect}
                onDelete={onDelete}
                onProcess={handleProcess}
              />
            ))}
            {documents.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="h-64 text-center">
                  <EmptyState
                    hasFilters={hasFilters}
                    onClearFilters={onClearFilters}
                    onUpload={onUpload}
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-3 lg:hidden">
        {documents.length === 0 ? (
          <div className="rounded-2xl border border-border/40 bg-card/30 p-8">
            <EmptyState
              hasFilters={hasFilters}
              onClearFilters={onClearFilters}
              onUpload={onUpload}
            />
          </div>
        ) : (
          documents.map((doc) => {
            const divergence = BigInt(doc.divergenceValue ?? 0);
            const hasDivergence = divergence !== 0n;
            const isUnderpaid = divergence > 0n;

            return (
              <article
                key={doc.id}
                className={cn(
                  "min-w-0 rounded-2xl border border-border/50 bg-card/50 p-4 shadow-sm",
                  selected.includes(doc.id) && "border-accent/60 bg-accent/5"
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <Checkbox
                    checked={selected.includes(doc.id)}
                    onCheckedChange={() => onToggleSelect(doc.id)}
                    aria-label={`Selecionar ${doc.fileName}`}
                    className="mt-1 shrink-0"
                  />
                  <FileText
                    className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold leading-5">
                      {doc.fileName}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{formatFileSize(doc.fileSize)}</span>
                      {doc.archived && (
                        <Badge variant="outline">Arquivado</Badge>
                      )}
                    </div>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-border/40 pt-3 text-sm">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">Cliente</dt>
                    <dd className="truncate font-medium">
                      {doc.client?.nomeRazaoSocial || "—"}
                    </dd>
                    <dd className="truncate font-mono text-xs text-muted-foreground">
                      {doc.client?.cnpj || "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">Categoria</dt>
                    <dd className="truncate font-medium">
                      {doc.category?.name || "Sem categoria"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Vencimento
                    </dt>
                    <dd className="font-medium">{formatDate(doc.dueDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Status</dt>
                    <dd className="mt-1">
                      <StatusBadge status={doc.status} />
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">
                      Auditoria fiscal
                    </dt>
                    <dd className="mt-1 font-medium">
                      {doc.auditedAt
                        ? hasDivergence
                          ? `${isUnderpaid ? "Divergência" : "Oportunidade"}: ${formatMoney(divergence)}`
                          : "Conforme · R$ 0,00"
                        : "Pendente"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex justify-end border-t border-border/40 pt-2">
                  <DocumentActions
                    documentId={doc.id}
                    fileName={doc.fileName}
                    fileAvailable={
                      doc.status !== "SCANNING" &&
                      doc.status !== "VIRUS_DETECTED"
                    }
                    canProcess={doc.status === "SCANNING"}
                    onProcess={handleProcess}
                    onDelete={onDelete}
                  />
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

function EmptyState({
  hasFilters,
  onClearFilters,
  onUpload,
}: {
  hasFilters: boolean;
  onClearFilters?: () => void;
  onUpload?: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/5">
        <AlertCircle className="h-7 w-7 text-accent/50" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="font-semibold">
          {hasFilters
            ? "Nenhum documento corresponde aos filtros."
            : "Ainda não há documentos."}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Remova algum filtro ou faça um novo upload."
            : "Faça um upload para começar."}
        </p>
      </div>
      {hasFilters && onClearFilters && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClearFilters}
        >
          Limpar filtros
        </Button>
      )}
      {!hasFilters && onUpload && (
        <Button type="button" size="sm" onClick={onUpload}>
          Enviar primeiro documento
        </Button>
      )}
    </div>
  );
}

export const MemoizedDocumentList = memo(DocumentList);
