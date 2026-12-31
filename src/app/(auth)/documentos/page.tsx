"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useDebounce } from "@/hooks/useDebounce";
import { Plus, Download, FileText, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { DocumentList } from "@/components/documents/DocumentList";
import type { DocumentListItem } from "@/components/documents/DocumentRow";
import { DocumentsHeader } from "@/components/documents/DocumentsHeader";
import { UploadModal } from "@/components/documents/UploadModal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useFiltersStore, type DocumentFilters } from "@/store/filters.store";
import { toast } from "sonner";
import { useUIStore } from "@/store/ui.store";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";

// @since v4.1 — Imports for the Fiscal Conference Report
import { useConferenceReport } from "@/hooks/useConferenceReport";
import { ConferenceReportStatus } from "@/components/documents/ConferenceReportStatus";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export default function DocumentosPage() {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectionState, setSelectionState] = useState<{ scope: DocumentFilters | null; ids: string[] }>({
    scope: null,
    ids: [],
  });
  const {
    filters,
    setPage,
    setLimit,
    resetFilters,
  } = useFiltersStore();
  const { setSelectionModeActive } = useUIStore();
  const queryClient = useQueryClient();
  const { isManager } = usePermissions();
  const canDelete = isManager;
  const selectionScope = filters;
  const selected = selectionState.scope === selectionScope ? selectionState.ids : [];
  const debouncedSearch = useDebounce(filters.search, 300);

  function updateSelection(update: (current: string[]) => string[]) {
    setSelectionState({ scope: selectionScope, ids: update(selected) });
  }

  // @since v4.1 — Hook for Fiscal Conference Report
  const {
    generateReport,
    loading,
    status,
    pdfUrl,
    errorMessage,
    totalXmls,
    reset,
  } = useConferenceReport();

  const queryFilters = { ...filters, search: debouncedSearch };
  const queryKey = ["documents", queryFilters];

  const { data, isLoading, isError, error, refetch } = useQuery<{
    data: DocumentListItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (filters.clientId) params.set("clientId", filters.clientId);
      if (filters.documentType) params.set("documentType", filters.documentType);
      if (filters.status) params.set("status", filters.status);
      if (filters.categoryId) params.set("categoryId", filters.categoryId);
      if (filters.portfolioId) params.set("portfolioId", filters.portfolioId);
      if (filters.dueDateFrom) {
        params.set("dueDateFrom", filters.dueDateFrom.toISOString().slice(0, 10));
      }
      if (filters.dueDateTo) {
        params.set("dueDateTo", filters.dueDateTo.toISOString().slice(0, 10));
      }
      params.set("page", String(filters.page));
      params.set("limit", String(filters.limit));
      const res = await fetch(`/api/documents?${params}`);
      if (!res.ok) throw new Error("Erro ao buscar documentos");
      return res.json();
    },
    staleTime: 60 * 1000,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Erro ao excluir documento");
      }
    },
    onSuccess: () => {
      toast.success("Documento excluído");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      setDeleteId(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const documents = data?.data ?? [];
  const pagination = data?.pagination;
  const selectedDocuments = documents.filter((doc) => selected.includes(doc.id));
  const selectedXmlIds = selectedDocuments
    .filter((doc) =>
      (doc.mimeType.toLowerCase().includes("xml") ||
        doc.fileName.toLowerCase().endsWith(".xml")) &&
      doc.status !== "SCANNING" &&
      doc.status !== "VIRUS_DETECTED"
    )
    .map((doc) => doc.id);
  const hasUnavailableSelection = selectedDocuments.some(
    (doc) => doc.status === "SCANNING" || doc.status === "VIRUS_DETECTED"
  );

  useEffect(() => {
    setSelectionModeActive(selected.length > 0);
  }, [selected.length, setSelectionModeActive]);

  function toggleSelect(id: string) {
    updateSelection((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function toggleAll() {
    const pageIds = documents.map((doc) => doc.id);
    const pageIsSelected = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
    updateSelection((current) =>
      pageIsSelected
        ? current.filter((id) => !pageIds.includes(id))
        : Array.from(new Set([...current, ...pageIds]))
    );
  }

  async function handleBatchDownload() {
    if (selected.length === 0) return;
    if (selected.length > 50) {
      toast.error("Selecione no máximo 50 documentos para gerar um ZIP.");
      return;
    }
    if (hasUnavailableSelection) {
      toast.error("Remova da seleção os arquivos em verificação ou bloqueados.");
      return;
    }

    const promise = async () => {
      const res = await fetch("/api/documents/batch-download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected }),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "Erro ao baixar arquivos");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cactos_lote_${new Date().getTime()}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    };

    toast.promise(promise(), {
      loading: "Gerando arquivo ZIP...",
      success: "Download iniciado!",
      error: "Falha ao gerar ZIP.",
    });
  }

  return (
    <PageContainer
      title="Documentos"
      description="Central de inteligência fiscal e auditoria"
      actions={
        <Button
          onClick={() => setUploadOpen(true)}
          className="h-11 px-6 bg-accent text-accent-foreground hover:bg-accent/90 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-accent/10 group transition-all"
          id="new-upload-btn"
        >
          <Plus className="w-4 h-4 mr-2 transition-transform group-hover:scale-110" aria-hidden="true" />
          Novo Upload
        </Button>
      }
    >
      <DocumentsHeader />

      {/* Floating Selection Toolbar (Premium Edition) */}
      <div className={cn(
        "fixed bottom-4 left-3 right-3 z-50 max-w-[calc(100vw-1.5rem)] transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] sm:bottom-10 sm:left-1/2 sm:right-auto sm:-translate-x-1/2",
        selected.length > 0 ? "translate-y-0 opacity-100" : "translate-y-20 opacity-0 pointer-events-none"
      )}>
        <div className="flex max-w-full flex-wrap items-center justify-center gap-3 rounded-3xl border border-accent/30 bg-background/90 px-3 py-3 shadow-[0_30px_60px_-15px_rgba(16,185,129,0.3)] backdrop-blur-3xl sm:gap-8 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 rounded-2xl bg-accent flex items-center justify-center text-accent-foreground font-black text-sm shadow-lg shadow-accent/20 animate-in zoom-in-50 duration-300">
              {selected.length}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-black uppercase tracking-widest text-accent">Selecionado{selected.length > 1 ? "s" : ""}</span>
              <span className="hidden text-[10px] font-bold tracking-tight text-muted-foreground/60 sm:inline">Selecionados nesta página</span>
            </div>
          </div>
          
          <div className="hidden h-10 w-px bg-border/40 sm:block" />
          
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {/* @since v4.1 — Fiscal Conference Report Button & Popover Selection */}
            <Popover>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    disabled={loading || selectedXmlIds.length === 0}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-border/40 bg-background/50 px-3 text-[10px] font-black uppercase tracking-widest transition-all hover:bg-accent/10 hover:text-accent sm:h-11 sm:px-6"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    Conferência Fiscal
                  </button>
                }
              />
              <PopoverContent 
                className="w-56 p-4 rounded-2xl border border-border bg-popover/90 backdrop-blur-xl shadow-xl space-y-3 z-[100]" 
                align="center" 
                side="top"
                sideOffset={8}
              >
                <div className="space-y-1">
                  <h4 className="text-xs font-black uppercase tracking-wider text-foreground">Estado Destino</h4>
                  <p className="text-[10px] text-muted-foreground">
                    O relatório considera apenas XMLs liberados da seleção.
                    {selectedXmlIds.length === 0 && " Selecione ao menos um XML disponível."}
                  </p>
                </div>
                <div className="grid gap-1.5 pt-1">
                  <Button 
                    size="sm"
                    variant="ghost"
                    className="justify-start h-9 text-xs rounded-xl font-bold hover:bg-accent hover:text-accent-foreground text-foreground gap-2"
                    disabled={loading || selectedXmlIds.length === 0}
                    onClick={() => generateReport(selectedXmlIds, "PE")}
                  >
                    Pernambuco (PE)
                  </Button>
                  <Button 
                    size="sm"
                    variant="ghost"
                    className="justify-start h-9 text-xs rounded-xl font-bold hover:bg-accent hover:text-accent-foreground text-foreground gap-2"
                    disabled={loading || selectedXmlIds.length === 0}
                    onClick={() => generateReport(selectedXmlIds, "AL")}
                  >
                    Alagoas (AL)
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <Button 
              variant="outline" 
              size="sm" 
              disabled={selected.length > 50 || hasUnavailableSelection}
              title={
                selected.length > 50
                  ? "O limite é de 50 documentos por ZIP"
                  : hasUnavailableSelection
                    ? "Arquivos em verificação ou bloqueados não podem ser baixados"
                    : "Baixar arquivos selecionados em ZIP"
              }
              className="h-10 rounded-2xl border-border/40 bg-background/50 px-3 text-[10px] font-black uppercase tracking-widest transition-all hover:bg-accent/10 hover:text-accent sm:h-11 sm:px-6"
              onClick={handleBatchDownload}
            >
              <Download className="w-4 h-4 mr-2" />
              ZIP
            </Button>

            <Button 
              variant="ghost" 
              size="sm" 
              className="h-11 px-4 rounded-2xl text-muted-foreground/40 hover:text-destructive font-black text-[10px] uppercase tracking-widest transition-all"
              onClick={() => updateSelection(() => [])}
              aria-label="Limpar seleção de documentos"
            >
              <X className="w-4 h-4 mr-1.5" />
              Limpar
            </Button>
          </div>
          {(selected.length > 50 || hasUnavailableSelection) && (
            <p role="status" className="w-full text-center text-xs text-muted-foreground">
              {selected.length > 50
                ? "O ZIP aceita até 50 documentos por vez."
                : "Remova arquivos em verificação ou bloqueados para gerar o ZIP."}
            </p>
          )}
        </div>
      </div>

      <DocumentList
        documents={documents}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => { void refetch(); }}
        selected={selected}
        onToggleSelect={toggleSelect}
        onToggleAll={toggleAll}
        onDelete={canDelete ? (id) => setDeleteId(id) : undefined}
        hasFilters={Boolean(
          filters.search ||
          filters.clientId ||
          filters.documentType ||
          filters.status ||
          filters.categoryId ||
          filters.portfolioId ||
          filters.dueDateFrom ||
          filters.dueDateTo
        )}
        onClearFilters={resetFilters}
        onUpload={() => setUploadOpen(true)}
      />

      {pagination && (
        <div className="mt-6 mb-8 flex flex-col gap-4 rounded-2xl border border-border/40 bg-card/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Mostrando{" "}
            {pagination.total === 0 ? 0 : (filters.page - 1) * filters.limit + 1}
            {"–"}
            {Math.min(filters.page * filters.limit, pagination.total)}
            {" de "}
            {pagination.total} documentos
          </p>

          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Itens por página
            <select
              value={filters.limit}
              onChange={(event) => setLimit(Number(event.target.value))}
              className="h-10 rounded-lg border border-input bg-background px-3 text-foreground hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            >
              {[20, 50, 100].map((limit) => (
                <option key={limit} value={limit}>{limit}</option>
              ))}
            </select>
          </label>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                disabled={filters.page <= 1}
                onClick={() => setPage(filters.page - 1)}
                aria-label="Página anterior"
                className="h-10 w-10 rounded-xl border border-border/40 text-foreground hover:bg-accent/5 disabled:opacity-40"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </Button>

              <span className="text-sm text-muted-foreground">
                Página {filters.page} de {pagination.totalPages}
              </span>

              <Button
                variant="ghost"
                size="icon"
                disabled={filters.page >= pagination.totalPages}
                onClick={() => setPage(filters.page + 1)}
                aria-label="Próxima página"
                className="h-10 w-10 rounded-xl border border-border/40 text-foreground hover:bg-accent/5 disabled:opacity-40"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}

      <UploadModal open={uploadOpen} onOpenChange={setUploadOpen} />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        title="Excluir documento"
        description="Esta ação não pode ser desfeita. O documento será excluído permanentemente da base fiscal."
        confirmLabel="Excluir Permanentemente"
        onConfirm={() => { if (deleteId) deleteMutation.mutate(deleteId); }}
        isLoading={deleteMutation.isPending}
      />

      {/* Non-blocking status overlay for the conference report compilation */}
      <ConferenceReportStatus
        status={status}
        pdfUrl={pdfUrl}
        errorMessage={errorMessage}
        totalXmls={totalXmls}
        onClose={reset}
      />
    </PageContainer>
  );
}
